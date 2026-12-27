# 52 — Plano: o bairro que cresce com os jogadores

> **Aprovado pelo dono em 27/12/2026.** O detalhe de cada etapa e a situação estão no [doc 53](53_ETAPAS_DO_BAIRRO.md).

![O bairro como Metrópole](assets/evolucao/capa.jpg)

- **Para o dono:** [`Bairro_que_cresce.pdf`](prototipo/Bairro_que_cresce.pdf), 38 páginas (terceira versão, com avisos novos, movimento no mapa e o desenho das 37 pesquisas).
- **Textos e valores:** `scripts/prototipos/textos-evolucao.mjs`, fonte única do PDF.

## 1. Decisões do dono (cartões de 27/12/2026)

| Pergunta | Resposta |
| --- | --- |
| Quem escolhe a obra | Votação dos jogadores, a partir da lista que ele libera |
| Com o que se ajuda | Materiais das empresas e trabalho do dia; o governo paga o custo em Đ |
| Atributo baixo | Também reduz a produção das empresas |
| Do trigo à padaria | O dono amplia a própria empresa |
| Dinheiro das exportações | Fundo próprio com limite por dia, aberto pela Reserva e reposto pelas compras de fora |
| Quando programar | Tudo assim que ele aprovar, sem esperar os 7 dias da Alpha |

**Segundo pedido (27/12/2026):** incluir educação, xerife que sobe para a polícia com prédio próprio, bombeiros com prédio próprio, esgoto e saneamento, quartel, mapa maior ("12×12 para 15×15", com o padrão dos itens necessários) e troca do bairro sem descartar terreno, empresa ou produção.

**Terceiro pedido (27/12/2026):** incluir os avisos novos, o que anda no mapa e as pesquisas de hoje demonstradas no mapa.

## 2. Como está hoje

- Fazenda, moinho e padaria existem, mas `cne.max_per_citizen` é 1 e cada empresa tem uma só atividade.
- As 37 tecnologias (`SEED_TECHS`) só mudam números. `ferrovias_modernas` e `portos_modernos` já existem.
- O projeto nacional (doc 32) já soma um dia de trabalho por missão, sem efeito no Mundo.
- `WORLD_SIZE` é 40, fixo no código e usado no cliente e no servidor. Não há nenhum 12×12 no jogo.
- `loadStarterWorld` recusa a troca com `WORLD_HAS_OWNERS` quando há terreno com dono. `plots.world_object_id` aponta para o lote (único, `ON DELETE RESTRICT`); a empresa aponta para o terreno, e o ciclo de produção, para a empresa. Mover o lote já leva tudo junto.
- São seis carreiras de cinco patentes (`careers.ts`). O quartel só existe como tela do Conflito.

## 3. Atributos

São seis: Água e esgoto, Saúde, Comida, Educação, Segurança e Felicidade.

- **Conta:** `min(100, habitantes atendidos ÷ população × 100)`. Todos começam em 50 mil atendidos. Água e esgoto é a média das duas contas. Saúde soma os pontos de `health_index_pts`, sem criar um segundo índice de saúde.
- **Felicidade:** metade a média dos outros cinco, metade o lazer (mesma conta de atendidos).
- **Pontos do dia:** cada 10 quizzes terminados no bairro somam 1 ponto de Educação; cada ocorrência resolvida soma 1 ponto de Segurança. Até 10 por dia em cada um, e valem até o fim do dia de jogo.
- **Efeito na produção:** +2 pontos por atributo em 70 ou mais; −3 por atributo abaixo de 40. Limites: +12 e −18, parecidos com os da primeira versão, que tinha quatro atributos com +3 e −5. Entra na soma de bônus de `startRun`, gravado no ciclo ao iniciar. Ciclo em andamento nunca muda.
- **Ritmo:** a população cresce 2% a cada 4 dias. Sem obra, 50 chega a 39,4 no dia 48.
- Retrato por dia de jogo, só inserção, para a tela explicar a mudança. Aviso antes de cair de faixa.

## 4. Votação e obras

