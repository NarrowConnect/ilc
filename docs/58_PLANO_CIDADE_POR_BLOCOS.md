# 58 — Cidade com um bloco por cidadão: plano

**Situação:** versão 4 entregue em 01/01/2027, sem ilhas: **lotes no próprio mundo**, com três tamanhos de bloco à escolha. **Faltam onze respostas do dono** (seção 2). Nada foi programado no jogo. O PDF, com 49 páginas, é [`prototipo/Cidade_com_um_bloco_por_cidadao.pdf`](prototipo/Cidade_com_um_bloco_por_cidadao.pdf). O novo conceito de jogo aplicado às cidades é o [doc 65](65_NOVO_CONCEITO_CIDADES.md).

![Cidade](assets/blocos/capa.jpg)

## 1. O que o dono decidiu (29/12/2026)

| Assunto | Decisão |
| --- | --- |
| Centro público | **4 × 2 quadras** (o pedido inicial era 2 × 2), com prédios principais, jogos, pesquisas e lugar para construções futuras. Porto e aeroporto ficam fora |
| Bloco do cidadão | **Mudou em 01/01/2027:** a pessoa escolhe 1 × 2, 3 × 3 ou 10 × 15, conforme o quanto quer cuidar (antes, 9 × 9 para todos) |
| Expansão | **Mudou em 01/01/2027:** para aumentar, vende o bloco atual e compra outro. O mapa ganha quadras quando entra gente |
| Índices | A região é o bloco de cada um. O geral junta a média dos blocos e as obras do centro |
| O que já existe | Casa, empresa, estoque e produção vão juntos para o bloco do dono. Ninguém perde nada |
| Ausência | O bloco nunca se perde: após 30 dias fora, vai para a borda com tudo guardado |
| Visitas | Olhar, curtir e ajudar até 5 blocos por dia, sem poder estragar |
| Bloco mal cuidado | Fica feio e rende menos |
| Coleta | Materiais, enfeites e até **Đ50 por dia, fora do teto de Đ300**. Sem dinheiro real |
| Obras do centro | A votação continua |
| Tamanho | Planejar para 500 jogadores |
| Separação | **Mudou em 01/01/2027:** lotes no próprio mundo, entre ruas. As ilhas e pontes da versão 3 saíram |
| Vida | Carros e moradores andam no bloco de todos, não só no centro |

### Comentários e respostas no PDF (29/12/2026)

| Assunto | Decisão |
| --- | --- |
| Costa | Parada ao sul. Porto e aeroporto **aumentam conforme a cidade cresce** |
| Começo | Kit com a casa simples e 10 tijolos |
| Preço do bloco maior | Đ4.000 no total, em **até um mês** |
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
| Medida dos blocos | Em lotes: 2, 9 e 150 |
| Preços | Pequeno grátis, médio Đ300, grande Đ4.000 em dez partes de Đ400 (3 × 5 lotes cada) |
| Venda | Só para o Estado, pelo que foi pago |
| Na troca | Casa, empresa, estoque, produção e enfeites vão juntos. O que não couber vai para o depósito; empresa nunca vai, então ela sempre precisa caber |
| Limite de trocas | Uma a cada 7 dias |
| Quem já joga | Médio de graça, ou Đ300 de desconto no grande |
| Temporadas (em aguardo) | Quatro por ano, de 6 semanas, com 30 enfeites cada, grátis |
| Tamanho do porto e do aeroporto | Quatro tamanhos, com 1, 2, 4 e 6 faixas. Vem sozinho e é só visual; o que rende continua nos níveis I a III |
| Pedido para seguir | O dono aceita, ou liga o aceite automático. Quem já segue no Feed entra direto |
| Carregamento | Aproximar no celular forte, tocar no simples, e o jogo escolhe (seção 2.1) |
| Preço dos estilos | 1 tinta por prédio, ou 4 no bloco inteiro |

Também são escolhas nossas, ditas no PDF: quem já joga escolhe o lugar primeiro, pela ordem do cadastro; o bloco não paga IPI; a olaria rende 6 tijolos a cada 8 horas (eram 4), para o grande abrir em um mês; casa até Đ30 e lojinha Đ20 por dia, para chegar aos Đ50.

![Planta](assets/blocos/planta.jpg)

### 2.1 Tamanhos, quadras e carregamento (versão 4)

![Os três tamanhos](assets/blocos/tamanhos.jpg)

| Bloco | Lotes | Cuidado por dia | Cabem numa quadra |
| --- | --- | --- | --- |
| Pequeno, 1 × 2 | 2 | 1 tarefa, 1 minuto | 60 |
| Médio, 3 × 3 | 9 | 3 tarefas, 5 minutos | 12 |
| Grande, 10 × 15 | 150 | 6 tarefas, 15 minutos | 1 |

