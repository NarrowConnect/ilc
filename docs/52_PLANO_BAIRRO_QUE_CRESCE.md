# 50 — Plano: o bairro que cresce com os jogadores

> **Plano de 27/12/2026, à espera do dono. Nada foi programado no jogo.** Todos os valores são propostas.

![O bairro como Metrópole](assets/evolucao/capa.jpg)

- **Para o dono:** [`Bairro_que_cresce.pdf`](prototipo/Bairro_que_cresce.pdf), 20 páginas.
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

## 2. Como está hoje

- Fazenda, moinho e padaria existem, mas `cne.max_per_citizen` é 1 e cada empresa tem uma só atividade.
- As 37 tecnologias (`SEED_TECHS`) só mudam números. `ferrovias_modernas` e `portos_modernos` já existem.
- O projeto nacional (doc 32) já soma um dia de trabalho por missão, sem efeito no Mundo.
- `WORLD_SIZE` é 40, fixo no código e usado no cliente e no servidor.

## 3. Atributos

- **Água, Saúde, Comida:** `min(100, habitantes atendidos ÷ população × 100)`. Começam em 50 mil atendidos. Saúde soma os pontos de `health_index_pts`, sem criar um segundo índice de saúde.
- **Felicidade:** metade a média dos três, metade o lazer (mesma conta de atendidos).
- **Efeito na produção:** +3 pontos por atributo em 70 ou mais; −5 por atributo abaixo de 40. Limites: +12 e −20. Entra na soma de bônus de `startRun`, gravado no ciclo ao iniciar. Ciclo em andamento nunca muda.
- **Ritmo:** a população cresce 2% a cada 4 dias. Sem obra, 50 chega a 39,4 no dia 48.
- Retrato por dia de jogo, só inserção, para a tela explicar a mudança. Aviso antes de cair de faixa.

## 4. Votação e obras

- Votação de 2 dias com até três opções, reaproveitando o voto secreto do SNPP (doc 23). Uma obra por vez.
- **Material:** `stock_entries` negativas da empresa; o ministério da Infraestrutura paga pelo preço de compra do Mercado Nacional, com IC. A verba é reservada ao abrir a obra; sem verba, a obra não abre.
- **Trabalho:** a missão da carreira vale um dia, com a trava de um por cidadão e dia do doc 32. Definir com o dono se o mesmo dia pode contar também no projeto nacional; a proposta é escolher um dos dois.
- **Conclusão:** material, trabalho e tempo mínimo. Entregas em `FOR UPDATE`, com chave idempotente, e nunca além do que falta.
- **Prêmio:** XP da carreira, dentro do teto diário, e nome na placa, respeitando a privacidade do perfil. Sem Đ.
- Trabalho pedido: 10 dias por dia de tempo mínimo, para 20 ativos. Material e trabalho escalam pelos ativos dos últimos 7 dias, fixados ao abrir.
- As 12 obras somam cerca de Đ43.966 em material e 74 dias, uma após a outra.
- **Fases:** Vila; Bairro com 4 obras; Cidade com 9; Metrópole com 12. A fase nunca volta.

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

## 7. Mapa, aviões e pesquisas

- Mapa de 40×40 para 52×52, só para leste e sul: nenhuma coordenada existente muda. O tamanho passa a ser um valor lido pelo cliente e pelo servidor. Medir em celular simples: são 69% mais lotes.
- **Construção espontânea:** as casas novas de cada fase são só visuais, em lotes sem dono e sem objeto. Nunca ocupam lote de cidadão.
- **Aviões:** um por vez, no máximo a cada 5 minutos. Avisos do jogo e do admin, com auditoria; nunca texto de jogador. Param com movimento reduzido e no modo economia.
- **Pesquisas:** cada tecnologia ganha uma peça no mapa, lida de `unlocked_technologies`. As de Defesa mudam só a aparência.

## 8. Etapas

1. Bairro vivo: atributos, votação, quatro obras e casas novas.
2. Pesquisas no mapa e aviões com avisos.
3. Empresa que cresce.
4. Porto e trem: cinco obras de Cidade, fundo, importações e mapa maior.
5. Aeroporto: três obras de Metrópole e pedidos com pressa.
6. Móveis e máquinas.

As etapas 1, 3, 4, 5 e 6 pedem simulação de 20 e 90 jogadores. Registrar a data de cada uma no doc 40, porque o teste da Alpha corre junto.

## 9. À espera do dono

| Assunto | Recomendação |
| --- | --- |
| Efeito dos atributos | +3% acima de 70, −5% abaixo de 40, cada um |
| Prêmio de quem ajuda | XP e nome na placa, sem Đ |
| Material das obras | Pago pelo preço do Mercado Nacional |
| Preço para fora | Porto +25%, avião +40% |
| Fundo das exportações | Đ100 mil, até Đ2 mil por dia |
| Preço das ampliações | Đ2.500 e Đ4.500 |
| Mapa maior | 52×52 lotes |
| Pesquisa nova | Aviação civil |

## 10. Gerar de novo

```bash
node scripts/prototipos/evolucao-3d.mjs <pasta> 1   # fotos das cenas (96 no lugar de 1: quadros do vídeo)
node scripts/prototipos/evolucao.mjs <pasta>        # telas, que usam as fotos da mesma pasta
# copie os .jpg para docs/assets/evolucao: cenas com 1.100 px, peças (p-*) com 520 px e telas como tela-*.jpg
node scripts/prototipos/pdf-evolucao.mjs            # PDF
```
