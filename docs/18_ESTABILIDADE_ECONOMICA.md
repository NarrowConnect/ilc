# 18 — Estabilidade econômica (SNEE) e eventos

> **Alpha 1.0 (24/12/2026):** a referência de preço anda no máximo 5% por dia e a população cresce em degraus, no fim de cada ano virtual. Desde 25/12/2026, a contagem da inflação recomeça quando a tabela de preços muda (`market.prices_since`, [doc 46](46_PLANO_FUNCIONARIOS_E_PRECOS.md)). Onde este texto divergir, vale o [doc 40](40_ALPHA_1_0.md).

Entregue em 19/12/2026 (Fase 5, F5-11). Plano: `docs/16_PLANO_FASES_5_E_6.md`. Regras: doc 01 §17.

## 1. O que existe

- **Retrato diário** (`econ_snapshots`, só inserção, um por dia, job `econ.snapshot` no minuto 30 de cada hora; o primeiro do dia grava):
  - circulação (Đ nas contas de cidadãos e empresas);
  - **PIB virtual** (valor negociado no dia anterior no Mercado Nacional e entre jogadores);
  - valor da cesta;
  - **inflação**;
  - faixa;
  - empresas ativas;
  - saldo do Tesouro.
- **Inflação** = variação da **cesta de preços transacionados** (preço de referência × peso, `snee.basket`, `ilustrativo`; peso 0 tira o produto) sobre o retrato mais antigo dos últimos 30 dias. O primeiro retrato não tem inflação (nulo, faixa estável). O preço de cada produto é a referência do dia (`productReference`: média ponderada das últimas negociações entre jogadores, ou o preço do Mercado Nacional se não houve negociação), já com os eventos ativos.
- **Faixas** (`econ.inflation_bands_bps`, agora validado): deflação (<0), estável (≤2%), atenção (≤5%), instabilidade (≤10%), crise (acima).
- **Alerta:** a mudança de faixa entre dois retratos grava `snee.band_changed` na auditoria.
- **Eventos econômicos** (`econ_events`): tipo (superprodução agrícola, crise energética, descoberta de recursos, avanço tecnológico, crise internacional, expansão industrial, escassez de insumos), produto, efeito em % (−90% a +200%), duração de 1 a 90 dias. Enquanto ativo, o evento ajusta o **preço de referência do Mercado Nacional** (`companyConfig.prices`), o que altera vendas e compras do Mercado, a liquidação de empresas e a cesta. Expira sozinho; o admin pode encerrar antes. Criação e encerramento vão para a auditoria. Efeito de eventos somados é aditivo.
- **Sem** reajuste definitivo, confisco ou punição por inatividade (doc 01 §17.4): o evento é temporário e só mexe em preço de referência.

## 2. API e telas

- `GET /economy/status` (autenticado): faixa e inflação atuais. O selo "Economia: Estável…" aparece na aba **Governo**.
- Admin: `GET /admin/snee`, `POST /admin/snee/events`, `POST /admin/snee/events/:id/end`. Tela **Economia → Estabilidade econômica**: série dos últimos 14 dias, eventos e formulário de novo evento.
- Migration `0021`. Testes: `snee.integration.test.ts` (faixas, preço com evento, retrato único por dia, evento baixa o trigo e a faixa vira deflação com alerta, encerramento volta o preço).

## 3. Decisões e limites

- **Eventos usam o relógio real** (`now()` do servidor) em `companyConfig`; o retrato aceita relógio simulado. O simulador (F5-12) precisa criar os eventos com o `now` simulado e chamar `economySnapshot` dia a dia.
- **Medidas pré-autorizadas** (ajustar a margem de oferta, liberar reserva estratégica, subir oferta NPC) **não foram implementadas**: hoje o admin faz o mesmo na Configuração, com auditoria. Entram quando houver a Homologação (Fase 4a), que define quem pode autorizar.
- Painel público com circulação e PIB: hoje só o selo é público; os números ficam no painel do admin.
