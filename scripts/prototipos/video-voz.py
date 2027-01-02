"""Narração dos vídeos (docs 59 e 66) com a voz livre Kokoro: python video-voz.py <roteiro.json> <pasta> <pasta do modelo>.
Grava um .wav por fala e falas.json com a duração, a hora de cada palavra e a de cada corte (`|`)."""
import json
import re
import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

roteiro, pasta, modelo = sys.argv[1:4]
k = Kokoro(f"{modelo}/kokoro.onnx", f"{modelo}/voices.bin")


def pausas(som, taxa):
    """Silêncios dentro da fala: [começo, fim], em segundos."""
    passo = taxa // 100
    alto = [np.abs(som[i : i + passo]).max() > 0.02 for i in range(0, len(som), passo)]
    saida, ini = [], None
    for i, a in enumerate(alto + [True]):
        if not a and ini is None:
            ini = i
        elif a and ini is not None:
            if i - ini >= 7 and ini > 0 and i < len(alto):
                saida.append((ini / 100, i / 100))
            ini = None
    return saida


falas = []
for i, texto in enumerate(json.load(open(roteiro))):
    som, taxa = k.create(texto.replace("|", ""), voice="pf_dora", speed=1.1, lang="pt-br")
    alto = np.where(np.abs(som) > 0.012)[0]
    som = som[max(0, alto[0] - 900) : alto[-1] + 1800]
    som = som / max(0.01, np.abs(som).max()) * 0.9
    sf.write(f"{pasta}/{i:02}.wav", som, taxa)
    dur = len(som) / taxa
    # A pontuação cai nos silêncios mais longos; entre eles, o tempo se divide pelas letras.
    grupos = [g for g in re.split(r"(?<=[.,:?!])\s*", texto.replace("|", " | ")) if g.strip(" |")]
    grupos = [g.split() for g in grupos]
    maiores = sorted(sorted(pausas(som, taxa), key=lambda p: p[0] - p[1])[: len(grupos) - 1])
    if len(maiores) < len(grupos) - 1:
        grupos, maiores = [sum(grupos, [])], []
    palavras, cortes = [], []
    for g, a, b in zip(grupos, [0.03] + [p[1] for p in maiores], [p[0] for p in maiores] + [dur - 0.07]):
        total = sum(len(p) + 1 for p in g if p != "|")
        for p in g:
            if p == "|":
                cortes.append(round(a, 3))
                continue
            fim = a + (len(p) + 1) / total * (b - a)
            total -= len(p) + 1
            palavras.append([p, round(a, 3), round(fim, 3)])
            a = fim
    falas.append({"dur": dur, "palavras": palavras, "cortes": cortes})
json.dump(falas, open(f"{pasta}/falas.json", "w"), ensure_ascii=False)
print(len(falas), "falas,", round(sum(f["dur"] for f in falas), 1), "s")
