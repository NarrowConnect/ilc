"""Prepara as imagens da página dos estilos 11 a 20 (doc 64).
Uso: python3 fotos-telas.py <pasta das telas capturadas> <pasta de saída> <pasta das peças 3D>"""
import json
import os
import re
import sys

import numpy as np
from PIL import Image, ImageFilter

telas, saida, pecas = sys.argv[1:4]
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


mapas = {f[3:-4]: Image.open(f'{telas}/{f}').convert('RGB') for f in os.listdir(telas) if f.startswith('cv-')}
if 'mundo-tarde' in mapas:  # só a prova dos dez estilos usa o mapa em quadrinhos
    mapas['mundo-gibi'] = gibi(mapas['mundo-dia'])
    mapas['conflito-gibi'] = gibi(mapas['conflito'])
for n, im in mapas.items():
    im.save(f'{saida}/m_{n}.webp', quality=66, method=6)

usadas, emblemas = set(), set()
for f in os.listdir(telas):
    if f.endswith('.html'):
        h = open(f'{telas}/{f}').read()
        usadas |= set(re.findall(r'/src/art/([\w/-]+)\.webp', h))
        emblemas |= set(re.findall(r'src="/emblemas/([\w-]+)\.webp', h))
for n in usadas:
    im = Image.open(f'{fonte}/{n}.webp')
    lado = 230 if n.startswith('mini/') else 700
    im.thumbnail((lado, lado))
    im.save(f'{saida}/a_{n.replace("/", "_")}.webp', quality=74, method=6)
im = Image.open(os.path.join(fonte, '../../public/logo.png'))
im.thumbnail((90, 90))
im.save(f'{saida}/a_logo.webp', quality=80)
for n in emblemas:
    im = Image.open(os.path.join(fonte, f'../../public/emblemas/{n}.webp'))
    im.thumbnail((180, 180))
    im.save(f'{saida}/a_emblema_{n}.webp', quality=78, method=6)
# O escudo do Conflito vem da folha de peças 3D.
q = json.load(open(f'{pecas}/folha.json'))['lugar']['shield']
im = Image.open(f'{pecas}/folha.webp').crop([int(v * 2) for v in (q['x'], q['y'], q['x'] + q['w'], q['y'] + q['h'])])
im.thumbnail((90, 90))
im.save(f'{saida}/a_escudo.webp', quality=86, method=6)
