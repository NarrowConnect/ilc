# 37. Eventos da Democracia

Pedido do dono em 23/12/2026: trazer de volta a aba de eventos do app antigo, com a convocação dos interessados pelo grupo do WhatsApp.

![Criar, agenda, convocar, inscritos e atalho em Mais](assets/eventos/telas.jpg)

## 1. O que faz

- **Onde:** Governo → Eventos, e o atalho Eventos na folha Mais.
- **Cidadão:** vê a agenda, participa ou desiste até a hora do começo, e abre o link do evento.
- **Administração:** cria, edita, cancela com motivo, vê os inscritos e convoca.
- **Convocar:** manda a mensagem no grupo oficial. O texto vem pronto e pode ser mudado antes de enviar. Quem está inscrito também recebe um aviso no celular (doc 36).
- **Avisos no celular (assunto Eventos):** evento novo para todos; convocação, mudança de data ou local, lembrete e cancelamento só para inscritos.
- **Para você hoje:** mostra o evento da pessoa nas 24 horas antes do começo.

## 2. O que mudou em relação ao app antigo

| Antes                                              | Agora                                                        |
| -------------------------------------------------- | ------------------------------------------------------------ |
| Qualquer pessoa criava evento e escrevia no grupo  | Só a administração; tudo vai para a auditoria                |
| Qualquer pessoa via a lista de inscritos           | Os cidadãos veem a quantidade; os nomes são da administração |
| Situação mudada à mão                              | Sai da data e da duração; só o cancelamento é manual         |
| Excluir apagava o evento                           | Cancelar guarda o registro e avisa os inscritos              |
| Duas inscrições ao mesmo tempo passavam das vagas  | O limite vale sempre                                         |

## 3. Configurar o grupo

No Easypanel, no serviço da **API**, crie `WAHA_DEFAULT_CHAT_ID` com o código do grupo. É a mesma variável do app antigo e termina em `@g.us`. O número da sessão do WAHA precisa fazer parte do grupo.

Sem ela, ou com um código que não seja de grupo, a opção do grupo fica desligada e o resto funciona.

## 4. Parâmetros (Configuração, status ilustrativo)

| Chave                          | Valor | O que faz                               |
| ------------------------------ | ----- | --------------------------------------- |
| `events.remind_hours`          | 24    | Horas antes do começo para o lembrete   |
| `events.call_interval_minutes` | 10    | Espera entre convocações do mesmo evento |

## 5. Código

`packages/shared/src/events.ts` (regras e texto do grupo), `packages/core/src/events.ts`, `apps/api/src/routes/events.ts`, `apps/web/src/screens/Events.tsx`, migration `0042`.

A convocação é gravada antes do envio, para dois toques não mandarem duas mensagens. Se o WhatsApp não confirmar, a tela pede para conferir o grupo antes de repetir.

## 6. O que falta conferir

O envio num grupo de verdade: aqui o WhatsApp foi simulado.