- Votação de 2 dias com até três opções, reaproveitando o voto secreto do SNPP (doc 23). Uma obra por vez.
- **Material:** `stock_entries` negativas da empresa; o ministério da Infraestrutura paga pelo preço de compra do Mercado Nacional, com IC. A verba é reservada ao abrir a obra; sem verba, a obra não abre.
- **Trabalho:** a missão da carreira vale um dia, com a trava de um por cidadão e dia do doc 32. Definir com o dono se o mesmo dia pode contar também no projeto nacional; a proposta é escolher um dos dois.
- **Conclusão:** material, trabalho e tempo mínimo. Entregas em `FOR UPDATE`, com chave idempotente, e nunca além do que falta.
- **Prêmio:** XP da carreira, dentro do teto diário, e nome na placa, respeitando a privacidade do perfil. Sem Đ.
- Trabalho pedido: 10 dias por dia de tempo mínimo, para 20 ativos. Material e trabalho escalam pelos ativos dos últimos 7 dias, fixados ao abrir.
- As 20 obras somam cerca de Đ63.197 em material e 105 dias, uma após a outra.
- **Fases:** Vila; Bairro com 7 obras; Cidade com 16; Metrópole com 20. A fase nunca volta.

## 5. Empresa que cresce

- A empresa passa a ter **etapas**, cada uma com ciclo próprio. Hoje há índice único de um ciclo aberto por empresa: passa a ser por empresa e etapa.
- Moinho Đ2.500 e 24 h; padaria Đ4.500 e 48 h. A mesma tabela vale para as outras cadeias e para ampliar para trás.
- Por 100 kg de trigo, já sem o IC: Đ45,60 em trigo, Đ109,82 em farinha, Đ209,95 em pão. Sem parar, no nível I e antes do ILE, o moinho se paga em cerca de 13 dias e a padaria em 15.
- **A verificar no simulador:** saturação da demanda de pão (8.000 por dia) e o efeito em quem só tem uma etapa.
- **Pão especial, móveis e máquinas:** produtos novos exigem valor em todos os mapas de `settings` e uma migration que complete os valores já gravados (doc 14, seção 10). Preços só depois do simulador.

## 6. Porto, trem e aeroporto

- **Fundo de comércio exterior:** conta institucional, aberta uma vez com Đ100 mil da Reserva. Limite de Đ2 mil por dia, porto e aeroporto somados. Sem importação, dura 50 dias.
- **Navio:** produto, quantidade, prazo de 1 a 3 dias, 25% acima do que o Mercado Nacional paga. No máximo um quarto da carga por empresa. A carga inteira é reservada no fundo e no limite do dia ao abrir. Pagamento no embarque, com IC. Vencido, a reserva volta ao fundo.
- **Avião:** 40% acima, prazo de 3 a 6 horas, um pedido por empresa e um voo por jogador por dia.
- As exportações **não entram** na referência de preço nem na cesta de inflação.
- **Importações:** enfeites de fora, pagos ao fundo. São a única reposição, então entram junto com o porto.
- **Trem:** três viagens por dia, até 200 unidades cada, com estoque mínimo. O job usa o mesmo caminho do embarque manual.
- Ferrovias modernas libera a estação; Portos modernos, o porto; a pesquisa nova Aviação civil, o aeroporto.
- **Níveis II e III (pedido do dono, 27/12/2026):** cada nível pede a pesquisa e uma obra coletiva, com o mesmo material da primeira (cerca de Đ33 mil nas quatro, além das 20 obras). Porto: Terminal de contêineres (dois navios ao mesmo tempo) e Porto automático (três). Aeroporto: Carga aérea (dois voos por jogador por dia) e Aeroporto internacional (prazo de 6 a 12 horas). O limite do fundo por dia não muda com o nível. São cinco pesquisas novas em `SEED_TECHS`, com custo a definir no simulador.

## 7. Mapa novo e troca segura

![O mapa novo visto de cima](assets/evolucao/planta.jpg)

- **Tamanho:** 50×50 lotes. O pedido foi "12×12 para 15×15"; como o mapa real é 40×40, vale a mesma proporção (+25% por lado). São 25 quadras de 9×9 lotes entre as ruas, no lugar de 16. Cresce só para leste e sul: nenhuma coordenada existente muda. São 56% mais lotes no mapa, a medir em celular simples. O tamanho passa a ser um valor lido pelo cliente e pelo servidor.
- **Quadra padrão:** rua nos quatro lados, 4 postes, 4 hidrantes, 8 tampas de esgoto (aparecem com a rede), área verde e até 25 lotes nas quadras de moradia e de empresas.
- **Lugares reservados:** cada serviço tem a quadra marcada desde o começo (lista em `quadras`, no arquivo de textos). O bairro inicial passa de 31 para 106 lotes.

