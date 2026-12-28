# 57 — Serviços da cidade: plano

**Situação:** plano **aprovado pelo dono em 28/12/2026** ("pode seguir"), com as recomendações da versão 2. As etapas vão em sequência; cada envio à `main` pede autorização. A situação de cada etapa está na seção 5. O PDF aprovado é [`prototipo/Novos_servicos_da_cidade.pdf`](prototipo/Novos_servicos_da_cidade.pdf).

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

| Etapa | O que entra | Migration | Situação |
| --- | --- | --- | --- |
| 1 | Aviões por nível e posts automáticos | `0063_feed_automatico` | Pronta na branch |
| 2 | Fim das duas carreiras, jogos abertos e Chamados | | A fazer |
| 3 | Coleta e saúde | | A fazer |
| 4 | Ônibus e táxi | | A fazer |

### Etapa 1: aviões por nível e posts automáticos

- **Aviões:** os modelos estão em `world/aircraft.ts` (`FLEET`, por nível). `Airfield` recebe o nível, e no III as vagas ficam mais afastadas (`gatesOf`). O avião da faixa (`plane.ts`) troca no voo seguinte à subida de nível. A cor continua sendo a do país do pedido. Só visual.
- **Posts:** `publishGovPost` grava na mesma transação que conclui a pesquisa ou a obra. `feed_posts.auto_key` (`tech:<id>`, `work:<id>`, `resumo`) é único: cada assunto sai uma vez, e removido não volta. O texto vem de `shared/gov-posts.ts` e nunca cita jogador.
- **Autor:** `author_id` fica vazio só nesses posts (a tabela obriga). Curtida e comentário funcionam e não avisam ninguém. Denúncia vai para a moderação, sem caso no SARC.
- **Resumo:** o worker publica uma vez, ao ligar, o que já estava pronto (`publishCitySummary`).
- **Fotos:** uma por obra e por pesquisa em `apps/web/src/art/posts`. Obra ou pesquisa nova pede a foto dela (há teste): `node scripts/prototipos/posts.mjs apps/web/src/art/posts work-<id>`.
- **Ver no mapa:** `/mundo#obra/<id>` e `/mundo#pesquisa/<id>`.
- **Controle do admin:** `feed.auto_posts` (1 liga, 0 desliga) e Apagar publicação no menu do post.

![Posts do governo e o Ver no mapa](assets/servicos-cidade/etapa1-feed.jpg)
![Pátio do aeroporto nos três níveis](assets/servicos-cidade/etapa1-avioes.jpg)

## 6. Decisões do dono (28/12/2026)

Todas como recomendado no PDF: avião da faixa muda com o nível; XP de polícia e bombeiro vai para uma carreira civil, sem prova; quem trocar mantém o salário; jogos liberados pagam como mini jogo; Chamados abertos a todos; nome Coleta Nacional; quatro prédios e oito jogos; posts de pesquisa, obra e nível, com um resumo; começar já, uma etapa por vez.

## 7. Como refazer as imagens

```bash
pnpm --filter @nd/shared build
node scripts/prototipos/cidade.mjs <pasta>                  # cenas 3D, jogos e telas
convert docs/assets/bairro-etapa3/jogos.jpg -crop 4x1@ +repage <pasta>/ja-%d.jpg
node scripts/prototipos/pdf-cidade.mjs <pasta> docs/prototipo/Novos_servicos_da_cidade.pdf
```
