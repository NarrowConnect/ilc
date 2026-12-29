# 58 — Cidade com um bloco por cidadão: plano

**Situação:** versão 3 entregue em 29/12/2026, com ilhas, pontes estaiadas e o carregamento do mapa. O dono quer comentar o PDF antes de liberar o código; **faltam cinco respostas** (seção 2). Nada foi programado no jogo. O PDF, com 45 páginas, é [`prototipo/Cidade_com_um_bloco_por_cidadao.pdf`](prototipo/Cidade_com_um_bloco_por_cidadao.pdf).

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
| Separação | Cada bloco numa ilha, com **pontes estaiadas** entre os jogadores, como as ilhas de Nova York (pedido depois da versão 2) |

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
| Carregamento | Aproximar no celular forte, tocar no simples, e o jogo escolhe (seção 2.1) |
| Preço dos estilos | 1 tinta por prédio, ou 4 no bloco inteiro |

Também são escolhas nossas, ditas no PDF: quem já joga escolhe o lugar primeiro, pela ordem do cadastro; o bloco não paga IPI; a olaria rende 6 tijolos a cada 8 horas (eram 4), para o bloco abrir em um mês; casa até Đ30 e lojinha Đ20 por dia, para chegar aos Đ50.

![Planta](assets/blocos/planta.jpg)

### 2.1 Ilhas, pontes e carregamento (proposta da versão 3)

![Pontes](assets/blocos/ponte.jpg)

- **Ilha:** 12 lotes de terra (o bloco de 9 × 9, a rua e a beira) e 5 de água até a vizinha, ou 17 de uma ilha à outra. O centro ocupa 3 × 2 posições, e a costa é uma ilha comprida ao sul.
- **Ponte:** só entre ilhas com dono. Alguém chega, a ponte entra em obra e abre no dia seguinte. É da cidade: ninguém paga, fecha ou derruba.
- **Vida nas ilhas (pergunta do dono, 29/12/2026):** carros e moradores andam em todas as ilhas completas e nas pontes, não só no centro. A quantidade cresce com a fase do bloco e cai com o cuidado baixo. No mapa leve, só a própria ilha se move, com menos gente. O mapa de hoje já tem isso em `apps/web/src/world/life.ts` (até 34 carros e 84 pessoas); falta ensinar as pontes e repartir esse limite entre as ilhas na tela.
- **Atalhos:** o mapa fica cerca de 70% mais comprido, então entram Minha ilha e Centro.
- **Carregamento:** seguir diz quem a pessoa pode ver; a distância e o aparelho dizem quando aparece. Forte: a própria ilha e até 4 vizinhas, ao chegar perto. Simples: a própria e mais 1, ao tocar. Em Configurações: Automático, Completo ou Leve.
- **O dono usa um S25 Ultra** e avisou que ele não serve de medida. A etapa 1 precisa rodar bem num Android simples (3 ou 4 GB), e um painel conta quantos aparelhos ficam em cada modo, sem dizer de quem são.

| Medido nas cenas do plano | Valor |
| --- | --- |
| Ilha completa, com a rua | 21.256 triângulos |
| Silhueta | 120 |
| Ponte de perto, de longe e do centro | 888, 132 e 1.176 |
| Centro inteiro | 71.256 |
| Mapa forte (5 ilhas) e leve (1 ilha) | 116.604 e 26.912 |
| Dados de uma ilha cheia, comprimidos (exemplo) | cerca de 500 bytes |
| Lista resumida de 555 ilhas, comprimida (exemplo) | cerca de 6 KB |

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

- **Capacidade:** com `n` faixas em volta do centro cabem `(3 + 2n)(2 + n) − 6` donos; 15 faixas dão 555. Faixa nova só abre com 80% de ocupação.
- **Centro:** os prédios públicos de hoje ocupam 242 dos 648 lotes do desenho.
- **Desenho:** o limite é 150 mil triângulos, e o que pesa é desenhar, não baixar. O centro completo já gasta metade: com ele na tela, as ilhas ao redor ficam em silhueta. Só entram na conta as pontes que aparecem na tela, repetidas por instância.
- **Escolha do modo:** `QualityMeter` (`apps/web/src/world/quality.ts`) já mede os quadros, a bateria e a escolha da pessoa. O mapa leve entra como mais um degrau dela.
- **Cópia no servidor:** cada ilha tem uma versão. A API guarda o pacote pronto, refaz só quando o dono muda algo, e o celular pede só as versões que não tem. O pacote nunca sai para quem não segue: o servidor confere antes.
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
