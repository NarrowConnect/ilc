# 48 — Guia de continuidade

> Fotografia de 27/12/2026, para uma conversa nova continuar o trabalho sem o histórico da anterior. As regras permanentes estão no [`CLAUDE.md`](../CLAUDE.md); a ordem dos fatos, no [doc 09](09_REGISTRO_DE_ACOES.md). Se este guia divergir deles, eles valem.

## 1. Comece por aqui

1. Leia o `CLAUDE.md` inteiro, este guia e as três últimas entradas do doc 09.
2. Confira `git status`, a branch e a diferença para a `main`: `git fetch origin main && git log --oneline origin/main..HEAD`.
3. Antes de mexer numa área, leia o doc dela (tabela na seção 2 do `CLAUDE.md`).
4. Veja na seção 5 o que espera resposta do dono. **Não comece o que está lá sem a resposta.**

## 2. Situação

| Item                | Estado em 27/12/2026                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------ |
| Branch de trabalho  | `claude/eager-lamport-7gj48x`                                                              |
| `main`              | `805752f`, com as verificações verdes. Falta nela só o plano do doc 47, este guia e os scripts |
| PR                  | Nenhum aberto                                                                              |
| Versão              | 2.5.0 (raiz, `package.json`; o APK tira a versão daí)                                      |
| Última migration    | `packages/db/drizzle/0050_funcionarios_habilidades.sql`                                    |
| Produção            | Dono avisado para implantar `ilc-api`, `ilc-worker` e `ilc`; **sem confirmação de que fez** |
| Alpha 1.0           | Aguardando os 7 dias de teste. Sem função nova antes do fim, salvo exceção do dono          |

## 3. Como o dono trabalha

- Escreve pelo celular, em mensagens curtas e às vezes com erro de digitação. Interprete pela intenção.
- Quer resposta em português simples, direta, sem jargão. Plano para aprovar funciona melhor em **PDF com imagens**; o detalhe técnico vai em `.md`.
- Costuma dizer "pode seguir": continue pelas recomendações já apresentadas e documente as escolhas como "decisões tomadas na entrega (o dono pode mudar)".
- Dúvida importante vira pergunta objetiva com opção recomendada.
- "Push na `main`" é autorização **daquela** entrega, não permanente.
- Valoriza: aparência bem-acabada, telas parecidas com o Instagram no Feed, menos texto e mais ícone, sensação de recompensa, toque confortável no celular.

## 4. Decisões do dono que continuam valendo

### Interface

- Menu: Início · Mundo · Conflito · Governo · Cidadão · Mais. O Início é o Feed, **sem saldo à mostra**.
- Foto do Feed entra inteira; cortar é opcional.
- Nada pode ficar atrás da barra de notificações nem da barra do Android.
- Menções: sugere quem a pessoa segue; os outros, pelo apelido completo.
- Cada jogo tem a própria miniatura.

### Economia

- Todas as recompensas recorrentes ficam abaixo de Đ300 por dia.
- Preço de referência em centavos: trigo 60, farinha 170, pão 130, madeira 50, tábua 170, minério 60, aço 220.
- Equipe **completa**: +60% de produção por 20% do lucro, somando todos. No nível I (2 vagas), cada um produz +30% e recebe 10%. Sem lucro, não há salário. O nível do funcionário não muda a porcentagem.
- Funcionário sobe com 7 dias trabalhados e treino (Đ60, Đ90, Đ120), e escolhe Automático, Produção ou Rapidez.
- O plano do dia paga acelerador, não Đ. Acelerador não tem efeito na guerra.
- Pesquisa: 9 ramos civis e 3 militares.

### Fidelização (limites, doc 34, seção 5)

- Faltar nunca tira nada. Sem urgência falsa e sem sorteio pago.
- Ao bater o limite do dia, a tela diz que o dia está completo.

### Conflito e Infiltrados

- O mapa recomeça a cada temporada; patente, habilidades e medalhas ficam.
- Falhar num serviço leva só ao hospital.
- Infiltrados: partida na horizontal, sem mortes, serviço de salas separado, prêmio em Đ mais 1 acelerador por partida, até 10 por dia.

### Mini jogos

- Cerca de 1 minuto. Dois por carreira, que rendem XP e nunca Đ por partida.

## 5. À espera do dono

