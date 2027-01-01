# 50. Revisão da experiência do jogador

Pedido do dono em 27/12/2026: revisar o jogo inteiro para ficar mais intuitivo e divertido. Percorremos as telas como um cidadão novo, em 384 e 320 px, do cadastro à primeira carreira. **Nenhum preço, prêmio ou regra de economia mudou.** Sem migration e sem APK novo.

![Mundo: escolher o terreno, balões e lista de lugares](assets/ux/mundo.jpg)
![Início, plano do dia e prova de admissão](assets/ux/passos-e-provas.jpg)

## 1. O que atrapalhava e o que mudou

| O jogador sentia | Agora |
| --- | --- |
| Fazia a tarefa e nada dizia se contou | Um aviso no alto diz o que contou, quanto falta e o que vem depois. Tocar leva até lá |
| "Comece a sua casa" abria o mapa, e só | O passo abre direto o terreno. Avisos de empresa abrem a empresa, na aba certa |
| No Mundo, era preciso adivinhar em quais prédios tocar | Balões mostram onde há jogo com prêmio hoje, a empresa parada e o terreno sem obra. A lista de lugares fica no menu da cidade ([doc 62](62_MECANICAS_A_VISTA.md)) |
| Depois do cadastro, caía num Feed vazio | O botão principal leva a escolher o terreno, e o popup já oferece construir |
| O Início mostrava o próximo passo numa linha fina | Quem está nos primeiros passos vê a próxima ação grande, com explicação e o andamento |
| Não sabia por que Trabalhar e Servir não andavam | A área aparece com cadeado e diz o que a abre |
| A prova de carreira tinha prazo e nota mínima que ninguém contava | Antes: perguntas, tempo, nota e espera. Durante: relógio. Depois: se passou, com o botão Entrar na carreira |
| Jogo fechado mudava de tela sem explicar | Uma janela diz de qual carreira é |
| Telas vazias eram um beco | Dizem o que vai aparecer ali e, quando dá, têm um botão |
| Textos internos, como "Libera item (reservado) 1" | Frases comuns, em `research-text.ts` |

## 2. Defeitos corrigidos

- **Aba Cidadão mostrava números parados.** Conduta era sempre 100, Mérito sempre 0, e Fiscal e XP nunca apareciam. O `/me` devolvia valores fixos desde a Fase 1; agora lê os de verdade.
- **Servidor ocupado tirava a pessoa da conta.** Uma resposta 429 ao renovar a sessão abria a tela de entrada. Agora só 401 e 403 encerram (`sessionEnded`).
- **Esquadrão, Medalhas e perfil público** não acendiam nenhuma aba do menu.
- **Aviso de erro dentro de uma janela** ficava escurecido atrás dela.

## 3. Como funciona

- **Aviso "isto contou":** `plan-news.ts` compara dois retratos do plano e fala só do que passou de "falta" para "feito". `PlanNews.tsx` mostra. O plano é lido de novo 1,2 s depois de uma gravação que possa contar (`movesPlan`, em `net.ts`). **Gravação nova que cumpra uma área entra nessa lista.**
- **Atalhos do Mundo:** `/mundo#terreno`, `/mundo#produzir` e `/mundo#empresa/<id>/<aba>` (`world/target.ts`). Versão antiga do app ignora o final e abre o mapa.
- **Balões:** `world/MapTags.tsx`. A posição muda a cada quadro sem passar pelo React.
- **Prova:** `GET /careers` ganhou `exam`, com os valores da Configuração.

## 4. Decisões tomadas na entrega (o dono pode mudar)

- O cartão grande do Início some quando o prêmio dos primeiros passos é recebido; volta a linha de antes.
- O aviso não aparece para áreas feitas depois de o dia já estar completo.
- Posição, tamanho e orientação de um lugar só aparecem para o admin.
- Infiltrados entrou na folha Mais.

## 5. Para o dono decidir

- **Dinheiro do começo:** o cidadão recebe Đ500; a primeira casa custa Đ500 e abrir uma empresa custa Đ600. Quem segue os primeiros passos fica sem nada logo no início. É regra de economia, então não foi mexido.

## 6. Falta conferir

- Num celular de verdade: som, vibração e o peso dos balões no mapa.
- As telas do Conflito ficaram fora, porque os serviços militares estavam sendo refeitos no mesmo dia.
