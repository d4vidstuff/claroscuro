# Sonidos

`build_sfx.py` arma los `.mp3` de `public/sfx/` a partir de las muestras CC0 listadas en
`public/sfx/CREDITOS.md`. Para regenerarlos: descargá esos paquetes en una carpeta, descomprimí
los `.zip` y corré:

```bash
pip install librosa soundfile scipy numpy
python3 build_sfx.py <carpeta-con-las-muestras> ../../public/sfx
python3 manifest.py ../../public/sfx
```

Necesita `ffmpeg` para exportar a MP3.