| Assunto                                                                       | Onde ver              | Recomendação                         |
| ----------------------------------------------------------------------------- | --------------------- | ------------------------------------ |
| **Enviar a fase 1 das empresas à `main`** (programada em 27/12/2026)          | Doc 47, seção 3.3     | Ver as telas e enviar                |
| As oito decisões das melhorias das empresas                                   | Doc 47, seção 9       | A coluna "Recomendação"              |
| Regra de branches para o projeto novo                                         | Seção 10 deste guia   | Uma branch por conversa              |
| Validar a venda explicada                                                     | Doc 46, seção 9       | –                                    |
| 288 perguntas dos exames                                                      | Doc 40, seção 11      | Aprovar por carreira                 |
| 12 ramos de pesquisa                                                          | Doc 40, seção 12      | Começar pelo passo 1                 |
| Três ajustes do Mercado Nacional                                              | Doc 40, seção 8       | Rever o limite de 25%: pode travar empresa nível III com equipe treinada |
| Tetos de Đ do Infiltrados (`spy.reward_daily_cap` e `spy.reward_weekly_cap`)  | Doc 39, seção 0.3     | Em zero, não paga Đ                  |
| Dúvidas das carreiras (análise sem pesquisa ativa, engenheiro sem obras)      | Doc 21                | –                                    |
| Voltar ao ponto no Feed, desfazer, puxar para atualizar                       | Doc 45, seção 5       | Pequenos; podem ir juntos            |
| Demanda do Mercado acima de 50 empresas                                       | Doc 46, seção 6       | Rever quando chegar perto            |

## 6. Próximos trabalhos, em ordem

### 6.1 Empresas, fase 1 (programada em 27/12/2026, branch `claude/project-thread-7t5g7n`)

1. **Falência não cancela ordens abertas.** Visto por leitura, sem reproduzir. Escreva primeiro o teste que falha, em `packages/core/src/companies.integration.test.ts`. `liquidateCompany` está em `packages/core/src/companies.ts`; o fechamento de ordem é `closeOrder`, em `market.ts`. Cuidado: ordens travam **produto antes de empresa**, e a liquidação já segura a empresa.
2. **Medalhas da empresa.** Tuplas em `CIVIL` (`packages/shared/src/achievements.ts`) e medidas em `ALL` (`packages/core/src/achievements.ts`). São recalculadas a cada consulta, então a medida não pode cair.
3. **Painel "Vale a pena?".** Regra pura em `packages/shared/src/worth.ts` e rota `GET /companies/:id/worth`.

### 6.2 Depois dos 7 dias de teste

1. **Check-in diário.** Existem só as regras, `packages/shared/src/checkin.ts` e o teste; nada usa ainda. Valores: no Mundo, baú de 1 parcela de acelerador; no Conflito, 10 de material e 10 XP militar (dentro dos 80 do dia); 5 dias completos nos dois mapas dão 5 parcelas e enfeite exclusivo; 7 dias, selo dourado; plano do dia passa de 1 para 2 parcelas. Sem Đ novo.
2. **Terreno personalizado e visita com curtida.** Existem só as regras, `packages/shared/src/plot-style.ts`; nada usa ainda.
3. **Conflito:** relatório de volta, decisões no serviço, comboio e mensagem, divisão com nome e história.
4. **Temporadas de 8 semanas**, com mapa novo e galeria.
5. **Empresas, fases 2 a 6** (doc 47).
6. Exames e 12 ramos de pesquisa, quando aprovados.

O dono **descartou** desta leva: andar pela cidade e ocorrências do dia.

## 7. Ambiente local

```bash
pnpm install && pnpm -r build
pg_ctlcluster 16 main start              # confira sempre antes: ele para sozinho às vezes
scripts/dev/verificar.sh                 # todas as verificações juntas; tudo precisa dar 0

L=$(mktemp -d)                           # pasta dos logs
createdb -h localhost -U nd nd_shot      # só na primeira vez
scripts/dev/subir.sh "$L"                # API :3000, site :5173 e salas
scripts/dev/entrar.sh "$L"               # grava $L/rt.txt; repita antes de CADA abertura do navegador
```

No Playwright, coloque o conteúdo de `rt.txt` no cookie `nd_rt`, domínio `localhost`, caminho `/api/v1/auth`, `httpOnly` e `sameSite: 'Strict'`. Para parar, encerre só os processos dos arquivos `.pid` e os filhos deles.

