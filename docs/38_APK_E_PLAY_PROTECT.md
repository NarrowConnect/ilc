# 38. APK, Play Protect e desenvolvedor verificado

Pedido do dono em 23/12/2026: que a instalação e a atualização do APK não acusem problema de segurança.

## 1. Situação

O APK publicado **já é a versão de release**, assinada com a chave de sempre. O aviso não vem de ser uma versão de teste. Há duas causas possíveis:

1. **Desenvolvedor não verificado.** Desde 30/09/2026 o Google aplica no Brasil a [verificação de desenvolvedores](https://developer.android.com/developer-verification/guides). Só o dono resolve, com cadastro (seção 3).
2. **O conteúdo do APK.** Corrigido na 2.3.0 (seção 2).

## 2. O que mudou no APK 2.3.0

| Antes                                                                      | Agora                                            |
| -------------------------------------------------------------------------- | ------------------------------------------------ |
| O plugin de login trazia o kit do Facebook, nunca usado                    | Só o login do Google                             |
| 5 permissões de publicidade e a de origem da instalação, vindas desse kit  | Nenhuma                                          |
| Dados do app iam para o backup do aparelho                                 | Não vão (`allowBackup=false`)                    |
| Conexão sem criptografia não era proibida em todas as versões do Android   | Proibida                                         |
| O compartilhador de arquivos cobria todo o armazenamento externo           | Só a foto da câmera e o arquivo de atualização   |

O workflow agora **para** se aparecer permissão fora da lista, se o certificado mudar, se o APK for de depuração ou se o kit do Facebook voltar.

Na 2.4.0 entrou uma permissão, `VIBRATE`, para o tremor curto dos botões na partida dos Infiltrados. Ela é comum e o Android não pergunta nada à pessoa.

Continua a permissão de instalar pacotes (`REQUEST_INSTALL_PACKAGES`), necessária para atualizar por dentro do app. É uma permissão que chama atenção em análises de segurança. Se os avisos continuarem depois do cadastro, a alternativa é tirá-la e atualizar pelo Chrome.

## 3. Cadastro de desenvolvedor (dono)

Fora da Play Store, o cadastro é no [Android Developer Console](https://android.google.com/developerconsole).

| Conta          | Custo | Limite                                 | Exige                                                                  |
| -------------- | ----- | -------------------------------------- | ---------------------------------------------------------------------- |
| **Completa**   | US$ 25 | Sem limite                            | Identidade verificada. Empresa: também número D-U-N-S (até 28 dias) e site verificado |
| **Limitada**   | Grátis | 50 aparelhos autorizados um a um       | Conta Google com verificação em duas etapas; sem documento             |

**Recomendado: completa**, porque o app é para muitos cidadãos. A limitada pode virar completa depois.

1. Crie a conta e verifique a identidade.
2. Registre o pacote `com.ilc.cidadao`, enviando um APK assinado com a chave do app.
3. Se o console pedir a impressão SHA-256 do certificado, é um dado público: `a69b2b6cb95544da6ec57ace743dba38602c20addad63d9049db6c1450d3b113`.
4. Se o console pedir um APK com um arquivo ou código dentro, avise na sessão: dá para gerar pelo workflow, sem expor a keystore.

## 4. O que não dá para prometer

A documentação do Google não diz que o cadastro elimina todos os avisos do Play Protect, que faz uma análise própria. Se um aviso continuar, o caminho é a contestação do Play Protect, com o APK publicado. A certeza maior vem da **Google Play**, que pede uma versão sem o atualizador próprio.

Não se deve orientar as pessoas a desligar o Play Protect.

## 5. O que falta conferir

- Num aparelho: login com Google, foto pela câmera e atualização da 2.2.0 para a 2.3.0.
