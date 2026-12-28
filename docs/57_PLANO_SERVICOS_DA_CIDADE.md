# 57 — Serviços da cidade: plano

**Situação:** versão 2, de 28/12/2026, ajustada ao salário e ao ritmo novo das carreiras ([doc 21](21_CARREIRAS_E_XP.md)); à espera da aprovação do dono. Nada disto está programado. O PDF que ele recebeu é [`prototipo/Novos_servicos_da_cidade.pdf`](prototipo/Novos_servicos_da_cidade.pdf).

## 1. O pedido e a leitura

| Pedido do dono | Proposta |
| --- | --- |
| Aviões que mudam com o nível do aeroporto | I: teco-teco. II: bimotor e o jato de hoje. III: jato grande e cargueiro. O avião da faixa acompanha |
| Tirar as carreiras de polícia e bombeiro e abrir os jogos | Os quatro jogos viram mini jogos comuns e as ocorrências viram Chamados, abertos a todos |
| Lixo, médico, transporte público e táxi, sem carreira nova | Quatro obras e oito jogos, dois por serviço |
| Post automático no Feed | Pesquisa concluída, obra pronta e nível novo, assinados por um ministério |

## 2. Obras propostas

| Obra | Conta que atende | Tábua | Aço | Dias | Habitantes | Fase | Lugar |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Central de Reciclagem (3×2) | `esgoto` | 900 | 700 | 4 | 25.000 | 2 | 32, 42 |
| Pronto-socorro (3×2) | `saude` | 900 | 600 | 4 | 25.000 | 2 | 35, 14 |
| Terminal de Ônibus (4×3) | `lazer` | 900 | 900 | 5 | 25.000 | 2 | 13, 6 |
| Ponto de Táxi (2×2) | `lazer` | 400 | 200 | 2 | 15.000 | 1 | 18, 7 |

Os lugares estão livres no bairro inicial (`starterWorld` e `RESERVED_SITES`). Falta conferir no mapa de produção antes de reservar.

## 3. Jogos propostos

| Serviço | Jogos |
| --- | --- |
| Coleta | Coleta Nacional (caminho com combustível) e Separação Certa (cinco lixeiras) |
| Saúde | Plantão Médico (quem chamar primeiro) e Raio-X (achar a fratura) |
| Ônibus | Linha do Bairro (desenhar a rota) e Ponto a Ponto (frear na faixa) |
| Táxi | Siga a Indicação (virar pela dica) e Troco Certo (notas e moedas de brincadeira) |

Todos pagam como mini jogo comum: `rewards.minigame`, dentro de `limits.minigames_per_day`. O teto por dia não muda.

## 4. O que a programação precisa cuidar

- **Aviões:** `Airfield` usa `jet()` em todo nível. Passa a escolher o modelo pelo nível. O jato grande pede vagas mais afastadas; o jogo abre no máximo três pedidos.
- **Carreiras:** dependem delas `CAREERS`, `CAREER_BRANCHES`, `CAREER_GAMES`, as missões, `INCIDENT_WORKS`, o assunto `ocorrencias` do celular e `Para você hoje`. `career_members` e `xp_events` ficam como histórico.
- **Troca do XP:** lançamento novo em `xp_events`, idempotente, fora dos tetos do dia e uma vez por carreira encerrada. A patente não passa. A carreira Militar não recebe.
- **Salário de quem trocar:** guardar o valor que a pessoa recebia e pagar o maior entre ele e o da nova patente, em `payCareerSalaries`. Depois, tirar `policia` e `bombeiro` de `careers.salaries`.
- **Chamados:** `town_incidents.career` passa a dizer o serviço. Pontos novos em `esgoto`, `saude` e `lazer`, com até 5 por dia; Segurança segue com até 10.
- **Posts:** `feed_posts.author_id` é obrigatório e hoje guarda o admin. O post automático precisa de um autor do sistema e de uma chave única por pesquisa ou obra, gravada na mesma transação que conclui. As fotos vão prontas no aplicativo.
- **Economia:** índices mais altos somam produção. Simular antes das etapas 2, 3 e 4, com `--salary 1` (doc 19, seção 5c).

## 5. Etapas

1. Aviões por nível e posts automáticos.
2. Fim das duas carreiras, jogos abertos e Chamados.
3. Coleta e saúde.
4. Ônibus e táxi.

## 6. Decisões que esperam o dono

Avião da faixa, destino do XP, salário de quem trocar, prêmio dos jogos liberados, Chamados abertos, nome da coleta, prédios e jogos novos, quando sai post, resumo do que já ficou pronto e quando começar (recomendado: já, uma etapa por vez).

## 7. Como refazer as imagens

```bash
pnpm --filter @nd/shared build
node scripts/prototipos/cidade.mjs <pasta>                  # cenas 3D, jogos e telas
convert docs/assets/bairro-etapa3/jogos.jpg -crop 4x1@ +repage <pasta>/ja-%d.jpg
node scripts/prototipos/pdf-cidade.mjs <pasta> docs/prototipo/Novos_servicos_da_cidade.pdf
```
