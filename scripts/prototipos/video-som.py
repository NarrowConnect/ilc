"""Junta os cortes, a narração, a música e os efeitos: python video-som.py <pasta da voz> <saida.mp4>.
Música e efeitos são feitos aqui, na hora: nada de gravação de terceiros."""
import json
import subprocess
import sys

import numpy as np
import soundfile as sf

pasta, saida = sys.argv[1:3]
T = 48000
linha = json.load(open(f"{pasta}/linha.json"))
N = int(linha["total"] * T) + 1
rng = np.random.default_rng(7)


def soma(pista, som, t, ganho=1.0):
    i = int(t * T)
    som = som[: max(0, len(pista) - i)]
    pista[i : i + len(som)] += som * ganho


def tempo(d):
    return np.arange(int(d * T)) / T


def nota(midi, d, brilho=0.35):
    """Tecla de marimba: cai depressa e tem só dois harmônicos."""
    t, f = tempo(d), 440 * 2 ** ((midi - 69) / 12)
    return (np.sin(2 * np.pi * f * t) + brilho * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 18)) * np.exp(
        -t * 5
    ) * np.minimum(1, t * 300)


def ruido(d, corte):
    s = np.fft.rfft(rng.standard_normal(int(d * T)))
    f = np.fft.rfftfreq(int(d * T), 1 / T)
    s *= (f > corte[0]) * (f < corte[1])
    r = np.fft.irfft(s)
    return r / np.abs(r).max()


# Música: 112 por minuto, quatro acordes, marimba, baixo, bumbo e chocalho.
musica = np.zeros(N)
p = 60 / 112 / 2
acordes = [(60, 64, 67, 71), (57, 60, 64, 67), (53, 57, 60, 64), (55, 59, 62, 67)]
desenho = [0, 2, 1, 3, 2, 1, 3, 2]
t4 = tempo(0.22)
bumbo = np.sin(2 * np.pi * (48 * t4 + 7 * (1 - np.exp(-t4 * 28)))) * np.exp(-t4 * 14)
chocalho = ruido(0.05, (6000, 14000)) * np.exp(-tempo(0.05) * 70)
for i in range(int(linha["total"] / p)):
    t, a = i * p, acordes[(i // 16) % 4]
    soma(musica, nota(a[desenho[i % 8]] + (12 if (i // 64) % 2 and i % 2 else 0), 0.8), t, 0.16)
    if i % 8 in (0, 3, 6):
        tb = tempo(0.42)
        soma(musica, np.sin(2 * np.pi * 440 * 2 ** ((a[0] - 93) / 12) * tb) * np.exp(-tb * 5), t, 0.3)
    if i >= 16:
        if i % 4 == 0:
            soma(musica, bumbo, t, 0.34)
        soma(musica, chocalho, t, 0.05 if i % 2 else 0.025)
    if i % 16 == 0:
        ta = tempo(16 * p)
        cama = sum(np.sin(2 * np.pi * 440 * 2 ** ((m - 69) / 12) * ta) for m in a)
        soma(musica, cama * np.sin(np.pi * ta / ta[-1]) ** 0.5, t, 0.02)

voz = np.zeros(N)
for s in linha["sons"]:
    som, taxa = sf.read(f"{pasta}/{s['arquivo']}")
    som = np.interp(np.arange(0, len(som), taxa / T), np.arange(len(som)), som)
    soma(voz, som, s["t"])

efeitos = np.zeros(N)
tv = tempo(0.28)
vento = ruido(0.28, (500, 5000)) * np.sin(np.pi * tv / 0.28) ** 2
to = tempo(0.9)
estouro = ruido(0.9, (30, 900)) * np.exp(-to * 5.5)
tp = tempo(0.12)
ploc = np.sin(2 * np.pi * (420 * tp + 1900 * tp**2)) * np.exp(-tp * 26) * np.minimum(1, tp * 400)
EXPLODE = {"capa", "o-destruir", "o-escoltar", "x-junto", "k-trovao", "i-7"}
for c in linha["cortes"]:
    soma(efeitos, vento, max(0, c["t"] - 0.1), 0.1)
    if c["abre"]:
        for k, m in enumerate((72, 76, 79, 84)):
            soma(efeitos, nota(m, 0.9), c["t"] + 0.03 + k * 0.06, 0.2)
    elif c["etiqueta"]:
        soma(efeitos, ploc, c["t"] + 0.16, 0.22)
    if c["cena"] in EXPLODE:
        soma(efeitos, estouro, c["t"] + 0.3, 0.2)

# A música abaixa enquanto a voz fala.
jan = int(0.18 * T)
fala = np.convolve(np.abs(voz), np.ones(jan) / jan, "same")
fala = np.convolve(np.minimum(1, fala * 25), np.ones(jan) / jan, "same")
fim = np.minimum(1, (N - np.arange(N)) / (1.2 * T))
mix = voz * 0.95 + musica * (0.75 - 0.42 * fala) * fim + efeitos
mix = np.tanh(mix * 0.95)
sf.write(f"{pasta}/mix.wav", mix / np.abs(mix).max() * 0.95, T)
with open(f"{pasta}/cortes.txt", "w") as f:
    for i in range(len(linha["cortes"])):
        f.write(f"file 'cortes/{i:02}.mp4'\n")
subprocess.run(
    ["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", f"{pasta}/cortes.txt"]
    + ["-i", f"{pasta}/mix.wav", "-c:v", "libx264", "-preset", "medium", "-crf", "24", "-pix_fmt", "yuv420p"]
    + ["-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "160k"]
    + ["-movflags", "+faststart", "-shortest", saida],
    check=True,
)
