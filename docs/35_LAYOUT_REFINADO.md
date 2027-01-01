# 35. Layout refinado do app

Aprovado pelo dono em 23/12/2026, a partir da [prancha no Claude Design](https://claude.ai/artifact/LnAnWKH8HxK6yYPqqfNEEZ), e aplicado em todas as telas na versão 2.2.0.

![Início, Cidadão, Plano, Carteira e Governo](assets/layout/telas-1.jpg)
![Mundo, Conflito, Mais, Jogos e Nova publicação](assets/layout/telas-2.jpg)

## 1. Regras

1. **Dourado só na ação principal e no que é do cidadão.** Uma ação dourada por bloco. Botão desativado é cinza.
2. **Sem caixa dentro de caixa.** Listas ficam soltas no fundo; o cartão agrupa uma tarefa.
3. **Selecionado é branco**, não dourado. A aba ativa tem um traço dourado embaixo.
4. **Imagens do próprio jogo** no lugar de telas só com texto (`Art` e `Thumb`, em `apps/web/src/ui/Art.tsx`).
5. **Uma família de letra**, a Archivo, embutida no app: larga nos títulos, estreita nos números.
6. **Textos curtos**, sem travessão longo e sem ponto no meio da linha para separar dados.
7. **Área de toque de 44 px** ou mais.
8. **Botões nunca se encostam** (pedido do dono, 27/12/2026). `.page` e `.stack` separam com `gap`; dentro de `Card` e `Sheet`, a regra de `ui.css` dá 12 px entre botões largos. Não ponha margem à mão.

## 2. Base visual

Tudo fica em `apps/web/src/tokens.css`. Não escreva cor fixa numa tela.

| Uso                         | Token         | Valor     |
| --------------------------- | ------------- | --------- |
| Fundo                       | `--bg`        | `#0B1018` |
| Cartão                      | `--surface`   | `#141B27` |
| Botão secundário e controle | `--surface-2` | `#1D2635` |
| Texto                       | `--text`      | `#F2F4F7` |
| Texto de apoio              | `--muted`     | `#A3AEBE` |
| Ação principal              | `--gold`      | `#E5BC4B` |
| Texto sobre o dourado       | `--ink`       | `#1A1405` |

## 3. Barra de notificações do celular

Pedido do dono em 23/12/2026: o cabeçalho não pode atrapalhar a barra de notificações.

- **Altura:** `--safe-top` e `--safe-bottom`. No app, o Capacitor informa o valor; no navegador e no iPhone, o `env()`. **Só `tokens.css` lê esses valores**; as telas usam os tokens.
- **Cabeçalho comum:** começa abaixo da barra e tem fundo cheio, então o conteúdo some atrás dele ao rolar.
- **Mapa e foto** (Mundo, Conflito, login): passam por baixo da barra, com uma sombra (`.under-bar`) para a hora e a bateria ficarem legíveis.
- **Telas sem cabeçalho** (`.center-page`, como o cadastro): têm uma faixa cheia do tamanho da barra.
- **Janela de baixo (`Sheet`):** nunca sobe até a barra.
- **Ícones da barra:** sempre claros (`SystemBars.style: 'DARK'`), mesmo com o celular no tema claro. **Isto só vale com o APK 2.2.0 instalado.**

**Validação:** simulamos uma barra de 48 px e procuramos botão ou texto visível dentro dela, com a tela parada e rolada, em cerca de 45 telas e janelas. O cadastro falhou e foi corrigido. O teste `apps/web/src/safe-area.test.ts` protege a regra. **Falta conferir num celular de verdade.**

- **Cabeçalho preso:** `#root` usa `min-height`, nunca `height`. Com altura fixa, o cabeçalho some depois da primeira tela de rolagem.

## 4. Botão voltar e barra de botões

Pedido do dono em 23/12/2026. Antes, nenhuma janela conhecia o botão voltar: ele trocava a tela por trás dela e, no Início, não fazia nada.

- **Voltar fecha a janela de cima** e só depois troca de tela. Vale para folhas, telas completas do Mundo e do Conflito, popups do mapa, mini jogos, criação de posts, stories e telas internas (Biblioteca, Missões, provas).
- **Voltar também cancela** o modo de colocar, mover ou escolher lote, no Mundo, e a marcha, no Conflito.
- **Com algo a perder, pergunta antes:** partida em andamento e publicação não enviada.
- **No Início do app Android**, o primeiro toque avisa "Toque em voltar de novo para sair" e o segundo guarda o app, sem encerrar a sessão.
- **Tela aberta direto por um aviso** volta para o Início.
- O gesto do Android, o voltar do navegador e o do app instalado no iPhone seguem a mesma regra.
- **Atalho que abre uma janela** (`/jogos#radar`) é lido com `takeHash()`, que o apaga do endereço. Se ele ficar lá, fechar a janela a abre de novo.
- **Barra de botões do Android:** os stories e o editor de texto da foto agora terminam acima dela.

**Janela nova por cima da tela:** `Sheet`, `PageShell`, `Popover` e `TopBar` com função em `back` já cuidam disso. Qualquer outra chama `useBack(aberta, fechar)`, de `apps/web/src/router.ts`. Nunca use `history` direto. A regra fica em `back.ts`, com testes em `back.test.ts`.

**Validação:** navegador real, com cliques e voltar, e o botão do Android imitado. **Falta conferir num celular de verdade.** Chega com o deploy do web, sem APK novo.

## 5. Decisões tomadas na entrega (o dono pode mudar)

- A resposta escolhida no quiz fica branca por um instante antes de avançar.
- O menu de baixo é quase opaco, e não cheio: com o fundo cheio, o Chrome cortava uma faixa do mapa 3D.
- Biblioteca, Missões e Quiz Profissional ganharam a seta de voltar no cabeçalho, no lugar do botão no fim da página.
