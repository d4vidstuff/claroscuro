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


# ------------------------------------------------------------------ interfaz
click = load('click_001.ogg')
export('click', filt(click, 'lowpass', 7000), -2, mono=True)

tick = load('tick_004.ogg')
export('tick', tick, -3, mono=True)

export('question', verb(load('question_001.ogg'), 0.8, 0.25), -1)

# Telón de tinta: espadazos estirados y bajados = un "fwoosh" espeso, con cola de reverb
sw = load('swish-9.wav')
whoosh = filt(rate(stretch(sw, 1.8), 0.6), 'lowpass', 3500)
rise = whoosh[::-1].copy()
ink = mix([(fade(rise, 0.05, 0.02), 0.0, 0.8), (fade(whoosh, 0.002, 0.2), len(rise) / SR - 0.03, 1.0),
           (boom(0.35), len(rise) / SR - 0.02, 0.35)])
export('ink', verb(ink.mean(0), 1.2, 0.35, 3000), -3)

# Pasar el dispositivo (modo local) / pase
swish = filt(rate(stretch(load('swish-4.wav'), 2.2), 0.8), 'lowpass', 5000)
export('swish', verb(fade(swish, 0.01, 0.1), 0.7, 0.25), -4)
export('pase', mix([(verb(swish, 0.7, 0.2), 0, 1.0), (stereo(load('card-shove-2.ogg')), 0.05, 0.8)]), -3)

# ------------------------------------------------------------------ cartas
export('flip', load('card-place-1.ogg'), -3, mono=True)

slide = load('card-slide-1.ogg')
bell = load('pleasing-bell.wav')

# Claro: carta que se desliza + campanita suave con mucho aire
claro = mix([(stereo(slide), 0, 0.9), (verb(pshift(bell, -3), 2.2, 0.45), 0.12, 0.6)])
export('draw_claro', claro, -3)

# Penumbra: carta + dos golpes graves (dun-dun) + cuerdas del "abismo" que crecen
abyss = fade(load('abyss_0.ogg', 0, 3.4), 0.3, 1.2)
pen = mix([(stereo(load('card-slide-2.ogg')), 0, 0.8),
           (verb(boom(0.3), 1.6, 0.35), 0.10, 0.9),
           (verb(boom(0.26), 1.6, 0.35), 0.48, 1.0),
           (verb(abyss, 1.8, 0.3), 0.40, 0.75)])
export('draw_penumbra', pen, -1)

# Oscuro: DUN... DUN... DUUUN con piano grave y retumbe de trueno
piano = fade(load('piano_sting.wav', 0, 4.5), 0.003, 1.8)
thunder = load('rain-thunder.ogg', 21.2, 5.0)
rumble = fade(filt(thunder, 'lowpass', 700), 0.05, 2.5)
osc = mix([(stereo(load('card-shove-1.ogg')), 0, 0.7),
           (verb(boom(0.27), 2.2, 0.4), 0.30, 1.0),
           (verb(boom(0.25), 2.2, 0.4), 0.72, 1.0),
           (verb(boom(0.2), 2.6, 0.45), 1.16, 1.2),
           (verb(pshift(piano, -5), 2.6, 0.35), 1.16, 1.0),
           (stereo(rumble), 1.10, 0.8)])
export('draw_oscuro', osc, 0)

# ------------------------------------------------------------------ cumplir
chips = [load(f'chips-stack-{i}.ogg') for i in range(1, 7)]
steel_up = load('jingles_STEEL10.ogg')
export('done_claro', mix([(verb(steel_up, 1.0, 0.25), 0, 0.9), (stereo(chips[0]), 0.05, 0.7)]), -2)

# Penumbra: pizzicato pícaro en menor + risita malvada
pizz = load('jingles_PIZZA02.ogg')
laugh1 = filt(trim(load('laugh-evil-1_0.ogg')), 'highpass', 110)
pen_done = mix([(verb(rate(pizz, 0.9), 1.2, 0.3), 0, 0.9),
                (verb(pshift(laugh1, -2), 1.6, 0.35), 0.55, 1.0),
                (stereo(chips[1]), 0.1, 0.5)])
export('done_penumbra', pen_done, -1)

# Oscuro: trueno, golpe y la gran risa malvada (más grave y lenta)
laugh_big = trim(load('qubodupevillaughter.flac'))
deep = filt(rate(laugh_big, 0.84), 'highpass', 90)
osc_done = mix([(stereo(fade(filt(thunder, 'lowpass', 1500), 0.01, 2.5))[:, : int(4.5 * SR)], 0, 0.9),
                (verb(boom(0.2), 2.6, 0.45), 0.0, 1.0),
                (verb(deep, 2.4, 0.42, 3500), 0.35, 1.25),
                (verb(pshift(piano[: int(2.5 * SR)], -10), 2.4, 0.4), 0.0, 0.5)])
export('done_oscuro', osc_done, 0)

# Rechazar: saxo que se cae, lento y triste
sad = rate(load('jingles_SAX07.ogg'), 0.78)
export('reject', verb(sad, 1.4, 0.3), -2)

