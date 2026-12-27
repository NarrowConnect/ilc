# 27 — Navegação e "Para você hoje"

Entrega de 2026-12-20. Motivo: o dono sentiu que havia informação demais difícil de achar (Perfil virou gaveta, Governo misturava assuntos, nada dizia "o que fazer agora").

## 1. Menu de baixo

**Início · Mundo · Conflito · Governo · Cidadão · Mais** (decisão do dono).

| Aba | Rotas que a acendem | Conteúdo |
| --- | --- | --- |
| Início | `/`, `/jogos` | Feed dos cidadãos, "Para você hoje", comunicados oficiais e stories (sem saldo: ele fica no Cidadão) |
| Mundo | `/mundo` | mapa 3D |
| Conflito | `/conflito` | mapa de guerra, comando e serviços militares ([doc 33](33_CONFLITO.md)); contador quando um serviço espera a conclusão ou a promoção militar está pronta |
| Governo | `/governo` | transparência, despesas, ciência, votação |
| Cidadão | `/cidadao`, `/carteira`, `/perfil`, `/carreiras`, `/esquadrao`, `/medalhas`, `/justica`, `/homologacao`, `/admin/*` | saldo, indicadores ILC/ICF/PMC/XP, atalhos |
| Mais | (folha) | Carteira, Jogos, Carreiras, Justiça, Perfil e, para admin, Homologação, Painel de economia, Configuração |

O Perfil perdeu as seções Carreira e Administração (agora na aba Cidadão e no Mais). Cabe em 320 px (fonte 10,5 px).

## 2. Para você hoje (`GET /today`)

`todayForYou` (`packages/core/src/today.ts`) devolve `items` e `badges`:

- `votacao`: ciclo SNPP aberto em que a pessoa ainda não votou na etapa atual (`/governo#votacao`);
- `defesa`: caso cívico aberto com prazo de defesa vigente (`/justica`);
- `missao`: missão pronta e não resgatada de carreira ativa (`/carreiras`);
- `promocao`: já dá para evoluir de patente (`/carreiras`, ou `/conflito#evolucao` na militar);
- `homologacao`: só admin, quantidade na fila (`/homologacao`).

Contadores: Governo = votações; Cidadão = defesas + missões + promoções civis + homologações. O app atualiza a cada 60 s e ao trocar de tela (`apps/web/src/today.ts`). Sem parâmetro novo de economia.

Votação aberta tem cartão próprio no Início, e o próximo passo não a repete (doc 23, seção 7).

## 3. Visão do Início (decisão do dono, 2026-12-20)

O Início vira o Feed (Fase 3), um "Instagram do governo". Cidadãos podem postar, além de ministérios e instituições. O "Para você hoje" fica no topo, compacto. Saldo e meta migram para o Cidadão. O Feed foi entregue na 1ª fatia (doc 28); saldo e meta da semana foram para a aba Cidadão.

## 4. Pendente

Feed no Início (Fase 3); notificações ativas (push); dividir o Governo em duas áreas se crescer.

Capturas: `docs/assets/navegacao/`.

## Próximo passo e plano do dia

O topo do Início mostra **uma** ação recomendada e o andamento do plano do dia (`/plano`, também em Mais). A faixa "Para você hoje" fica com as outras pendências ([doc 34](34_PLANO_FIDELIZACAO.md)).

## Ícones que se explicam (22/12/2026)

Pedido do dono: menos texto, mais ícones, e o toque longo explica. As peças ficam em `apps/web/src/ui/Hint.tsx`.

| Gesto                                    | O que acontece                                                                    |
| ---------------------------------------- | --------------------------------------------------------------------------------- |
| Toque num número com ícone (`Stat`)      | Abre a janela dizendo o que é                                                     |
| Toque numa ação com consequência (`Act`) | Abre a janela com explicação, custos e **confirmar/cancelar**                     |
| Toque numa ação simples (`Act direct`)   | Executa na hora                                                                   |
| Toque longo (0,45 s) em qualquer um      | Abre a mesma janela, sem executar                                                 |
| Ação indisponível                        | Fica apagada, mas abre e diz **o motivo**                                         |

- No computador, o botão direito ou Shift+F10 fazem o papel do toque longo. Rolar a tela não conta como segurar.
- Todo ícone sem texto precisa de nome para leitor de tela; `Act` e `Stat` já cuidam disso.
- **Onde vale hoje:** Conflito, menu de baixo, folha Mais, Mundo, Empresa, Obra, Carreiras, Governo e Carteira. Tela nova usa as mesmas peças (`Stat`, `Act` e `ConfirmButton`).

> **2026-12-22:** no Início, "Para você hoje" virou uma linha (próximo passo e plano do dia). Tocar nas bolinhas abre a lista de pendências e os comunicados. Veja o [doc 28, seção 7](28_FEED.md).
