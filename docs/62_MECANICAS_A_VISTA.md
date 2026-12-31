# 62. Mecânicas à vista

Pedido do dono em 31/12/2026: "ajudar nas obras" e "trabalhar" estão ocultos, e outras mecânicas podem ficar mais à mostra. Percorremos o jogo em 384 e 320 px como um cidadão com carreira, terreno e empresa. **Nenhum preço, prêmio ou regra mudou.** Sem migration e sem APK novo.

![Obra e trabalho à vista](assets/mecanicas/obra-e-trabalho.jpg)

## 1. O que estava escondido

| Mecânica | Como se chegava antes |
| --- | --- |
| Ajudar na obra | Balão no mapa, que costuma nascer fora da vista ou atrás do título; ou Mundo, Lugares, Nosso bairro, aba Obra |
| Trabalhar na obra | No fim da tela da obra, depois da entrega de material. O Início só citava a obra na lista de pendências, e só a quem já tinha resgatado uma missão |
| Trabalhar (missões) | Cidadão, Carreiras, rolar até o botão pequeno Missões. O plano do dia abria Carreiras, não as missões |

## 2. O que mudou

- **Mundo:** faixa no pé do mapa com a obra e o botão **Ajudar**, ou **Trabalhar** quando o dia está pronto. Some depois que a pessoa usa o dia, e enquanto ela escolhe o lote.
- **Início:** com a missão resgatada, trabalhar na obra passa a poder ser o próximo passo. Não entrou cartão novo.
- **Tela da obra:** Trabalhar vem antes de Entregar material. Sem missão cumprida, um atalho leva às missões; sem carreira, leva a Carreiras.
- **Missões:** a obra aparece no alto, com o botão assim que o dia estiver pronto.
- **Cidadão:** linha **Trabalhar hoje**, para quem tem carreira. O contador de missões prontas foi para ela.
- **Plano do dia:** Trabalhar abre direto as missões.

## 3. Como funciona

- `GET /today` devolve `site`: nome da obra, dias dados, dias pedidos e o dia da pessoa (`usado`, `pronto`, `sem_missao`). Nulo sem obra aberta ou com tudo entregue.
- As três peças de tela ficam em `ui/WorkDay.tsx`: `SiteStrip` (Mundo), `SiteCard` (Missões) e `WorkDay` (obra).
- `/carreiras#missoes` abre as missões da primeira carreira ativa; `/carreiras#missoes/<carreira>`, as da carreira pedida.

## 4. O que mais está escondido (proposta, NÃO programada)

| Mecânica | Hoje | Proposta |
| --- | --- | --- |
| Chamados da cidade | Balão no mapa ou prédio de serviço; fora do Mais | Atalho na faixa do Mundo e no Mais |
| Recursos do dia | Prédio do Mercado ou o fim da aba Mercado da empresa | Atalho na faixa do Mundo e no Mais |
| Porto e aeroporto | Só tocando no prédio | Atalho na faixa do Mundo e no Mais, quando abertos |
| Enfeitar o terreno | Dentro da tela do terreno | Botão no popup do terreno |
| Esquadrão | Cidadão e Plano do dia; fora do Mais | Mais, em Participar |
| Votação | Quinta aba do Governo, fora da vista em 384 px | Mais, em Participar. A aba em si é do plano do Governo |

São três mudanças: uma fila de cinco atalhos na faixa do Mundo, no mesmo desenho do Conflito; o Mais em três grupos (Construir a cidade, Crescer, Participar); e Enfeitar no popup do terreno. O Início fica como está, para não encher de botões. Mini jogos, Conflito e Governo ficaram fora: têm planos próprios.

![Proposta para as outras mecânicas](assets/mecanicas/proposta-outras-mecanicas.jpg)