**Regras da troca** (uma transação só, com a trava 727002):

1. Todo lote com terreno mantém o mesmo objeto e o mesmo id; no máximo mudam `x`, `y` e `rot`. O que o admin montou também fica (doc 53, etapa 1). Instalação de pesquisa ligada a prédio também se preserva.
2. O lote fica onde está. Se um prédio do mapa novo precisa do lugar, vai para o primeiro lote livre da quadra 17, a Recepção.
3. Antes e depois, contar terrenos, casas, empresas, ciclos abertos, obras, estoque e ordens. Diferença em qualquer um desfaz a transação.
4. Guardar a cópia do mapa anterior e registrar na auditoria o de e o para de cada lote.
5. Relógios de produção e de obra não são tocados, nem IPI, nível, funcionários ou anúncios.
6. O admin vê a conferência antes de confirmar. Sem espaço na Recepção, a troca não começa.

**Mudança do jogador:** uma grátis por terreno e por empresa, sem prazo, para um lote livre (`FOR UPDATE` no destino, com a mesma trava). O endereço muda e o CNP continua.

## 8. Polícia, bombeiros, ocorrências, educação e quartel

- **Duas carreiras novas** em `CAREERS`, com as regras das seis de hoje. Polícia: Xerife, Policial, Investigador, Inspetor, Delegado. Bombeiros: Brigadista, Bombeiro, Socorrista, Chefe de equipe, Comandante. Cada uma precisa de banco de perguntas (admissão, quiz e promoção), Biblioteca, árvore de habilidades e dois jogos.
- **Prédios:** o posto do xerife (fase Bairro) é trocado pela Delegacia (fase Cidade). Os bombeiros têm prédio próprio na mesma quadra.
- **Ocorrências:** desafio curto no motor de atividades, com prazo. Quem é da carreira ganha XP dentro do teto; não pagam Đ. Vencida, some. Nunca alteram casa, empresa, produção nem saldo. Polícia não tem nenhum poder sobre outro jogador: punição continua só na Justiça (doc 24).
- **Educação:** creche e escola técnica são obras; Escola, Academia e universidade continuam como estão.
- **Quartel:** prédio com `WorldKind.opens` para a tela Quartel do Conflito. Só apresentação: nenhuma regra do doc 33 muda.

## 9. Aviões e pesquisas

- **Construção espontânea:** as casas novas de cada fase são só visuais, em lotes sem dono e sem objeto. Nunca ocupam lote de cidadão.
- **Aviões:** um por vez, no máximo a cada 5 minutos. Avisos do jogo e do admin, com auditoria; nunca texto de jogador. Param com movimento reduzido e no modo economia.
- **Pesquisas:** cada tecnologia ganha uma peça no mapa, lida de `unlocked_technologies`. As de Defesa mudam só a aparência.

### Peças das pesquisas

Cada uma das 37 tem o seu desenho (`PEQ`, em `evolucao-3d.ts`) e o seu texto (`pesquisas`, no arquivo de textos), com o mesmo id de `SEED_TECHS`. Durante a pesquisa, uma placa marca o lugar. Tocar na peça abre o balão com a pesquisa. Os efeitos de hoje não mudam.

### O que anda no mapa

![Cruzamento com viatura, bombeiros, ambulância, ônibus, trem e avião](assets/evolucao/movimento.jpg)

- Hoje `WorldLife` só desenha cenário: até 34 carros e 84 pessoas, sem nada do servidor. Os carros e pessoas comuns continuam assim.
- Entram doze tipos (`andando`, no arquivo de textos), além de trem, navios e aviões. Os novos dependem de um resumo que a API do Mundo passa a mandar: ocorrências abertas, produções terminadas há pouco, obras prontas e horários. O caminho é calculado no aparelho; a posição nunca vem do servidor.
- Tudo cabe nos limites de hoje, em instâncias, um desenho por tipo. O modo economia e o movimento reduzido mostram menos.
- Viatura, caminhão dos bombeiros, trem e avião são tocáveis e abrem a tela do assunto.
- Privacidade: caminhão de carga não mostra nome de dono nem quantidade.

