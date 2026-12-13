"""
Arma los sonidos de Claroscuro a partir de muestras CC0 (OpenGameArt / Kenney),
procesadas para que suenen oscuras, teatrales y "de tinta".
Uso: python3 build_sfx.py <carpeta_fuentes> <carpeta_salida>
"""
import sys, os, glob, subprocess, warnings
import numpy as np, librosa
from scipy.signal import butter, sosfilt, fftconvolve

warnings.filterwarnings('ignore')
SR = 44100
SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)


def find(name):
    hits = glob.glob(os.path.join(SRC, '**', name), recursive=True)
    hits = [h for h in hits if '/._' not in h]
    assert hits, name
    return hits[0]


def load(name, start=0.0, dur=None):
    y, _ = librosa.load(find(name), sr=SR, mono=True, offset=start, duration=dur)
    return norm(y.astype(np.float32), 0.9)  # todo normalizado antes de mezclar


def rate(y, r):
    """Cambia velocidad y tono juntos (como una cinta): r<1 = más grave y lento."""
    n = int(len(y) / r)
    return np.interp(np.arange(n) * r, np.arange(len(y)), y).astype(np.float32)


def pshift(y, st):
    return librosa.effects.pitch_shift(y, sr=SR, n_steps=st).astype(np.float32)


def stretch(y, f):
    """f>1 = más largo, mismo tono."""
    return librosa.effects.time_stretch(y, rate=1 / f).astype(np.float32)


def filt(y, kind, hz, order=4):
    sos = butter(order, hz, btype=kind, fs=SR, output='sos')
    return sosfilt(sos, y).astype(np.float32)


def fade(y, fin=0.005, fout=0.05):
    y = y.copy()
    a, b = int(fin * SR), int(fout * SR)
    if a: y[:a] *= np.linspace(0, 1, a)
    if b: y[-b:] *= np.linspace(1, 0, b) ** 2
    return y


def trim(y, thr=0.003):
    nz = np.where(np.abs(y) > thr)[0]
    return y[nz[0]:nz[-1] + 1] if len(nz) else y


def norm(y, peak=0.95):
    m = np.abs(y).max()
    return y * (peak / m) if m > 0 else y


_ir = {}
def verb(y, secs=1.6, wet=0.3, dark=4000):
    """Reverb estéreo de sala oscura (respuesta al impulso sintética)."""
    if (secs, dark) not in _ir:
        n = int(secs * SR)
        t = np.arange(n) / SR
        irs = []
        for ch in range(2):
            ir = rng.standard_normal(n) * np.exp(-t * 6.9 / secs)
            ir = filt(ir, 'lowpass', dark, 2)
            ir[:int(0.012 * SR)] = 0  # pre-delay
            irs.append(ir / np.sqrt(np.sum(ir ** 2)))
        _ir[(secs, dark)] = irs
    out = []
    for ir in _ir[(secs, dark)]:
        w = fftconvolve(y, ir)[: len(y) + len(ir)]
        d = np.zeros_like(w); d[: len(y)] = y
        out.append(d * (1 - wet * 0.5) + w * wet)
    return np.stack(out).astype(np.float32)


def mix(parts, length=None):
    """parts: lista de (señal mono o estéreo, segundo, ganancia, paneo -1..1)."""
    end = max(int(t * SR) + (p.shape[-1]) for p, t, *_ in parts)
    L = int(length * SR) if length else end
    buf = np.zeros((2, max(L, end)), np.float32)
    for item in parts:
        p, t, g = item[0], item[1], item[2]
        pan = item[3] if len(item) > 3 else 0.0
        s = int(t * SR)
        if p.ndim == 1:
            l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
            p = np.stack([p * l * 1.414, p * r * 1.414])
        buf[:, s:s + p.shape[1]] += p * g
    return buf[:, :L] if length else buf


def stereo(y):
    return y if y.ndim == 2 else np.stack([y, y])


