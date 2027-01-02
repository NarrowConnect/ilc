# 65 — Novo conceito de jogo aplicado às cidades: plano

**Situação:** plano em PDF entregue em 01/01/2027, à espera das respostas do dono. **Nada foi programado e o código não está autorizado.** O PDF, com 25 páginas, é [`prototipo/Cidades_que_vivem.pdf`](prototipo/Cidades_que_vivem.pdf).

![Uma cidade](assets/blocos/cidade.jpg)

## 1. O que o dono pediu (01/01/2027)

O texto "Nação Digital: novo conceito de jogo" transforma o jogo num simulador de sociedade:

- quatro áreas de carreira: Administração Pública, Empresarial, Militar e Civil, com troca livre;
- cidades que vão de povoado a vila, cidade e metrópole, por oito fatores: moradia, emprego, educação, saúde, segurança, infraestrutura, qualidade de vida e desenvolvimento econômico;
- moradores simulados e empresas automáticas;
- administração automática básica quando não há prefeito;
- ciclo entre governo, empresas, população, impostos, ciência e defesa;
- as mecânicas de hoje preservadas;
- primeiro passo: um protótipo do sistema de cidades.

**Prefeitos, governadores e governo central ficam para um plano separado, depois.** A parte militar está no plano do Conflito (doc 59).

## 2. O que falta o dono decidir

Tudo aqui é proposta nossa. Os números são ilustrativos e, quando programados, entram em `settings`.

| Assunto | Proposta |
| --- | --- |
| Cidades | Sete, uma em cada província da DG no mapa de guerra. Três abertas no começo: Capital Democrática (a cidade de hoje), Campos do Leste e Costa do Poente |
| Fases | Povoado até 1.999 moradores, vila até 9.999, cidade até 39.999, metrópole de 40.000 em diante |
| Empresas automáticas | Cobrem 70% do básico no povoado e descem até 25% na metrópole, conforme os jogadores produzem |
| Administração automática | Mantém os serviços em até 55 de 100. Não faz obra grande, não muda imposto e não mexe no que é de jogador |
| Peso dos fatores | Moradia e emprego 20% cada, saúde 15%, educação, segurança, infraestrutura e qualidade de vida 10% cada, economia 5% |
| Ritmo | Com 10 jogadores, vila em 1 mês e cidade em 3 |
| Impostos da cidade | 80% ficam nela e 20% vão para ciência, defesa e cidades menores |
| Mudar de área | Livre, com o XP guardado |
| Começo | Protótipo de uma cidade, fora do jogo |

## 3. A conta de exemplo

`node scripts/prototipos/cidade-sim.mjs` faz um dia por vez, sem sorteio. Serve para mostrar o formato do crescimento, **não é o simulador de economia** (doc 19).

| Caso | Dia 60 | Dia 180 | Vila | Cidade | Metrópole |
| --- | --- | --- | --- | --- | --- |
| Sem jogador | 1.335 | 4.072 | dia 104 | não chega | não chega |
| 10 jogadores | 5.349 | 38.965 | dia 30 | dia 86 | não chega |
| 30 jogadores | 7.494 | 54.922 | dia 25 | dia 69 | dia 134 |

## 4. Notas para quem for programar

- **População:** uma linha por cidade, nunca por morador. A soma das cidades com o interior continua sendo a população virtual de hoje (100 mil), para não mexer de uma vez no Mercado Nacional nem nos pontos de efetivo do Conflito.
- **Dinheiro:** cada cidade precisa de uma conta da população e de um caixa no ledger. Salário, compra e imposto são transferências; nenhum Đ nasce fora do BCD.
- **Empresas automáticas:** partem da oferta do Mercado Nacional que já recua (doc 14, seção 8), separada por cidade.
- **Fatores:** os seis atributos do bairro (`town.tick`, doc 53) alimentam os oito. Não criar outra tabela.
- **Mapa de guerra:** continua separado do Mundo. Não há batalha na cidade. Província conquistada entra como povoado com administração automática.
- **Blocos dos cidadãos:** os do doc 58, um por pessoa, em uma cidade por vez.

## 5. Etapas propostas

1. Protótipo da cidade, fora do jogo.
2. Capital viva: população, fatores e painel.
3. Blocos dos cidadãos (doc 58).
4. Administração e empresas automáticas.
5. Três cidades abertas.
6. Áreas de carreira.
7. Defesa ligada à economia (doc 59).
8. Administração Pública (plano separado).

## 6. Como gerar o PDF de novo

```bash
node scripts/prototipos/blocos.mjs /tmp/bl
node scripts/prototipos/pdf-cidades.mjs /tmp/bl plano.pdf
```

O vídeo que explica este conceito usa o mesmo programa do vídeo do bairro: veja o [doc 58, seção 6](58_PLANO_CIDADE_POR_BLOCOS.md).
