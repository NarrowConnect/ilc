# Nação Digital (ILC)

Repositório da reconstrução do app ILC como **Projeto Nação Digital**: plataforma de simulação nacional da Democracia Gerenciada (universo fictício; Democratas são moeda exclusivamente virtual).

O código do app antigo (ILC Cidadão v1.4.0) foi removido; a construção começa do zero seguindo os guias abaixo.

## Documentos

| Arquivo | Conteúdo |
|---|---|
| [`docs/00_ILC_APP_ANTIGO.md`](docs/00_ILC_APP_ANTIGO.md) | Registro do app antigo: dados, regras, integrações, CI, backups, migração e **keystore** |
| [`docs/01_PROJETO_NACAO_DIGITAL.md`](docs/01_PROJETO_NACAO_DIGITAL.md) | Tudo o que foi decidido no planejamento (regras de negócio) |
| [`docs/02_CONTEXTO_DESENVOLVIMENTO.md`](docs/02_CONTEXTO_DESENVOLVIMENTO.md) | Stack, arquitetura, invariantes, modelo de dados e segurança |
| [`docs/03_ROADMAP_DESENVOLVIMENTO.md`](docs/03_ROADMAP_DESENVOLVIMENTO.md) | Fases de construção, entregas e critérios de saída |
| [`docs/referencias/`](docs/referencias/) | PDFs de origem: compilação completa e plano de reformulação |
| [`docs/prototipo/`](docs/prototipo/) | Protótipo de telas (19 telas, 6 jornadas) |
| [`docs/assets/`](docs/assets/) | Logo do ILC e imagens dos ministérios |

## Próximo passo

Fase 0 do roadmap: fundação (monorepo TypeScript, Fastify, Postgres/Drizzle, pg-boss, R2, WAHA, Resend, Easypanel).
