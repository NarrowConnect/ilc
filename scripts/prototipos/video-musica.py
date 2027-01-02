"""Música leve do vídeo do bairro, feita na hora: python3 video-musica.py <saida.wav> <segundos>."""
import sys
import wave

import numpy as np

SR = 48000
saida, dur = sys.argv[1], float(sys.argv[2])
n = int(dur * SR)
som = np.zeros(n + SR * 4)
BATIDA = 60 / 96


def nota(midi, t, d, vol, brilho=0.35):
    """Corda dedilhada: fundamental e harmônicos que somem mais rápido."""
    f = 440 * 2 ** ((midi - 69) / 12)
    x = np.arange(int(d * SR)) / SR
    y = sum(brilho**k * np.sin(2 * np.pi * f * (k + 1) * x) * np.exp(-x * (2.6 + k * 2.4)) for k in range(4))
    y *= np.minimum(1, x / 0.006) * np.minimum(1, (d - x) / 0.05)
    i = int(t * SR)
    fim = min(len(som), i + len(y))
    if i < len(som):
        som[i:fim] += vol * y[: fim - i]


def tapete(midi, t, d, vol):
    f = 440 * 2 ** ((midi - 69) / 12)
    x = np.arange(int(d * SR)) / SR
    y = (np.sin(2 * np.pi * f * x) + np.sin(2 * np.pi * f * 1.004 * x)) * np.sin(np.pi * x / d) ** 0.6
    i = int(t * SR)
    fim = min(len(som), i + len(y))
    if i < len(som):
        som[i:fim] += vol * y[: fim - i]


ACORDES = [(48, 64, 67, 72, 76), (45, 64, 69, 72, 76), (41, 65, 69, 72, 77), (43, 62, 67, 71, 74)]
ORDEM = [1, 3, 2, 4, 3, 2, 4, 3]
c, t = 0, 0.0
while t < dur:
    a = ACORDES[c % 4]
    nota(a[0], t, 2.2, 0.20, 0.25)
    nota(a[0] + 7, t + 2 * BATIDA, 1.6, 0.13, 0.25)
    for m in a[1:4]:
        tapete(m, t, 4.2 * BATIDA, 0.018)
    for k, j in enumerate(ORDEM):
        nota(a[j] + (12 if c % 8 > 3 and k % 4 == 3 else 0), t + k * BATIDA / 2, 1.1, 0.11 if k % 2 else 0.14)
    t += 4 * BATIDA
    c += 1
som = som[:n]
x = np.arange(n) / SR
som *= np.minimum(1, x / 0.8) * np.minimum(1, (dur - x) / 2.2)
som *= 0.5 / np.abs(som).max()
with wave.open(saida, 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((som * 32767).astype('<i2').tobytes())
