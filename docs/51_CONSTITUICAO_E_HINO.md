# 51. Constituição para ler e hino

Pedidos do dono em 27/12/2026: um lugar na aba Governo para ler a Constituição e se preparar para o quiz; o hino enviado por ele na entrada e em Governo; e 15 segundos dele na promoção.

![Entrada com o hino, lista de assuntos e leitura](assets/ux/constituicao-e-hino.jpg)

## 1. Constituição

- **Onde:** Governo → Constituição (`/governo#constituicao`). O Quiz Constitucional tem o botão "Ler a Constituição antes", e a leitura termina com o botão do quiz.
- **O que é:** um resumo por assunto, em oito partes, em `screens/constitution-text.ts`. Saiu só do que o projeto já aprovou (doc 01). Artigo só aparece quando a fonte o cita: 10, 11, 39 a 41, 93 e 94.
- **Não é o texto oficial.** A Constituição de 31 páginas e 104 artigos não está no repositório nem nos arquivos do projeto. **Falta o dono enviar.** Nada foi inventado no lugar.
- **Pergunta nova no banco** do quiz precisa ter onde ser lida: o teste `constitution-text.test.ts` reclama quando falta. Pergunta criada pelo admin no jogo não passa por esse teste.
- Os valores são os de referência que o quiz pergunta. Mudar um deles na Configuração pede rever a pergunta e o texto.

## 2. Hino

| Onde | O que toca |
| --- | --- |
| Tela de entrada | O hino inteiro, uma vez |
| Governo, em todas as abas | O hino, mais baixo, para ler por cima |
| Promoção, nas carreiras e no Conflito | Os 15 segundos finais, com o fundo calado |

- **Arquivos:** `apps/web/src/sound/audio/hino.mp3` (1,4 MB) e `hino-promocao.mp3` (0,2 MB), sem os dados pessoais do arquivo original. Só são baixados quando vão tocar.
- **Código:** `sound/hymn.ts`; a tela usa `useAmbient('hino')` ou `useAmbient('hinoBaixo')`, e a promoção usa `useHymnCut()`.
- **Desligar:** botão de nota musical na entrada e em Governo, ou Perfil → Som → Hino. Vale só para o hino; com ele desligado, a promoção usa o som de antes.
- **Regra dos navegadores:** quando o aparelho não deixa tocar sozinho, o hino começa no primeiro toque.

## 3. Decisões tomadas na entrega (o dono pode mudar)

- O hino toca uma vez e não repete. Sair e voltar continua de onde parou.
- O trecho da promoção é o final, por ter o encerramento da música. Fechar a janela antes cala o trecho aos poucos.

## 4. Falta conferir

- Volume e trecho escolhidos com o ouvido, num celular de verdade: foram medidos, não escutados.
