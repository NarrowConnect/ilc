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
# A versão 4 do Conflito entra inteira: nome da foto e posição dela no PDF.
for par in \
  capa:0 h-batalha:1 x-junto:2 i-7:3 r-depois:4 q-2:5 m-frente:6 o-coronel:8 quartel:9 q-1:10 q-3:12 \
  u-infantaria:13 u-batedores:14 u-socorristas:15 u-engenheiros:16 u-motorizada:17 u-artilharia:18 \
  u-mecanizada:19 u-blindada:20 s-quartel:21 s-treino:22 s-comprar:23 g-hoje:24 g-novo:25 s-mapa:26 \
  s-mobilizar:27 s-convite:28 s-aviso:29 campo:30 s-partes:31 s-ordem:32 s-pausa:33 s-feito:34 \
  o-destruir:35 o-explodir:36 o-resgatar:38 o-radio:39 o-escoltar:40 o-defender:41 o-moradores:42 \
  o-mapa:43 o-montar:44 o-parar:45 o-artilharia:46 c-1:47 c-2:48 c-3:49 c-4:50 t-planicie:51 \
  t-montanha:52 t-floresta:53 t-deserto:54 t-cidade:55 t-costa:56 s-dupla:57 s-resultado:58 \
  s-arvorona:60 s-cam-infantaria:61 s-cam-blindados:62 s-cam-engenharia:63 s-cam-inteligencia:64 \
  s-cam-retaguarda:65 s-cam-marinha:66 s-cam-aeronautica:67 v-muro:68 v-rio:69 v-base:70 v-bonecos:71 \
  v-balao:72 v-tunel:73 s-arvore:74 s-tutorial:75 n-base:77 b-lancha:78 b-transporte:79 b-cacaminas:80 \
  b-fragata:81 b-submarino:82 b-portaavioes:83 n-campo:84 mn-1:85 mn-2:86 mn-3:87 mn-4:88 mn-5:89 \
  mn-6:90 a-base:91 p-drone:92 p-helicoptero:93 p-cargueiro:94 p-radar:95 p-caca:96 p-bombardeiro:97 \
  a-campo:98 ma-1:99 ma-2:100 ma-3:101 ma-4:102 ma-5:103 ma-6:104 s-estaleiro:105 s-voo:106 i-20:108 \
  i-1:109 i-2:110 i-3:111 i-4:112 i-5:113 i-6:114 i-8:116 i-9:117 i-10:118 i-11:119 i-12:120 i-13:121 \
  i-14:122 i-15:123 i-16:124 i-17:125 i-18:126 i-19:127 i-21:129 i-22:130 i-23:131 i-24:132 i-25:133 \
  i-26:134 i-27:135 i-28:136 s-pelotao:137 k-muralha:138 k-neblina:139 k-trovao:140 k-ferrugem:141 \
  k-pressa:142 k-espelho:143 s-coronel:144 s-operacao:145 r-antes:146 \
  ; do c c4 "${par#*:}" "${par%%:*}"; done
c c4 7 comandar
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
c cv 10 f-cidade
c cv 12 t-auto
c cv 1 t-area
c g 0 esplanada
c g 7 t-ministerios
c g 8 t-saude
c g 5 t-semana
c g 2 t-hoje
rm -rf "$X"