def boom(depth=0.28, name='thwack-02.wav'):
    """Golpe grave tipo timbal: un 'thwack' bajado varias octavas."""
    b = rate(load(name), depth)
    b = filt(b, 'lowpass', 900)
    return fade(norm(b), 0.002, 0.15)


def export(name, y, gain_db=0.0, mono=False):
    y = stereo(y)
    y = trim(y.mean(0)) if mono else y
    if not mono:
        nz = np.where(np.abs(y).max(0) > 0.002)[0]
        y = y[:, nz[0]: nz[-1] + 1]
    y = norm(y) * (10 ** (gain_db / 20))
    wav = f'/tmp/_sfx_{name}.wav'
    import soundfile as sf
    sf.write(wav, (y if mono else y.T), SR)
    br = '64k' if mono else '96k'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-ac', '1' if mono else '2', '-ar', '44100',
                    '-codec:a', 'libmp3lame', '-b:a', br, os.path.join(OUT, f'{name}.mp3')], check=True)
    print(f'{name:16s} {(y.shape[-1]) / SR:5.2f}s')


# =====================================================================
#  VARIACIONES: cada sonido se exporta 5 veces (nombre_1 … nombre_5),
#  con muestras de origen, tonos, ritmos y reverb distintos.
# =====================================================================
N = 5
R = np.random.default_rng(2026)

def V(name, fn, gain=0.0, mono=False, n=N):
    for i in range(n):
        export(f'{name}_{i + 1}', fn(i), gain, mono)

def pick(lst, i):
    return lst[i % len(lst)]

def boomv(i, base=0.28):
    srcs = ['thwack-02.wav', 'thwack-03.wav', 'thwack-05.wav', 'thwack-02.wav', 'thwack-08.wav']
    return boom(base * (0.9 + 0.05 * (i % 4)), pick(srcs, i))

bell = load('pleasing-bell.wav')
chips = [load(f'chips-stack-{k}.ogg') for k in range(1, 7)]
thunder_offsets = [21.2, 25.2, 28.6, 32.0, 35.4]
def thunder(i, dur=5.0):
    return norm(load('rain-thunder.ogg', thunder_offsets[i % 5], dur))
piano_full = load('piano_sting.wav', 0, 6)
abyss_full = load('abyss_0.ogg')
laughs = {
    'antum': filt(trim(load('laugh-evil-1_0.ogg')), 'highpass', 110),
    'antum2': filt(trim(load('evil_laugh_02.flac')), 'highpass', 110),
    'qubo': filt(trim(load('qubodupevillaughter.flac')), 'highpass', 90),
    'weapon': filt(trim(load('evil_laugh3.mp3')), 'highpass', 110),
    'witch': filt(trim(load('witch_cackle-1_0.ogg')), 'highpass', 150),
}

# ----------------------------------------------------------- interfaz
V('click', lambda i: filt(load(f'click_00{i + 1}.ogg'), 'lowpass', 7000), -2, mono=True)
V('tick', lambda i: rate(load(pick(['tick_001.ogg', 'tick_002.ogg', 'tick_004.ogg'], i)), [1, 1, 1, 0.85, 1.15][i]), -3, mono=True)
V('question', lambda i: verb(rate(load(f'question_00{i % 4 + 1}.ogg'), [1, 1, 1, 1, 0.85][i]), 0.8, 0.25), -1)

def ink_v(i):
    sw = load(pick(['swish-9.wav', 'swish-7.wav', 'swish-3.wav', 'swish-6.wav', 'swish-4.wav'], i))
    whoosh = filt(rate(stretch(sw, 1.6 + 0.15 * i), 0.55 + 0.04 * i), 'lowpass', 3000 + 300 * i)
    rise = whoosh[::-1].copy()
    m = mix([(fade(rise, 0.05, 0.02), 0, 0.8), (fade(whoosh, 0.002, 0.2), len(rise) / SR - 0.03, 1.0),
             (boomv(i, 0.35), len(rise) / SR - 0.02, 0.35)])
    return verb(m.mean(0), 1.1, 0.35, 3000)
