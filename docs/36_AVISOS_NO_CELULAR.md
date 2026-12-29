# 36. Avisos no celular

Etapa 7 do plano de fidelização (doc 34). **Decisão do dono em 23/12/2026:** Firebase para o APK; avisos do navegador para o PWA, inclusive no iPhone.

![Ligar, assuntos, exportar configurações, perfil e iPhone](assets/avisos/telas.jpg)

## 1. O que a pessoa vê

- **Perfil → Avisos no celular**, ou "Receber no celular" no sino do Início.
- **Ligar avisos** pede a permissão do aparelho. Nada é pedido sem esse toque.
- Assuntos, cada um com sua chave: serviço militar, batalha na sua divisão, promoção na carreira (doc 49, seção 4), obras e produção, seus anúncios no Mercado (doc 14, seção 15), votação, eventos, Feed, Copa e Justiça cívica, seu terreno, obras do bairro, chamados da cidade (nasce desligado, doc 57), porto, trem e aeroporto, e pesquisas no bairro (doc 53).
- **Enviar um teste** chega em até 1 minuto.
- Tocar no aviso abre a tela certa.
- **iPhone:** só funciona pelo ícone na Tela de Início, com iOS 16.4 ou mais novo (regra da Apple). A tela mostra os passos.

## 2. Como funciona

1. A cada minuto, o worker (`push.tick`) lê o que já aconteceu no jogo e põe na fila `push_outbox`. A chave única impede aviso repetido.
2. Depois envia para os aparelhos da pessoa (`push_devices`): Firebase no APK, Web Push no navegador.
3. As regras do jogo não conhecem os avisos. Se o envio falhar, nada do jogo muda.

| Parte                    | Onde                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------- |
| Regras e assuntos        | `packages/shared/src/push.ts`                                                       |
| Fila e entrega           | `packages/core/src/push.ts`                                                         |
| Envio (Firebase e web)   | `apps/worker/src/push.ts`                                                           |
| Rotas                    | `apps/api/src/routes/push.ts`                                                       |
| Aparelho e tela          | `apps/web/src/push.ts`, `apps/web/src/screens/Alerts.tsx`, `apps/web/public/push-sw.js` |
| APK                      | `PushStatusPlugin.java`: diz se o APK tem Firebase; sem isso, ligar fecharia o app  |

**Assunto novo:** inclua em `PUSH_TOPICS` e em `findNews()`.

## 3. Regras (ajustáveis em Configuração, `push.rules`, status ilustrativo)

| Regra                      | Valor        |
| -------------------------- | ------------ |
| Silêncio                   | 22h às 8h    |
| Máximo em 24 horas         | 8 por pessoa |
| Validade do aviso          | 14 horas     |
| Sai um resumo a partir de  | 3 esperando  |

- A Justiça cívica fica fora do limite, porque tem prazo de defesa. O teste ignora o silêncio.
- Quem liga os avisos não recebe o que aconteceu antes.

## 4. Privacidade e segurança

- A tela bloqueada é pública: o aviso diz quem comentou, nunca o texto. Também nunca leva saldo.
- Sair da conta desliga o aparelho; quem entra de novo nele volta a receber, se tinha os avisos ligados. Se outra pessoa entra nele e liga os avisos, ele passa a ser dela.
- O servidor só envia para os serviços conhecidos (Google, Apple, Mozilla e Microsoft).
- Token, endereço e chaves nunca vão para o log. O título e o texto do aviso passam pelo Google ou pelo serviço do navegador.
- O identificador do Firebase só é criado depois que a pessoa liga os avisos.

## 5. O que o dono precisa fazer

Os avisos ficam desligados até isto estar pronto. As duas partes são independentes. **Não cole nenhuma destas chaves em conversa nem no repositório, que é público.**

### Navegador e iPhone

1. No seu computador, com o Node instalado, rode `npx web-push generate-vapid-keys`.
2. No Easypanel, no serviço do **worker**, crie `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` com os dois valores.
3. Guarde o par. Trocar as chaves faz os avisos pararem até cada pessoa abrir o app de novo.

### APK (Firebase)

1. Abra o [console do Firebase](https://console.firebase.google.com) e crie um projeto. Escolha **adicionar o Firebase ao projeto do Google Cloud** que você já usa no login. O Google Analytics pode ficar desligado.
2. Adicione um app **Android** com o pacote `com.ilc.cidadao`. Deixe o SHA-1 em branco: ele já está no cliente do login. Baixe o `google-services.json`.
3. No GitHub, em *Settings → Secrets and variables → Actions*, crie o secret `GOOGLE_SERVICES_JSON` e cole o conteúdo do arquivo.
4. No Firebase, em *Configurações do projeto → Contas de serviço*, clique em **Gerar nova chave privada**. Este arquivo dá poder de envio: guarde como senha.
5. Copie o arquivo em base64, no PowerShell, trocando o caminho:

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\caminho\da-chave.json")) | Set-Clipboard
   ```

6. No Easypanel, no serviço do **worker**, crie `FIREBASE_SERVICE_ACCOUNT` e cole.

### Depois

Reimplante API, worker e web, e gere o APK. O log do worker mostra `avisos ligados: navegador e app`.

## 6. Exportar as configurações

Pedido do dono em 23/12/2026. Em **Configuração**, o ícone no alto baixa ou copia um arquivo com todos os valores e, à parte, os que mudaram em relação ao padrão. Não leva dado de pessoas. O dono envia o arquivo na conversa e os valores viram o padrão em `packages/shared/src/settings.ts`. Dentro do APK só há **Copiar**, porque a janela do app ignora downloads.

Mudar o padrão no código **não** altera um banco que já existe: vale para instalações novas e para parâmetros ainda não gravados.

## 7. A escolha fica na conta (29/12/2026)

Pedido do dono: atualizar o app não pode desligar os avisos. Antes, a escolha só existia no aparelho e se perdia ao instalar de novo, limpar os dados, sair da conta ou ficar um instante sem permissão.

- **Conta:** `push_prefs.wanted` (migration `0068_avisos_lembrados`) liga ao registrar um aparelho e só desliga quando a pessoa desliga o último. Quem já tinha aparelho registrado começa lembrado.
- **Ao abrir o app** (`syncPush`, regra em `push-resume.ts`): se a permissão continua, os avisos voltam sozinhos. Se o aparelho perdeu a permissão, o Início mostra "Seus avisos pararam aqui", com **Ligar** e **Deixar desligado**.
- **Limite do Android e do iPhone:** app instalado do zero precisa de um toque para dar a permissão. Nenhum app consegue pular isso.
- **Desligou neste aparelho:** fica desligado nele (`nd.push.off`), mesmo com a conta lembrando.
- **Bloqueou nos ajustes:** a escolha fica guardada e volta quando a pessoa liberar.
- `push_prefs.off` nulo quer dizer que a pessoa nunca escolheu assuntos.

## 8. O que falta conferir

- O envio de verdade, com as chaves do dono, num Android e num iPhone.
- Testado aqui: fila, silêncio, limite, resumo, assuntos, registro do aparelho, exibição do aviso e abertura da tela no Chromium. O registro no serviço do Google foi simulado.
