# 62. Mecânicas à vista

Pedido do dono em 31/12/2026: "ajudar nas obras" e "trabalhar" estão ocultos, e outras mecânicas podem ficar mais à mostra. Percorremos o jogo em 384 e 320 px como um cidadão com carreira, terreno e empresa. **Nenhum preço, prêmio ou regra mudou.** Sem migration e sem APK novo.

## 1. O que estava escondido

| Mecânica | Como se chegava antes |
| --- | --- |
| Ajudar na obra | Balão no mapa, que costuma nascer fora da vista ou atrás do título; ou Mundo, Lugares, Nosso bairro, aba Obra |
| Trabalhar na obra | No fim da tela da obra, depois da entrega de material. O Início só citava a obra na lista de pendências, e só a quem já tinha resgatado uma missão |
| Chamados, Recursos, Porto, Votação e Esquadrão | Só tocando no prédio certo, na quinta aba do Governo ou em Cidadão; nenhum estava no Mais |
| Enfeitar o terreno | Dentro da tela do terreno, sem botão no popup |
| Trabalhar (missões) | Cidadão, Carreiras, rolar até o botão pequeno Missões. O plano do dia abria Carreiras, não as missões |

## 2. O que mudou

- **Mundo:** um botão só, com o símbolo do governo, no lugar do botão de lugares. Ele abre o menu da cidade: a obra, com **Ajudar** ou **Trabalhar**, e os atalhos Bairro, Chamados, Lugares, Recursos e, quando abertos, Porto e Aeroporto. O número no botão conta a obra que espera pelo dia da pessoa, chamados, navios e aviões.
- **Mais:** três grupos, Construir a cidade, Crescer e Participar. Entraram Nosso bairro, Chamados, Recursos, Porto, Votação e Esquadrão. O que a administração não abriu não aparece.
- **Terreno:** botão **Enfeitar** no popup.
- **Início:** com a missão resgatada, trabalhar na obra passa a poder ser o próximo passo. Não entrou cartão novo.
- **Tela da obra:** Trabalhar vem antes de Entregar material. Sem missão cumprida, um atalho leva às missões; sem carreira, leva a Carreiras.
- **Missões:** a obra aparece no alto, com o botão assim que o dia estiver pronto.
- **Cidadão:** linha **Trabalhar hoje**, para quem tem carreira. O contador de missões prontas foi para ela.
- **Plano do dia:** Trabalhar abre direto as missões.

## 3. Como funciona

- `GET /today` devolve `site`: nome da obra, dias dados, dias pedidos e o dia da pessoa (`usado`, `pronto`, `sem_missao`). Nulo sem obra aberta ou com tudo entregue.
- O menu do mapa é `screens/CityMenu.tsx`. `SiteCard` (Missões) e `WorkDay` (obra) ficam em `ui/WorkDay.tsx`.
- Os grupos do Mais são `DOORS`, em `shell.tsx`; `needs` esconde o que está fechado (`open`, em `GET /today`).
- `/carreiras#missoes` abre as missões da primeira carreira ativa; `/carreiras#missoes/<carreira>`, as da carreira pedida.

## 4. Decisões do dono (31/12/2026)

- Aprovou os três grupos do Mais e o botão Enfeitar.
- Não gostou da faixa nem da fila de atalhos por cima do mapa: pediu um símbolo de governo que abre o menu. A obra fica só dentro dele.
- Mini jogos, Conflito e Governo ficaram fora: têm planos próprios.

![Menu da cidade, Mais e terreno](assets/mecanicas/menu-da-cidade.jpg)