V('ink', ink_v, -3)

def swish_v(i):
    sw = load(pick(['swish-2.wav', 'swish-4.wav', 'swish-5.wav', 'swish-8.wav', 'swish-10.wav'], i))
    return verb(fade(filt(rate(stretch(sw, 2.0 + 0.2 * i), 0.75 + 0.05 * i), 'lowpass', 5000), 0.01, 0.1), 0.7, 0.25)
V('swish', swish_v, -4)
V('pase', lambda i: mix([(swish_v(i), 0, 1.0), (stereo(load(f'card-shove-{i % 4 + 1}.ogg')), 0.05, 0.8)]), -3)
V('flip', lambda i: load(pick(['card-place-1.ogg', 'card-place-2.ogg', 'card-place-3.ogg', 'card-place-4.ogg', 'card-slide-3.ogg'], i)), -3, mono=True)

# ----------------------------------------------------------- sacar carta
def draw_claro(i):
    st = [-3, -5, 0, 2, -7][i]
    return mix([(stereo(load(f'card-slide-{i + 1}.ogg')), 0, 0.9),
                (verb(pshift(bell, st), 2.2, 0.45), 0.12, 0.6, [0, -0.3, 0.3, 0, 0.2][i]),
                (verb(pshift(bell, st + 7), 2.2, 0.5), 0.22, 0.25 if i % 2 else 0, 0.4)])
V('draw_claro', draw_claro, -3)

def draw_pen(i):
    off = [0, 0.9, 1.8, 2.7, 3.6][i]
    ab = fade(abyss_full[int(off * SR): int((off + 3.4) * SR)], 0.3, 1.2)
    gap = [0.38, 0.32, 0.45, 0.28, 0.4][i]
    return mix([(stereo(load(f'card-slide-{i + 4}.ogg')), 0, 0.8),
                (verb(boomv(i, 0.3), 1.6, 0.35), 0.10, 0.9),
                (verb(boomv(i + 1, 0.26), 1.6, 0.35), 0.10 + gap, 1.0),
                (verb(pshift(ab, [0, -2, 1, -3, -1][i]), 1.8, 0.3), 0.40, 0.75)])
V('draw_penumbra', draw_pen, -1)

def draw_osc(i):
    rhythms = [[0.30, 0.72, 1.16], [0.30, 0.62, 0.94, 1.30], [0.28, 0.58, 1.20], [0.30, 0.55, 0.80, 1.25], [0.35, 0.80, 1.25]]
    depths = [[0.27, 0.25, 0.2], [0.3, 0.28, 0.26, 0.19], [0.26, 0.26, 0.18], [0.3, 0.29, 0.27, 0.2], [0.25, 0.22, 0.17]]
    hits = rhythms[i]
    parts = [(stereo(load(f'card-shove-{i % 4 + 1}.ogg')), 0, 0.7)]
    for k, (t, d) in enumerate(zip(hits, depths[i])):
        parts.append((verb(boomv(i + k, d / 0.28 * 0.28), 2.2, 0.4), t, 1.0 + 0.1 * (k == len(hits) - 1)))
    last = hits[-1]
    piano = fade(piano_full[: int(4.5 * SR)], 0.003, 1.8)
    parts += [(verb(pshift(piano, [-5, -7, -3, -8, -6][i]), 2.6, 0.35), last, 1.0),
              (stereo(fade(filt(thunder(i), 'lowpass', 700), 0.05, 2.5)), last - 0.06, 0.8)]
    if i in (2, 4):  # dos variantes con un susurro de drone de terror
        parts.append((verb(fade(filt(load('horror_effect2.wav', 2 + i, 3), 'lowpass', 1800), 0.4, 1.2), 2.0, 0.3), 0.0, 0.35))
    return mix(parts)
V('draw_oscuro', draw_osc, 0)

