# 66 — O Conflito no novo conceito de jogo: plano

**Situação:** versão 1 do PDF, com 23 páginas, de 01/01/2027. À espera do dono. Nada foi programado. O PDF é [`prototipo/Conflito_no_novo_conceito.pdf`](prototipo/Conflito_no_novo_conceito.pdf). Como se joga (tropa, batalha, navios, aviões) está no [doc 59](59_PLANO_CONFLITO_INTERATIVO.md). A parte das cidades está no doc 65, que nasceu na branch do plano do bairro.

![Capa](assets/conflito-conceito/f-capa.jpg)

## 1. O que o dono pediu (01/01/2027)

No texto "Nação Digital, novo conceito de jogo": a carreira militar é uma das quatro áreas, com Exército, Marinha e Força Aérea; a capacidade militar depende da economia, da indústria e da tecnologia do país; o sistema atual é preservado; há defesa e expansão territorial; a sociedade segue sozinha sem jogadores. Cidades vão de povoado a metrópole. **A parte administrativa (prefeitos, governadores, governo central) fica para um plano próprio, depois.**

## 2. Premissas combinadas com o plano do bairro

- Sete cidades, uma em cada província da DG no mapa de guerra. Três abertas no começo (Capital Democrática, Campos do Leste, Costa do Poente); as outras, automáticas. O protótipo usa uma só.
- Fases pela população simulada: povoado até 1.999, vila até 9.999, cidade até 39.999, metrópole de 40.000 em diante.
- Base naval a leste do porto e base aérea a oeste do aeroporto, em área pública, fora dos lotes dos cidadãos. Não há ilhas de cidadãos.
- Batalha nunca acontece na cidade e nunca destrói nem toma bem de cidadão.

## 3. Proposta

- **Vagas:** 1% da população ativa de cada cidade (`war.manpower_pct`). Com 100 mil habitantes, 600 vagas, como hoje.
- **Capacidade nacional:** gente, indústria, tecnologia, suprimento e preparo. O menor puxa o resultado.
- **Encomendas da Defesa:** o governo reserva o dinheiro, as empresas entregam aos poucos e as automáticas completam. Até um terço do pedido por empresa.
- **Setores novos:** montadora, estaleiro, fábrica de aviões e refinaria. Combustível só é cobrado depois que houver refinaria.
- **Pesquisa:** as cinco da área de defesa ganham efeito; entram engenharia naval e aviação.
- **Território:** terra vazia, adesão por voto, ou guerra e tratado. A terra nova entra como povoado e passa por reconstrução.
- **Automático:** faz o básico da defesa, rende menos que uma pessoa e nunca começa guerra.
- **ILC:** segue separado, sem efeito em patente (doc 24).

![Capacidade nacional](assets/conflito-conceito/s-capacidade.jpg)

## 4. Oito pontos a confirmar

(A) reservista; (B) vagas por cidade; (C) regras das encomendas; (D) quatro setores novos; (E) combustível; (F) crescer em paz; (G) o que se perde na derrota; (H) limites do automático. Todos usam a nossa sugestão e **nenhum está aprovado**. Todo número é ilustrativo.

## 5. Ordem sugerida

(1) protótipo da cidade; (2) primeira batalha, que pode andar junto; (3) gente e quartel; (4) encomendas; (5) capacidade nacional; (6) Marinha e Aeronáutica; (7) território.

## 6. Notas técnicas para quando houver autorização

- Encomenda é despesa do Ministério da Defesa: o valor fica reservado no ledger antes de abrir e sai por `transfer()`, com chave por entrega. Travar os produtos antes da empresa.
- Os cinco medidores são calculados no servidor a partir do que já existe; não viram saldo editável.
- Setor novo mexe na cadeia e nos preços: passa pelo simulador antes (doc 19).
- Terra vazia e adesão não existem em `packages/shared/src/war`: pedem província sem dono e regra nova.

## 7. Refazer o PDF

```bash
node scripts/prototipos/conflito.mjs /tmp/cf
node scripts/prototipos/pdf-conceito.mjs /tmp/cf /tmp/cf/conceito.pdf
```

O vídeo que explica este plano sai do mesmo jeito que o do Conflito: [doc 59, seção 7](59_PLANO_CONFLITO_INTERATIVO.md), com `V=CONCEITO`.
