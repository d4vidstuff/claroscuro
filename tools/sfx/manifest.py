"""Genera manifest.json: cuántas variantes tiene cada sonido y una ganancia por archivo
para que las variantes de un mismo sonido suenen parejas."""
import glob, json, os, sys, collections, numpy as np, librosa, warnings
warnings.filterwarnings('ignore')
d = sys.argv[1]
g = collections.defaultdict(dict)
for f in sorted(glob.glob(os.path.join(d, '*.mp3'))):
    name, idx = os.path.basename(f)[:-4].rsplit('_', 1)
    y, sr = librosa.load(f, sr=16000)
    fr = librosa.feature.rms(y=y, frame_length=1024, hop_length=256)[0]
    g[name][int(idx)] = 20 * np.log10(np.percentile(fr, 90) + 1e-9)
out = {}
for name, v in g.items():
    med = float(np.median(list(v.values())))
    out[name] = [round(float(10 ** (np.clip(med - v[i], -6, 6) / 20)), 3) for i in sorted(v)]
json.dump(out, open(os.path.join(d, 'manifest.json'), 'w'), indent=0)
print(len(out), 'sonidos,', sum(len(x) for x in out.values()), 'archivos')