# ----------------------------------------------------------- cumplir
pos_jingles = ['jingles_STEEL10.ogg', 'jingles_STEEL15.ogg', 'jingles_SAX10.ogg', 'jingles_PIZZA15.ogg', 'jingles_NES08.ogg']
V('done_claro', lambda i: mix([(verb(load(pos_jingles[i]), 1.0, 0.25), 0, 0.9), (stereo(chips[i]), 0.05, 0.7)]), -2)

def done_pen(i):
    pizz = load(pick(['jingles_PIZZA02.ogg', 'jingles_PIZZA06.ogg', 'jingles_PIZZA12.ogg', 'jingles_PIZZA13.ogg', 'jingles_NES12.ogg'], i))
    lg = [pshift(laughs['antum'], -2), pshift(laughs['antum2'], -3), rate(laughs['witch'], 0.78),
          pshift(laughs['weapon'], -2), rate(laughs['qubo'][: int(2.2 * SR)], 1.05)][i]
    return mix([(verb(rate(pizz, 0.9), 1.2, 0.3), 0, 0.9),
                (verb(lg, 1.6, 0.35), [0.55, 0.5, 0.6, 0.45, 0.5][i], 1.0),
                (stereo(chips[(i + 1) % 6]), 0.1, 0.5)])
V('done_penumbra', done_pen, -1)

def done_osc(i):
    lg = [rate(laughs['qubo'], 0.84), rate(laughs['antum'], 0.7), rate(laughs['weapon'], 0.72),
          rate(laughs['antum2'], 0.68), rate(laughs['qubo'], 0.76)][i]
    lg = filt(lg, 'highpass', 80)
    th = fade(filt(thunder(i + 1), 'lowpass', 1500), 0.01, 2.5)[: int(4.5 * SR)]
    parts = [(stereo(th), 0, 0.9), (verb(boomv(i, 0.2), 2.6, 0.45), 0.0, 1.0),
             (verb(lg, 2.4, 0.42, 3500), [0.35, 0.3, 0.4, 0.3, 0.45][i], 1.25),
             (verb(pshift(piano_full[: int(2.5 * SR)], [-10, -12, -8, -11, -9][i]), 2.4, 0.4), 0.0, 0.5)]
    if i in (1, 3):  # eco de una segunda risa más lejana
        parts.append((verb(pshift(laughs['witch'], -5), 2.8, 0.6, 2500), 1.8, 0.35, 0.6))
    return mix(parts)
V('done_oscuro', done_osc, 0)

sad = ['jingles_SAX07.ogg', 'jingles_SAX05.ogg', 'jingles_SAX01.ogg', 'jingles_STEEL12.ogg', 'jingles_SAX14.ogg']
V('reject', lambda i: verb(rate(load(sad[i]), [0.78, 0.7, 0.8, 0.85, 0.75][i]), 1.4, 0.3), -2)

# ----------------------------------------------------------- especiales
def luz_v(i):
    iv = [[12, 7], [12, 4], [7, 16], [5, 12], [19, 12]][i]
    return mix([(verb(pshift(bell, [0, 2, -2, 3, 0][i]), 2.6, 0.5, 9000), 0, 1.0),
                (verb(pshift(bell, iv[0]), 2.6, 0.5, 9000), 0.07, 0.6, 0.4),
                (verb(pshift(bell, iv[1]), 2.6, 0.5, 9000), 0.14, 0.5, -0.4),
                (verb(load(f'glass_00{i + 1}.ogg'), 1.6, 0.4, 9000), 0.02, 0.4)])
V('luz', luz_v, -2)

def magic_v(i):
    mx = load(f'maximize_00{[3, 1, 5, 7, 9][i]}.ogg')
    iv = [[19, 24, 14], [12, 19, 16], [24, 19, 12], [14, 21, 26], [16, 23, 19]][i]
    return mix([(verb(mx, 1.4, 0.4, 9000), 0, 0.8)] +
               [(verb(pshift(bell, s), 1.6, 0.5, 9000), 0.05 + 0.08 * k, 0.4 - 0.05 * k, [0.5, -0.5, 0.2][k]) for k, s in enumerate(iv)])
