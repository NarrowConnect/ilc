# 58 — Cidade com um bloco por cidadão: plano

**Situação:** versão 2 entregue em 29/12/2026, com os comentários e as respostas do dono. Dez escolhas respondidas; **faltam quatro** (seção 2). Nada foi programado no jogo. O PDF, com 39 páginas, é [`prototipo/Cidade_com_um_bloco_por_cidadao.pdf`](prototipo/Cidade_com_um_bloco_por_cidadao.pdf).

![Cidade](assets/blocos/capa.jpg)

## 1. O que o dono decidiu (29/12/2026)

| Assunto | Decisão |
| --- | --- |
| Centro público | **4 × 2 quadras** (o pedido inicial era 2 × 2), com prédios principais, jogos, pesquisas e lugar para construções futuras. Porto e aeroporto ficam fora |
| Bloco do cidadão | Uma quadra inteira, de 9 × 9 lotes, entre quatro ruas. O primeiro é grátis |
| Expansão | Os dois crescem: o dono abre o bloco aos poucos, e o mapa ganha blocos quando entra gente |
| Índices | A região é o bloco de cada um. O geral junta a média dos blocos e as obras do centro |
| O que já existe | Casa, empresa, estoque e produção vão juntos para o bloco do dono. Ninguém perde nada |
| Venda e ausência | Não se vende, só muda de lugar. Nunca se perde: após 30 dias fora, vai para a borda com tudo guardado |
| Visitas | Olhar, curtir e ajudar até 5 blocos por dia, sem poder estragar |
| Bloco mal cuidado | Fica feio e rende menos |
| Coleta | Materiais, enfeites e até **Đ50 por dia, fora do teto de Đ300**. Sem dinheiro real |
| Obras do centro | A votação continua |
| Tamanho | Planejar para 500 jogadores |

### Comentários e respostas no PDF (29/12/2026)

| Assunto | Decisão |
| --- | --- |
| Costa | Parada ao sul. Porto e aeroporto **aumentam conforme a cidade cresce** |
| Bloco por dentro | Nove parcelas de 3 × 3 lotes. Duas abertas e um kit com a casa simples e 10 tijolos |
| Preço das parcelas | Đ100, 200, 350, 500, 700, 950 e 1.200 (Đ4.000), mais 345 tijolos, com o bloco inteiro em **até um mês** |
| Materiais | Tijolo, muda e tinta, que não se vendem |
| Cuidado | Cai 8 pontos por dia, até 20, e para depois de 7 dias fora |
| Efeito na empresa | 5% a mais com nota 70; 5% a menos abaixo de 40. **Soma** com as pesquisas votadas e as evoluções de cada um |
| Saúde da cidade | 70% da conta de hoje (obras, pesquisas e Chamados) e 30% da média dos blocos |
| Estilos | Os seis valem para **todos os prédios**, e **cada prédio pode ter o seu** |
| Enfeites | Mais 30 para o bloco e 30 em cada temporada |
| Temporadas | Mudam os prédios dos blocos e a cidade inteira |
| Carregamento | Só carrega o bloco de quem a pessoa segue. Os outros são silhueta, com pedido para seguir |
| Ordem | Uma etapa por vez, para refinar, achar as falhas e testar |

## 2. O que falta o dono responder

Todos os valores são ilustrativos e, quando programados, entram em `settings`.

| Assunto | Proposta |
| --- | --- |
| Temporadas (em aguardo) | Quatro por ano, de 6 semanas, com 30 enfeites cada, grátis |
| Tamanho do porto e do aeroporto | Quatro tamanhos, com 1, 3, 5 e 8 faixas. Vem sozinho e é só visual; o que rende continua nos níveis I a III |
| Pedido para seguir | O dono aceita, ou liga o aceite automático. Quem já segue no Feed entra direto |
| Preço dos estilos | 1 tinta por prédio, ou 4 no bloco inteiro |

Também são escolhas nossas, ditas no PDF: quem já joga escolhe o lugar primeiro, pela ordem do cadastro; o bloco não paga IPI; a olaria rende 6 tijolos a cada 8 horas (eram 4), para o bloco abrir em um mês; casa até Đ30 e lojinha Đ20 por dia, para chegar aos Đ50.

![Planta](assets/blocos/planta.jpg)

## 3. Etapas

Uma por vez. A primeira muda o mapa de todos; as outras nascem desligadas. Cada envio à `main` pede autorização.

| Etapa | Entrega | Só avança quando |
| --- | --- | --- |
| 1. Cidade nova | Centro 4 × 2, costa, um bloco para cada um e a mudança | Tudo confere e o mapa roda num celular simples |
| 2. Meu bloco | Parcelas, construções e coleta | A simulação de 90 dias fecha |
| 3. Dois índices | Cuidado, Saúde e a média da cidade | O efeito fica dentro do simulado |
| 4. Visitas | Curtir, ajudar e escolher quem entra | Ninguém ganha além do limite |
| 5. Personalização | Estilos, cores, coleções e foto para o Feed | O bloco decorado abre tão rápido quanto antes |
| 6. Metas e temporadas | Dia, semana, trilha e enfeites | Mais gente volta na semana seguinte |
| 7. Cidade grande | Bloco da semana, monumentos e ajustes | Teste com 500 blocos cheios |

## 4. Notas para quem for programar

- **Capacidade:** com `n` faixas em volta do centro cabem `(4 + 2n)(2 + n) − 8` donos; 14 faixas dão 504. Faixa nova só abre com 80% de ocupação.
- **Centro:** os prédios públicos de hoje ocupam 242 dos 648 lotes do desenho.
- **Desenho:** nove blocos completos deram 127 mil triângulos nas cenas do plano, contra o limite de 150 mil. Por isso a etapa 1 já entra com a silhueta (cerca de 120 triângulos) para quem a pessoa não segue, e no máximo 8 blocos vizinhos completos.
- **Mudança:** segue o cuidado da troca do mapa ([doc 53](53_ETAPAS_DO_BAIRRO.md)): manutenção, cópia, conferência antes e depois, e volta se algo não bater.
- **Medição inicial:** 14 dias do jogo de hoje antes da etapa 1.
- **Economia:** falta simular 90 dias com 50 e com 500 pessoas, já com os salários das carreiras. No pior caso, os blocos pagam Đ25.000 por dia.
- **Produção:** o ciclo já soma as partes em `runPlan` (`packages/core/src/companies.ts`): dono ativo, equipe, pesquisa, carreira e cidade. O bloco entra como a sexta parte.
- **Seguir:** hoje seguir no Feed vale na hora (`feed_follows`). O pedido com aceite é novo e vale só para ver o bloco.

## 5. Como gerar o PDF de novo

```bash
pnpm install && pnpm --filter @nd/shared build
node scripts/prototipos/blocos.mjs /tmp/bl            # cenas e telas; aceita nomes de cenas no fim
node scripts/prototipos/pdf-blocos.mjs /tmp/bl plano.pdf
```

Os valores saem de `scripts/prototipos/textos-blocos.mjs`. O segundo comando falha se algum texto encostar no rodapé.