- **O tamanho dá espaço, não poder:** o limite de Đ50 por dia, o efeito na empresa e os 15 pontos de cuidado são iguais nos três.
- **Quadra:** 15 × 10 lotes entre ruas. Com metade das pessoas no pequeno, 35% no médio e 15% no grande, 500 pessoas ocupam 95 quadras (7 faixas).
- **Fases do bloco:** Começo, Crescendo, Completo e Exemplar. Não usam nomes de fase de cidade, que são do doc 65.
- **Costa:** lugar guardado para a base naval, ao lado do porto, e a base aérea, ao lado do aeroporto. O conteúdo é do plano do Conflito (doc 59).
- **Vida:** carros e moradores andam em todos os blocos completos. A quantidade cresce com a fase e cai com o cuidado baixo. `apps/web/src/world/life.ts` já faz isso no mapa de hoje.
- **Carregamento:** seguir diz quem a pessoa pode ver; a distância e o aparelho dizem quando aparece. Carrega por peso, do mais perto ao mais longe, até o limite. Em Configurações: Automático, Completo ou Leve.
- **O dono usa um S25 Ultra** e avisou que ele não serve de medida. A etapa 1 precisa rodar bem num Android simples (3 ou 4 GB).

| Medido nas cenas do plano | Triângulos |
| --- | --- |
| Pequeno, médio e grande completos | 2.836, 16.504 e cerca de 62 mil |
| Silhueta, e cada lote de rua | 120 e 120 |
| Centro inteiro | 45.948 |
| Cena forte (5 blocos e silhuetas) e leve | 161 a 170 mil, e 99 mil |

As cenas ainda passam do limite de 150 mil: as ruas precisam de uma versão simples de longe. Um bloco médio cheio dá cerca de 500 bytes comprimidos, e um grande, perto de 1 KB (exemplos).

## 3. Etapas

Uma por vez. A primeira muda o mapa de todos; as outras nascem desligadas. Cada envio à `main` pede autorização.

| Etapa | Entrega | Só avança quando |
| --- | --- | --- |
| 1. Cidade nova | Centro 4 × 2, costa, um bloco para cada um e a mudança | Tudo confere e o mapa roda num celular simples |
| 2. Meu bloco | Três tamanhos, troca, construções e coleta | A simulação de 90 dias fecha, e vender e comprar não cria nem perde Đ |
| 3. Dois índices | Cuidado, Saúde e a média da cidade | O efeito fica dentro do simulado |
| 4. Visitas | Curtir, ajudar e escolher quem entra | Ninguém ganha além do limite |
| 5. Personalização | Estilos, cores, coleções e foto para o Feed | O bloco decorado abre tão rápido quanto antes |
| 6. Metas e temporadas | Dia, semana, trilha e enfeites | Mais gente volta na semana seguinte |
| 7. Cidade grande | Bloco da semana, monumentos e ajustes | Teste com 500 blocos cheios |

## 4. Notas para quem for programar

- **Capacidade:** com `n` faixas em volta do centro cabem `(3 + 2n)(2 + n) − 6` quadras. Faixa nova só abre com 80% de ocupação.
- **Centro:** os prédios públicos de hoje ocupam 242 dos 880 lotes do desenho.
- **Desenho:** o limite é 150 mil triângulos, e o que pesa é desenhar, não baixar. O centro completo gasta quase um terço: com ele na tela, os blocos ao redor ficam em silhueta.
- **Escolha do modo:** `QualityMeter` (`apps/web/src/world/quality.ts`) já mede os quadros, a bateria e a escolha da pessoa. O mapa leve entra como mais um degrau dela.
- **Cópia no servidor:** cada bloco tem uma versão. A API guarda o pacote pronto, refaz só quando o dono muda algo, e o celular pede só as versões que não tem. O pacote nunca sai para quem não segue: o servidor confere antes.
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

## 6. Vídeos que explicam o plano (01/01/2027)

O dono pediu dois vídeos animados: um das mudanças do bairro e outro do novo conceito ([doc 65](65_NOVO_CONCEITO_CIDADES.md)), com o bairro novo dentro dele. São verticais (1080 × 1920), com voz, legendas e música, e usam as mesmas peças 3D do PDF.

```bash
apt-get install rhvoice rhvoice-brazilian-portuguese ffmpeg   # voz livre, feita na máquina
node scripts/prototipos/video-blocos.mjs bairro /tmp/vid --amostra   # 4 quadros por cena, para conferir
node scripts/prototipos/video-blocos.mjs bairro /tmp/vid             # grava as cenas (cerca de 15 minutos)
node scripts/prototipos/video-blocos.mjs bairro /tmp/vid --monta     # junta voz, legendas e música
```

Troque `bairro` por `conceito` para o outro. As falas e legendas ficam em `textos-video.mjs`; a duração de cada cena segue a fala. Os vídeos prontos não entram no repositório, por causa do tamanho. A voz é a Leticia-F123 do RHVoice (CC BY-SA 4.0): se um vídeo for publicado, cite o crédito.
