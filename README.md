# Nação Digital (ILC)

Repositório da reconstrução do app ILC como **Projeto Nação Digital**: plataforma de simulação nacional da Democracia Gerenciada (universo fictício; Democratas são moeda exclusivamente virtual).

O código do app antigo (ILC Cidadão v1.4.0) foi removido; a construção segue os guias abaixo.

## Documentos

| Arquivo                                                                      | Conteúdo                                                                                      |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| [`docs/00_ILC_APP_ANTIGO.md`](docs/00_ILC_APP_ANTIGO.md)                     | Registro do app antigo: dados, regras, integrações, CI, backups e **keystore** (sem migração) |
| [`docs/01_PROJETO_NACAO_DIGITAL.md`](docs/01_PROJETO_NACAO_DIGITAL.md)       | Tudo o que foi decidido no planejamento (regras de negócio)                                   |
| [`docs/02_CONTEXTO_DESENVOLVIMENTO.md`](docs/02_CONTEXTO_DESENVOLVIMENTO.md) | Stack, arquitetura, invariantes, modelo de dados e segurança                                  |
| [`docs/03_ROADMAP_DESENVOLVIMENTO.md`](docs/03_ROADMAP_DESENVOLVIMENTO.md)   | Fases de construção, entregas e critérios de saída                                            |
| [`docs/04_FASE0_SETUP.md`](docs/04_FASE0_SETUP.md)                           | Setup local, Easypanel, variáveis, OAuth, backup e CI                                         |
| [`docs/referencias/`](docs/referencias/)                                     | PDFs de origem: compilação completa e plano de reformulação                                   |
| [`docs/prototipo/`](docs/prototipo/)                                         | Protótipo de telas (19 telas, 6 jornadas)                                                     |
| [`docs/assets/`](docs/assets/)                                               | Logo do ILC e imagens dos ministérios                                                         |

## Código

```
apps/api        Fastify 5 (REST /api)
apps/worker     pg-boss (jobs, backup)
apps/web        React + Vite PWA (+ Android em apps/web/android)
packages/core   domínio: ledger, cidadania, renda (PRBC), carteira
packages/db     Drizzle + migrations
packages/shared regras, dinheiro, env, settings
```

```bash
pnpm install && pnpm -r build && pnpm test
```

## Andamento

- **Fase 0 — Fundação:** código pronto e testado; falta o deploy no Easypanel ([guia](docs/04_FASE0_SETUP.md)).
- **Fase 1 — Identidade e Carteira:** código pronto e testado ([detalhes](docs/05_FASE1_IDENTIDADE_CARTEIRA.md)); falta deploy e teste em aparelho.
- Próxima: **Fase 2 — Jogos e recompensas.**
