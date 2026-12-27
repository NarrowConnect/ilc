# 51 — Manutenção do jogo

Fecha o jogo para os jogadores enquanto o dono publica uma versão. Pedido dele em 27/12/2026, para fazer antes do plano do bairro.

![Telas](assets/manutencao/telas.jpg)

## 1. Como usar num deploy

1. **Mais → Manutenção do jogo** (ou Cidadão → Administração). Escreva um recado, se quiser, e toque em **Fechar para manutenção**.
2. No Easypanel, faça o deploy de `ilc-api`, `ilc-worker` e `ilc`, nessa ordem.
3. Entre no jogo e confira. A administração continua entrando.
4. Toque em **Reabrir o jogo**. As telas abertas voltam sozinhas em cerca de 10 segundos.

Uma etiqueta amarela lembra o admin, em qualquer tela, de que o jogo está fechado. **Ele não reabre sozinho.**

**Só vale a partir do deploy seguinte ao que publica esta função.** No primeiro, use a manutenção do próprio Easypanel (seção 4).

## 2. O que cada um vê

| Situação | Tela |
| --- | --- |
| Manutenção ligada, jogador | "Em manutenção", com o recado. Ao reabrir, o app recarrega e já busca a versão nova |
| Manutenção ligada, sem conta aberta | A mesma tela, com "Sou da administração", que leva ao login |
| Manutenção ligada, admin | O jogo normal, com a etiqueta amarela |
| API fora do ar, com ou sem manutenção ligada | "Voltamos já", por cima da tela em uso. Ao voltar, o que a pessoa escrevia continua lá |
| Partida do Infiltrados em andamento | Termina antes de a tela aparecer. Entrar em outra não é possível |
| Site (`ilc`) fora do ar | Quem já abriu o jogo antes tem o app guardado e vê "Voltamos já". Quem nunca abriu vê a página de erro do Easypanel |

Partida de mini jogo aberta quando o jogo fecha pode se perder, se o prazo dela acabar antes da volta.

## 3. O que acontece com as tarefas de hora marcada

O `ilc-worker` **não para**. Produções, obras, prazos dos anúncios, guerra, votações e renda diária seguem no horário, e nada depende de alguém estar conectado. Anúncio vencido devolve o produto ou o dinheiro, como sempre. Enquanto o próprio worker reinicia, o que venceu é concluído assim que ele volta.

Duas coisas para lembrar:

- **Avisos no celular esperam.** Na volta sai o que ainda está na validade (doc 36).
- **Evite publicar em cima da meia-noite.** A renda diária é disparada uma vez, à 00:00, e o agendador só a considera por 60 segundos. Se o worker estiver parado nesse minuto, a renda daquele dia não sai sozinha.

Manutenção longa tem um custo: a guerra e os prazos andam sem os jogadores. Prefira fechar por pouco tempo.

## 4. A manutenção do Easypanel

O Easypanel tem um **Maintenance mode** por serviço, com título e subtítulo ([documentação](https://easypanel.io/docs/services/app)). Ligado no `ilc`, troca o site inteiro por uma página de aviso, inclusive para o admin. Serve para o primeiro deploy e para quando a API nova não subir. O app reconhece essa página e mostra "Voltamos já". A tela dele não foi testada aqui.

## 5. Como funciona

| Parte | Onde |
| --- | --- |
| Estado: `system_status`, chave `game.maintenance`; cada mudança vai para a auditoria | `packages/core/src/maintenance.ts` |
| Bloqueio: 503 `MAINTENANCE` em `/api/v1`, menos `/auth/*`, `/config` e `/maintenance`; quem é admin passa | `apps/api/src/plugins/maintenance.ts` |
| Rotas: `GET /maintenance` (pública) e `PUT /admin/maintenance` | o mesmo arquivo |
| Detecção: resposta que não é JSON veio do nginx ou do Easypanel, não da API; confirma antes de fechar a tela | `apps/web/src/maintenance.ts` |
| Telas | `apps/web/src/screens/Maintenance.tsx` e `MaintenanceAdmin.tsx` |

- Não fica em `settings`, porque é estado de operação: não pode ir junto na exportação das configurações.
- **Emergência**, sem conseguir entrar no app: apague a linha no banco com `delete from system_status where key = 'game.maintenance';`. Vale em 2 segundos.

## 6. Novidades na volta

![Janela de novidades](assets/manutencao/novidades.jpg)

Pedido do dono em 27/12/2026: na volta da manutenção, a pessoa vê um resumo do que mudou.

- **Quando aparece:** uma vez por novidade e por aparelho, na primeira tela calma (Início, Plano, Cidadão, Carreiras, Carteira ou Governo). Vale também se a versão subir sem manutenção. Depois fica em **Mais → Novidades**.
- **O que mostra:** foto, nome, uma frase e atalho para o lugar. A comemoração de conquista espera a janela fechar.
- **Nada fechado é anunciado:** o item com `needs` só aparece quando o mapa foi trocado, o bairro abriu ou o comércio do porto abriu. Se o dono abrir dias depois, vira novidade nesse dia. O servidor diz o que está aberto em `GET /today`, campo `open` (`openAreas`, em `core/port.ts`).
- **Conta nova** (menos de uma hora) não recebe a lista: para ela nada é novidade.
- **A cada entrega que o jogador percebe:** acrescente um item no alto de `NEWS`, em `apps/web/src/changelog.ts`, com `id` novo, título de até 32 letras e frase de até 90. Quando a lista ficar longa, retire os itens antigos.
