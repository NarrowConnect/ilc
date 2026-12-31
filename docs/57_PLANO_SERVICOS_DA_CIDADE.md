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
| 1 | Aviões por nível e posts automáticos | `0063_feed_automatico` | Na `main` em 28/12/2026 |
| 2 | Fim das duas carreiras, jogos abertos e Chamados | `0064_fim_policia_bombeiros` | Na `main` em 28/12/2026 |
| 3 | Coleta e saúde | `0065_coleta_e_saude` | Na `main` em 28/12/2026 |
| 4 | Ônibus e táxi | `0066_onibus_e_taxi` | Na `main` em 28/12/2026 |

> **Desde 31/12/2026** os jogos têm cinco níveis, regras novas e escolha de nível. Onde houver diferença, vale o [doc 63](63_NIVEIS_DOS_MINI_JOGOS.md).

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

### Etapa 2: jogos e Chamados abertos a todos

- **Fim das carreiras:** `endCareers` roda uma vez ao ligar (API e worker). Guarda patente e salário em `career_changes`, passa o vínculo para `saiu`, tira as duas de `careers.salaries` e abre a todos os projetos nacionais que eram só delas. Perguntas, provas e XP ficam no banco como histórico. `ENDED_CAREERS` guarda nomes e patentes.
- **Troca do XP:** em Carreiras, a janela "Sua carreira mudou" não tem prazo. `POST /careers/:id/move` lança o XP em `xp_events` (fonte `troca`), fora dos tetos, uma vez. Quem serviu nas duas leva tudo junto. Quem não está na carreira escolhida entra sem prova, na primeira patente. A Militar não recebe. O XP somado do Cidadão não conta a troca de novo.
- **Salário:** quem servia continua recebendo o valor daquele dia, antes e depois da escolha, até a patente atual pagar mais. Depois da escolha, sair da nova carreira encerra a garantia.
- **Título:** "Você serviu como Investigador" aparece em Carreiras, só para a própria pessoa.
- **Jogos:** Siga as Pistas, Trânsito Livre, Água na Fumaça e Vistoria Segura estão em `ARCADE_GAMES`: Đ20 na nota cheia, dentro das cinco partidas pagas do dia.
- **Chamados:** `CALL_SERVICES`, em `shared/incidents.ts`, diz o prédio e o índice de cada serviço; serviço novo entra ali, com ícone em `service-icon.tsx`. Qualquer cidadão atende. Paga como mini jogo, nas mesmas cinco partidas; depois delas, o ponto para a cidade continua valendo. No máximo quatro abertos juntos (`maxOpen`), e o serviço há mais tempo sem chamar vai primeiro. Teto por dia: 10 na Segurança e 5 nos outros (`maxOther`).
- **Avisos:** o assunto Chamados da cidade nasce desligado (`PUSH_OFF_BY_DEFAULT`). Continua ligado para quem servia.
- **Nomes que ficaram:** a rota `/ocorrencias`, a tabela `town_incidents` e o assunto `ocorrencias` guardam o nome antigo, para não quebrar avisos já enviados.
- **Economia:** simulação no [doc 19](19_SIMULADOR_ECONOMIA.md), seção 5c.

![Sua carreira mudou, Chamados e o resgate do gato](assets/servicos-cidade/etapa2-telas.jpg)

### Etapa 3: coleta e saúde

- **Obras:** Central de Reciclagem (`reciclagem`) e Pronto-socorro (`socorro`), escolhidas na votação do bairro depois que ele cresce (fase 2). A migration só acrescenta as duas em `town.works`, sem mexer no que já foi ajustado.
- **Lugar:** reservado em `RESERVED_SITES`. Se houver algo no lugar no mapa de produção, o prédio vai para o espaço livre mais perto, e nenhum lote com dono é tocado.
- **Jogos** (`shared/arcade/{coleta,separacao,plantao,raiox}.ts`, telas com o mesmo nome em `web/src/arcade`), abertos desde o deploy, sem esperar as obras:

| Jogo | O que se faz | Tempo | Nota |
| --- | --- | --- | --- |
| Coleta Nacional | Levar o caminhão pelas ruas e recolher os sacos antes que o combustível acabe | 90 s | Sobe com os sacos; metade deles ainda vale zero |
| Separação Certa | Mandar cada item da esteira para a lixeira da cor dele | 60 s | Acertos menos metade dos erros e dos perdidos |
| Plantão Médico | Escolher quem é atendido primeiro, em oito rodadas | 90 s | Acertos |
| Raio-X | Achar o osso quebrado em cinco imagens, com três tentativas | 60 s | 100, 50 ou 20 por imagem |