### Avisos

Cinco assuntos novos em `PUSH_TOPICS`, com a leitura em `findNews()`:

| Assunto | Quando | Para quem |
| --- | --- | --- |
| Obras do bairro | Falta material que a pessoa produz, obra pronta, fase nova, atributo perto de cair | Todos |
| Ocorrências | Ocorrência aberta da carreira | Só polícia e bombeiros ativos |
| Porto, trem e aeroporto | Navio ou voo que compra o que a pessoa tem, navio a 2 horas de sair, trem que não levou | Quem tem o produto |
| Seu terreno | Bairro trocado, terreno na Recepção, mudança grátis | Donos |
| Pesquisas no bairro | Pesquisa terminada | Todos |

- Valem as regras do doc 36: silêncio das 22h às 8h, 8 por dia somando tudo, resumo a partir de 3, sem saldo nem texto de outra pessoa.
- A validade do aviso passa a ser a menor entre `maxAgeHours` e o prazo do assunto, para ninguém receber um voo que já saiu.
- "Votação aberta", "Obras e produção" e "Promoção na carreira" passam a cobrir a votação da obra, a ampliação da empresa e as duas carreiras novas.
- O envio no celular depende das chaves do dono (doc 36, seção 5). Dentro do jogo, os avisos saem por avião, balão no mapa, "Para você hoje" e contador do menu.
- Cada etapa entrega os seus próprios avisos e o seu próprio movimento; não há etapa separada para eles.

## 10. Etapas

1. Mapa novo: 50×50, quadra padrão, troca segura e mudança grátis.
2. Bairro vivo: atributos, votação e as sete primeiras obras.
3. Polícia e bombeiros: carreiras, ocorrências, delegacia e prédio dos bombeiros.
4. Pesquisas no mapa e aviões com avisos.
5. Empresa que cresce.
6. Porto e trem: as outras sete obras de Cidade, fundo e importações.
7. Quartel e aeroporto: quatro obras de Metrópole e pedidos com pressa.
8. Móveis e máquinas.

As etapas 2, 5, 6, 7 e 8 pedem simulação de 20 e 90 jogadores. Registrar a data de cada uma no doc 40, porque o teste da Alpha corre junto.

## 11. Decisões aprovadas em 27/12/2026

| Assunto | Recomendação |
| --- | --- |
| Tamanho do mapa | 50×50 lotes, 25 quadras |
| Terrenos na troca | Ficam no lugar; só vai para a Recepção quem está onde entra prédio novo |
| Mudança de lugar | Uma grátis por terreno e por empresa, sem prazo |
| Polícia e bombeiros | Duas carreiras novas |
| Ocorrências | Nunca estragam nada, e a polícia nunca pune jogador |
| Efeito dos atributos | Seis: +2% acima de 70, −3% abaixo de 40, cada um |
| Prêmio de quem ajuda | XP e nome na placa, sem Đ |
| Material das obras | Pago pelo preço do Mercado Nacional |
| Preço para fora | Porto +25%, avião +40% |
| Fundo das exportações | Đ100 mil, até Đ2 mil por dia |
| Preço das ampliações | Đ2.500 e Đ4.500 |
| Avisos no celular | Cinco assuntos novos, mesmo limite de 8 por dia |
| Movimento no mapa | Cada veículo novo mostra algo que aconteceu no jogo |
| Pesquisas novas | Cinco: Aviação civil, Carga aérea, Aeroporto internacional, Terminal de contêineres e Porto automático |

## 12. Gerar de novo

As cenas foram feitas com o bairro inicial de 40 × 40. Depois da etapa 1, `starterWorld()` já traz o mapa maior: para refazer as fotos, use o commit anterior a ela.

```bash
node scripts/prototipos/evolucao-3d.mjs <pasta> 1   # fotos das cenas (96 no lugar de 1: quadros do vídeo)
node scripts/prototipos/evolucao.mjs <pasta>        # telas, que usam as fotos da mesma pasta
# copie os .jpg para docs/assets/evolucao: cenas com 1.100 px, peças (p-*) com 520 px e telas como tela-*.jpg
node scripts/prototipos/pdf-evolucao.mjs            # PDF
```