- **Telas:** confira em 384 e 320 px, com movimento reduzido e sem rolagem lateral. Cena 3D pede `--use-gl=angle --use-angle=swiftshader`.
- **Economia:** `pnpm sim` (doc 19). Compare 20 jogadores por 45 dias e 90 por 20 dias, e apague os bancos criados.
- **PDF para aprovar:** `scripts/prototipos/pdf-empresas.mjs` é o modelo mais novo. As telas saem de `empresas.tsx`, com os componentes do próprio app. Olhe as páginas antes de enviar.
- **Documento em Word do doc 22:** `pandoc docs/22_ESTADO_ATUAL_DO_APLICATIVO.md -o docs/22_ESTADO_ATUAL_DO_APLICATIVO.docx --resource-path=docs`.
- **Só dá para testar em celular:** som, vibração, avisos, troca de versão e página de sem conexão.

## 8. Armadilhas já encontradas

| Armadilha                                                                                 | Como evitar                                                                |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Classe CSS é global; `.pick` e `.skill` já existiam e quebraram outra tela                 | Procure o nome em todos os `.css` antes de criar                           |
| `useEffect(() => el.scrollIntoView())` devolve uma promessa e derruba a tela               | Use chaves no corpo do efeito                                              |
| A partida da API recalculava a emissão pelo saldo atual e falhava                          | O que roda na partida confere a chave antes de lançar (`bootstrap.ts`)     |
| Mesma chave de idempotência com outro valor dá `IDEMPOTENCY_CONFLICT`                      | É proteção. Descubra por que o valor mudou; não troque a chave             |
| Apagar habilidades ou trocas no banco de teste repete a chave do ledger                    | Efeito do teste, não defeito do app                                        |
| Trocar preços com o jogo em uso                                                            | `market.prices_since` e cancelar ordens fora da faixa, como `applyPricePlan` |
| `pkill` por nome amplo derruba outros programas                                            | Encerre pelo número do processo                                            |
| `lucide-react` ou arte nova pesa no pacote inicial                                         | O Mundo e os jogos são carregados sob demanda; confira o build             |

## 9. Publicação

1. Verificações em zero, commit em português, push na branch.
2. `main` só com pedido do dono: `git push origin HEAD:main`, sem forçar. Confira o CI.
3. O dono implanta no Easypanel: `ilc-api` (aplica as migrations) → `ilc-worker` → `ilc`. Se mexeu no Infiltrados, também `ilc-salas`.
4. **APK novo** só se mudou algo em `apps/web/android` ou nos plugins nativos: ele abre o site publicado (doc 11, seção 9).
5. Falha de infraestrutura no CI merece uma única nova execução.

## 10. Segurança e branches

- **O repositório é público.** Nunca envie `.env`, `*.jks`, `keystore.properties`, `google-services.json`, chaves de serviço nem senhas. O arquivo do Firebase do APK vem do segredo `GOOGLE_SERVICES_JSON`.
- **As perguntas dos exames com respostas ficam fora do repositório** até o dono decidir como guardá-las. Ele recebeu `Exames_por_cargo_para_validar.docx` e `exames.json`. Se faltarem na conversa nova, peça a ele.
- Ao pedir print ou log do Easypanel, lembre de cobrir a linha do `DATABASE_URL`.
- **Branches:** hoje o `CLAUDE.md` manda usar só `claude/eager-lamport-7gj48x`. Num projeto, cada conversa trabalha na própria branch. Enquanto o dono não aprovar a mudança da regra, confirme com ele em qual branch trabalhar.
- Duas conversas ao mesmo tempo não devem criar migration com o mesmo número nem editar o doc 09 no mesmo ponto. Atualize a partir da `main` antes de numerar.

## 11. Ao terminar qualquer entrega

- [ ] Verificações em zero e telas vistas no navegador
- [ ] Entrada datada no doc 09, antes de "Próximos passos"
- [ ] Doc da área, roadmap (doc 03) e retrato do app (doc 22, `.md` e `.docx`)
- [ ] `CLAUDE.md` e README, se mudou regra, estrutura ou documento
- [ ] Commit e push na branch
- [ ] Mensagem curta ao dono: o que mudou, o que falta e a próxima pergunta
