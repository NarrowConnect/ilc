#!/usr/bin/env bash
# Tira dos PDFs anteriores as fotos que o plano único reaproveita: fotos-unico.sh <pasta das imagens>
set -euo pipefail
P="$(cd "$(dirname "$0")/../../docs/prototipo" && pwd)"
O="$1"
X="$(mktemp -d)"
mkdir -p "$O"
tira() { mkdir -p "$X/$1"; pdfimages -j "$P/$2.pdf" "$X/$1/i"; }
tira c4 Conflito_mais_interativo
tira cc Conflito_no_novo_conceito
tira b4 Cidade_com_um_bloco_por_cidadao
tira cv Cidades_que_vivem
tira g Governo_que_anda_toda_semana
c() { cp "$X/$1/i-$(printf %03d "$2").jpg" "$O/$3.jpg"; }
i=13; for u in infantaria batedores socorristas engenheiros motorizada artilharia mecanizada blindada; do c c4 $i u-$u; i=$((i+1)); done
c c4 59 mapa-frente
c c4 31 batalha
c c4 0 capa-conflito
c c4 10 q1
c c4 11 q2
c c4 12 q3
c c4 58 resultado
i=78; for u in lancha transporte cacaminas fragata submarino portaavioes; do c c4 $i b-$u; i=$((i+1)); done
i=92; for u in drone helicoptero cargueiro radar caca bombardeiro; do c c4 $i p-$u; i=$((i+1)); done
c c4 107 x-junto
c c4 5 treinar
c c4 7 comandar
c c4 8 voltar
c c4 138 cor1
c c4 139 cor2
c c4 140 cor3
c cc 0 capa-cc; 
c cc 18 paz1
c cc 19 paz2
c cc 20 paz3
c cc 21 paz4
c cc 22 paz5
c cc 23 paz6
c cc 1 ciclo-cidade
c cc 2 ciclo-industria
c cc 3 ciclo-defesa
c cc 24 defesa; for n in 11 12 13 14; do c cc $n ccf$n; done
c b4 0 capa-bairro
c b4 1 centro
c b4 2 bloco
c b4 3 visita
c b4 5 planta
c b4 6 tamanhos
c b4 7 tam-p
c b4 8 tam-m
c b4 9 tam-g
c b4 10 t-tamanho
c b4 15 troca1
c b4 16 troca2
c b4 17 t-troca
c b4 21 vida
c b4 23 costa
c b4 77 t-bloco
c b4 78 t-construir
c b4 79 bonito
c b4 80 feio
c b4 81 t-indices
c b4 83 t-visita; for n in 0 1 2 3 4 5; do c b4 $((84+n)) est$n; done
c b4 97 t-estilo
c b4 98 t-enfeites
c b4 31 bl1
c b4 32 bl2
c b4 33 bl3
c b4 34 bl4
c cv 0 capa-cidade
c cv 2 nacao
c cv 3 povoado
c cv 4 vila
c cv 5 cidade
c cv 6 metropole
c cv 10 t-cidade
c cv 12 t-auto
c cv 1 t-area
c g 0 esplanada
c g 7 t-ministerios
c g 8 t-saude
c g 5 t-semana
c g 2 t-hoje
rm -rf "$X"