- **Raio-X e o gabarito:** o aparelho recebe onde está a fratura, porque precisa desenhá-la. É o mesmo caso dos riscos da Vistoria; o servidor continua dando a nota. A regra de quem atender é de jogo, não orientação médica.
- **Chamados:** Lixo na praça, Caminhão cheio, Plantão lotado e Queda no parque. A Coleta chama com a Central pronta; a Saúde, com o Pronto-socorro, o Hospital ou o Posto. Cada um soma até 5 pontos por dia em Esgoto ou em Saúde. Água e esgoto dividem um índice, então 5 pontos no esgoto valem 2,5 na tela.
- **No mapa:** o caminhão da coleta e a ambulância andam pelas ruas e param no chamado (`TEAM_CARS`, em `world/models.ts`). O caminhão pisca em amarelo; sirene é só de emergência. Modelos em `world/service-models.ts`.
- **Popup do Mundo:** popup alto não entra mais embaixo dos botões do alto. Com chamado aberto, só Atender fica em dourado.
- **Economia:** simulação no [doc 19](19_SIMULADOR_ECONOMIA.md), seção 5c.

![Jogos, prédios e Chamados da etapa 3](assets/servicos-cidade/etapa3-telas.jpg)

### Etapa 4: ônibus e táxi

- **Obras:** Terminal de Ônibus (`terminal`, fase 2) e Ponto de Táxi (`ponto_taxi`, fase 1, a mais barata do bairro). Migration e lugares como na etapa 3. As duas somam em Lazer.
- **Jogos** (`shared/arcade/{trajeto,ponto,indicacao,troco}.ts`), abertos desde o deploy:

| Jogo | O que se faz | Tempo | Nota |
| --- | --- | --- | --- |
| Linha do Bairro | Desenhar a linha que passa por todos os pontos e volta ao terminal, com um número certo de quadras | 90 s | Sobe com os pontos; sem voltar, perde 30 |
| Ponto a Ponto | Acelerar e frear para a porta parar na faixa de cinco pontos | 60 s | Freada brusca vale metade; passar direto vale zero |
| Siga a Indicação | Ouvir o passageiro e escolher a rua em cada esquina | 75 s | Acertos; seguir sempre em frente vale zero |
| Troco Certo | Montar o troco com notas e moedas | 60 s | Nove certos valem 100; errado tira meio |

- **Linha do Bairro** usa o bairro da Coleta (`web/src/arcade/bairro.ts`): ruas, casas e toque são os mesmos.
- **Ponto a Ponto** anda em passos fixos de 1/50 de segundo, iguais no aparelho e no servidor, que refaz a viagem inteira com os toques.
- **Troco Certo** usa dinheiro de brincadeira: nada sai nem entra na carteira.
- **Chamados:** Linha nova, Ônibus atrasado, Passageiro com pressa e Fila no Ponto de Táxi. O Ônibus chama com o Terminal pronto; o Táxi, com o Ponto. Somam até 5 pontos por dia em Lazer.
- **No mapa:** dois ônibus e dois táxis andam pelas ruas (`fleet`, em `TEAM_CARS`) e um deles para no chamado.
- **Economia:** simulação no [doc 19](19_SIMULADOR_ECONOMIA.md), seção 5c.

![Jogos, prédios e Chamados da etapa 4](assets/servicos-cidade/etapa4-telas.jpg)

## 6. Decisões do dono (28/12/2026)

Todas como recomendado no PDF: avião da faixa muda com o nível; XP de polícia e bombeiro vai para uma carreira civil, sem prova; quem trocar mantém o salário; jogos liberados pagam como mini jogo; Chamados abertos a todos; nome Coleta Nacional; quatro prédios e oito jogos; posts de pesquisa, obra e nível, com um resumo; começar já, uma etapa por vez.

## 7. Como refazer as imagens

```bash
pnpm --filter @nd/shared build
node scripts/prototipos/cidade.mjs <pasta>                  # cenas 3D, jogos e telas
convert docs/assets/bairro-etapa3/jogos.jpg -crop 4x1@ +repage <pasta>/ja-%d.jpg
node scripts/prototipos/pdf-cidade.mjs <pasta> docs/prototipo/Novos_servicos_da_cidade.pdf
```