V('magic', magic_v, -3)

V('sneak', lambda i: verb(rate(load(pick(['jingles_PIZZA05.ogg', 'jingles_PIZZA16.ogg', 'jingles_PIZZA01.ogg', 'jingles_PIZZA14.ogg', 'jingles_PIZZA11.ogg'], i)), 0.85), 1.0, 0.25), -2)

def whip_v(i):
    sw = load(pick(['swish-7.wav', 'swish-9.wav', 'swish-1.wav', 'swish-6.wav', 'swish-3.wav'], i))
    crack = load(pick(['thwack-07.wav', 'thwack-04.wav', 'thwack-06.wav', 'thwack-09.wav', 'thwack-10.wav'], i))
    m = mix([(fade(filt(rate(stretch(sw, 2), 1.1 + 0.05 * i), 'highpass', 500), 0.03, 0.01), 0, 0.8), (stereo(crack), 0.17, 1.0)])
    return verb(m.mean(0), 0.6, 0.2)
V('whip', whip_v, -2)
V('switch_off', lambda i: mix([(stereo(load(f'switch_00{i + 1}.ogg')), 0, 1.0), (verb(boomv(i, 0.18), 1.6, 0.4), 0.05, 0.6)]), -3)

def coin_spin(i):
    coins = load('handleCoins.ogg' if i % 2 == 0 else 'handleCoins2.ogg')
    return mix([(stereo(coins), 0, 0.8)] + [(stereo(load(f'chips-collide-{1 + (i + k) % 4}.ogg')), 0.25 + k * 0.22 * (1 - k * 0.05), 0.5 - k * 0.04, (k % 3 - 1) * 0.3) for k in range(6 + i % 2)])
V('coin_spin', coin_spin, -3)
V('coin_win', lambda i: verb(load(pick(['jingles_STEEL15.ogg', 'jingles_SAX15.ogg', 'jingles_NES09.ogg', 'jingles_PIZZA10.ogg', 'jingles_STEEL10.ogg'], i)), 1.2, 0.3), -2)
V('coin_lose', lambda i: verb(rate(load(pick(['jingles_STEEL16.ogg', 'jingles_SAX05.ogg', 'jingles_NES15.ogg', 'jingles_PIZZA16.ogg', 'jingles_SAX11.ogg'], i)), 0.9), 1.2, 0.3), -2)

V('score', lambda i: stereo(chips[i]), -4)
V('score_neg', lambda i: verb(rate(load(f'drop_00{i % 4 + 1}.ogg'), [0.7, 0.7, 0.7, 0.7, 0.6][i]), 0.6, 0.2), -4)
V('doorbell', lambda i: mix([(verb(load(f'confirmation_00{i % 4 + 1}.ogg'), 1.4, 0.35), 0, 1.0), (verb(pshift(bell, [-5, -3, -7, 0, -9][i]), 1.8, 0.4), 0.18, 0.6)]), -2)
V('stamp', lambda i: mix([(stereo(rate(load(f'bookPlace{i % 3 + 1}.ogg'), 0.8)), 0, 1.0), (verb(boomv(i, 0.4), 0.8, 0.25), 0, 0.7)]), -2)

hits = ['jingles_HIT09.ogg', 'jingles_HIT04.ogg', 'jingles_HIT06.ogg', 'jingles_HIT01.ogg', 'jingles_HIT14.ogg']
V('ruleta_result', lambda i: mix([(verb(load(hits[i]), 1.4, 0.35), 0, 1.0), (stereo(chips[(i + 3) % 6]), 0.02, 0.6)]), -2)
V('ruleta_roll', lambda i: fade(rate(load(f'dice-shake-{i % 3 + 1}.ogg'), [1, 1, 1, 0.9, 1.1][i]), 0.01, 0.1), -6, mono=True)