# ------------------------------------------------------------------ especiales
glass = load('glass_001.ogg')
luz = mix([(verb(bell, 2.6, 0.5, 9000), 0, 1.0),
           (verb(pshift(bell, 12), 2.6, 0.5, 9000), 0.07, 0.6, 0.4),
           (verb(pshift(bell, 7), 2.6, 0.5, 9000), 0.14, 0.5, -0.4),
           (verb(glass, 1.6, 0.4, 9000), 0.02, 0.4)])
export('luz', luz, -2)

maxi = load('maximize_003.ogg')
magic = mix([(verb(maxi, 1.4, 0.4, 9000), 0, 0.8),
             (verb(pshift(bell, 19), 1.6, 0.5, 9000), 0.05, 0.4, 0.5),
             (verb(pshift(bell, 24), 1.6, 0.5, 9000), 0.13, 0.35, -0.5),
             (verb(pshift(bell, 14), 1.6, 0.5, 9000), 0.21, 0.3, 0.2)])
export('magic', magic, -3)

export('sneak', verb(rate(load('jingles_PIZZA05.ogg'), 0.85), 1.0, 0.25), -2)

crack = load('thwack-07.wav')
whip = mix([(fade(filt(rate(stretch(load('swish-7.wav'), 2), 1.2), 'highpass', 500), 0.03, 0.01), 0, 0.8),
            (stereo(crack), 0.17, 1.0)])
export('whip', verb(whip.mean(0), 0.6, 0.2), -2)

sw2 = load('switch_002.ogg')
export('switch_off', mix([(stereo(sw2), 0, 1.0), (verb(boom(0.18), 1.6, 0.4), 0.05, 0.6)]), -3)

coins = load('handleCoins.ogg')
spin = mix([(stereo(coins), 0, 0.8)] + [(stereo(load(f'chips-collide-{1 + i % 4}.ogg')), 0.25 + i * 0.22 * (1 - i * 0.05), 0.5 - i * 0.04) for i in range(7)])
export('coin_spin', spin, -3)
export('coin_win', verb(load('jingles_STEEL15.ogg'), 1.2, 0.3), -2)
export('coin_lose', verb(rate(load('jingles_STEEL16.ogg'), 0.9), 1.2, 0.3), -2)

export('score', stereo(chips[2]), -4)
export('score_neg', verb(rate(load('drop_002.ogg'), 0.7), 0.6, 0.2), -4)

doorbell = mix([(verb(load('confirmation_001.ogg'), 1.4, 0.35), 0, 1.0), (verb(pshift(bell, -5), 1.8, 0.4), 0.18, 0.6)])
export('doorbell', doorbell, -2)

stamp = mix([(stereo(rate(load('bookPlace1.ogg'), 0.8)), 0, 1.0), (verb(boom(0.4), 0.8, 0.25), 0, 0.7)])
export('stamp', stamp, -2)

# Ruleta: golpe final con fichas
hit = load('jingles_HIT09.ogg')
export('ruleta_result', mix([(verb(hit, 1.4, 0.35), 0, 1.0), (stereo(chips[3]), 0.02, 0.6)]), -2)
export('ruleta_roll', fade(load('dice-shake-1.ogg'), 0.01, 0.1), -6, mono=True)

# Se abre la oscuridad: trueno entero, gong grave y drone de terror
drone = fade(filt(load('horror_effect1.wav', 0.0, 3.6), 'lowpass', 2500), 0.6, 1.5)
gong = rate(load('bong_001.ogg'), 0.25)
unlock = mix([(stereo(fade(thunder, 0.01, 2.5)), 0, 1.0),
              (verb(boom(0.18), 3.0, 0.5), 0.05, 1.1),
              (verb(filt(gong, 'lowpass', 1200), 3.0, 0.55), 0.6, 0.9),
              (verb(drone, 2.4, 0.35), 0.4, 0.55),
              (verb(pshift(laugh1, -7), 2.8, 0.5, 3000), 1.6, 0.55)])
export('unlock', unlock, 0)

# Victoria: fichas cayendo + saxo triunfal + golpe orquestal
cascade = [(stereo(chips[i % 6]), i * 0.09, 0.55, (i % 3 - 1) * 0.5) for i in range(10)]
win = mix(cascade + [(verb(load('jingles_SAX10.ogg'), 1.4, 0.3), 0.85, 1.0),
                     (verb(load('jingles_SAX16.ogg'), 1.6, 0.35), 0.85 + 0.62, 1.0),
                     (verb(hit, 2.0, 0.4), 0.85 + 0.62 + 0.42, 0.9),
                     (verb(boom(0.3), 2.0, 0.4), 0.85 + 0.62 + 0.42, 0.8)])
export('win', win, 0)

deseo = mix([(verb(maxi, 1.6, 0.4, 9000), 0, 0.7), (verb(bell, 2.4, 0.5, 9000), 0.1, 0.9),
             (verb(load('jingles_SAX15.ogg'), 1.8, 0.4), 0.35, 0.9)])
export('deseo', deseo, -2)
