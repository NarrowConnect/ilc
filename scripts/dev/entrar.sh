#!/bin/bash
# Entra como admin@nd.dev no ambiente local e grava em <pasta>/rt.txt o valor do cookie nd_rt.
# Rode antes de CADA abertura do navegador: o valor é trocado a cada uso.
S=$(realpath "${1:?informe a mesma pasta do subir.sh}")
A=localhost:3000/api/v1/auth/otp
J='content-type: application/json'
psql -w "${DEV_DATABASE_URL:-postgres://nd:nd@localhost:5432/nd_shot}" -qc 'delete from otp_codes'
curl -s -XPOST $A/request -H "$J" -d '{"identifier":"admin@nd.dev"}' >/dev/null
sleep 1
CODE=$(grep '^\[dev\]' "$S/api.log" | tail -1 | grep -oE 'código: [0-9]{6}' | grep -oE '[0-9]{6}')
curl -s -c "$S/ck.txt" -XPOST $A/verify -H "$J" -d "{\"identifier\":\"admin@nd.dev\",\"code\":\"$CODE\"}" >/dev/null
awk '/nd_rt/{print $7}' "$S/ck.txt" >"$S/rt.txt"
[ -s "$S/rt.txt" ] && echo 'Entrou' || { echo 'Não entrou: veja api.log'; exit 1; }