def unlock_v(i):
    th = fade(thunder(i, 5.5), 0.01, 2.5)
    drone = fade(filt(load(pick(['horror_effect1.wav', 'horror_effect2.wav'], i), 4.0 * i, 3.6), 'lowpass', 2500), 0.6, 1.5)
    gong = filt(rate(load('bong_001.ogg'), [0.25, 0.22, 0.28, 0.2, 0.24][i]), 'lowpass', 1200)
    lg = [pshift(laughs['antum'], -7), pshift(laughs['antum2'], -8), rate(laughs['weapon'], 0.6), rate(laughs['qubo'][: int(2.5 * SR)], 0.65), rate(laughs['witch'], 0.55)][i]
    return mix([(stereo(th), 0, 1.0), (verb(boomv(i, 0.18), 3.0, 0.5), 0.05, 1.1),
                (verb(gong, 3.0, 0.55), 0.6, 0.9), (verb(drone, 2.4, 0.35), 0.4, 0.55),
                (verb(filt(lg, 'highpass', 90), 2.8, 0.5, 3000), 1.6, 0.55)])
V('unlock', unlock_v, 0)

def win_v(i):
    seqs = [['jingles_SAX10.ogg', 'jingles_SAX16.ogg'], ['jingles_SAX15.ogg', 'jingles_SAX02.ogg'], ['jingles_STEEL10.ogg', 'jingles_STEEL15.ogg'],
            ['jingles_SAX08.ogg', 'jingles_SAX10.ogg'], ['jingles_PIZZA10.ogg', 'jingles_SAX16.ogg']]
    a, b = load(seqs[i][0]), load(seqs[i][1])
    t1 = 0.85; t2 = t1 + len(trim(a)) / SR - 0.05; t3 = t2 + len(trim(b)) / SR - 0.08
    cascade = [(stereo(chips[(k + i) % 6]), k * 0.09, 0.55, (k % 3 - 1) * 0.5) for k in range(10)]
    return mix(cascade + [(verb(a, 1.4, 0.3), t1, 1.0), (verb(b, 1.6, 0.35), t2, 1.0),
                          (verb(load(hits[i]), 2.0, 0.4), t3, 0.9), (verb(boomv(i, 0.3), 2.0, 0.4), t3, 0.8)])
V('win', win_v, 0)

deseo_j = ['jingles_SAX15.ogg', 'jingles_SAX10.ogg', 'jingles_STEEL15.ogg', 'jingles_PIZZA15.ogg', 'jingles_SAX16.ogg']
V('deseo', lambda i: mix([(verb(load(f'maximize_00{i + 1}.ogg'), 1.6, 0.4, 9000), 0, 0.7),
                          (verb(pshift(bell, [0, 2, -3, 5, -1][i]), 2.4, 0.5, 9000), 0.1, 0.9),
                          (verb(load(deseo_j[i]), 1.8, 0.4), 0.35, 0.9)]), -2)

# ----------------------------------------------------------- carta Oscura activa
# Latido: "lub-dub" grave con reverb, cinco versiones para alternar.
def heartbeat(i):
    lub = boomv(i, [0.24, 0.22, 0.26, 0.23, 0.25][i])
    dub = boomv(i + 2, [0.3, 0.28, 0.32, 0.29, 0.31][i])
    return verb(mix([(stereo(lub), 0, 1.0), (stereo(dub), 0.24 + 0.02 * (i % 3), 0.75)]).mean(0), 1.2, 0.3, 1500)
V('heartbeat', heartbeat, -2)

# Drone de fondo largo con entrada y salida suaves (se reengancha en el juego).
def drone_v(i):
    d = load(pick(['horror_effect1.wav', 'horror_effect2.wav'], i), 2.0 + 3.0 * i, 9.0)
    d = filt(filt(d, 'lowpass', 900), 'highpass', 40)
    return verb(fade(d, 1.5, 2.5), 2.5, 0.35, 1500)
V('drone', drone_v, -8)
