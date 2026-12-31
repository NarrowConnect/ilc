"""Prepara as imagens da página dos estilos 11 a 20 (doc 64).
Uso: python3 fotos-telas.py <pasta das telas capturadas> <pasta de saída>"""
import os
import re
import sys

import numpy as np
from PIL import Image, ImageFilter

telas, saida = sys.argv[1:3]
fonte = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../apps/web/src/art')
os.makedirs(saida, exist_ok=True)


def gibi(im):
    """Mapa em quadrinhos: cores chapadas e contorno preto, a partir da foto real."""
    base = im.convert('RGB').filter(ImageFilter.MedianFilter(5))
    a = np.asarray(base).astype(float)
    borda = np.zeros(a.shape[:2])
    for dx, dy in ((2, 0), (0, 2), (2, 2)):
        borda = np.maximum(borda, np.abs(a - np.roll(a, (dy, dx), (0, 1))).sum(2))
    cor = np.round(a / 36) * 36
    cor = np.clip((cor - 128) * 1.12 + 142, 0, 255)
    cor[borda > 62] = (26, 20, 32)
    return Image.fromarray(cor.astype('uint8')).filter(ImageFilter.SMOOTH)


mapas = {n: Image.open(f'{telas}/cv-{n}.png').convert('RGB') for n in ('mundo-dia', 'mundo-tarde', 'mundo-noite', 'conflito')}
mapas['mundo-gibi'] = gibi(mapas['mundo-dia'])
mapas['conflito-gibi'] = gibi(mapas['conflito'])
for n, im in mapas.items():
    im.save(f'{saida}/m_{n}.webp', quality=66, method=6)

usadas = set()
for f in os.listdir(telas):
    if f.endswith('.html'):
        usadas |= set(re.findall(r'/src/art/([\w/-]+)\.webp', open(f'{telas}/{f}').read()))
for n in usadas:
    im = Image.open(f'{fonte}/{n}.webp')
    lado = 230 if n.startswith('mini/') else 700
    im.thumbnail((lado, lado))
    im.save(f'{saida}/a_{n.replace("/", "_")}.webp', quality=74, method=6)
im = Image.open(os.path.join(fonte, '../../public/logo.png'))
im.thumbnail((90, 90))
im.save(f'{saida}/a_logo.webp', quality=80)
