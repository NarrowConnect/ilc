# 30 — Integrar o modelo 3D dos guardinhas no modo Conflito

Guia para colocar o modelo 3D dos **guardinhas** (criado pelo dono) no modo de jogo **Conflito** (sistema militar no doc 08, Fase 7). Complementa o doc 29 (modelos 3D de artista). Aqui o foco é **uma miniatura repetida muitas vezes**, que é o caso do mapa de guerra.

> **Entregue em 2026-12-23.** O dono enviou o `clone_commander.blend` e as miniaturas geradas dele já estão no mapa. Como ficou está na seção 0. As seções 1 a 11 são o guia original, escrito antes do modelo chegar; onde houver diferença, vale a seção 0.

## 0. Como ficou

![Patentes, poses e tropas no mapa](assets/conflito/tropas.png)

| Variação       | Quando aparece                                   | O que muda                                          |
| -------------- | ------------------------------------------------ | --------------------------------------------------- |
| **Recruta**    | Pilha sem estrela de veterania                   | Armadura simples                                    |
| **Veterano**   | Pilha com pelo menos uma estrela                 | Ombreiras, faixa dourada no capacete, sol no peito  |
| **Comandante** | Pilha com alguma divisão que **você** comanda    | Capa, crista dourada e tudo do veterano             |
| **Busto**      | Escotilha da motorizada, mecanizada e blindada   | Só cabeça, peito e ombreiras                        |

Cada patente tem três poses: **parado**, **marcha** e **combate**. A cor da nação vai no que era azul no original (casco, peito, ombreiras, joelhos e capa).

**Otimização.** O original tem mais de 200 peças e passa de 200 mil triângulos com os modificadores. Cada peça da armadura vira a própria casca convexa, com poucos triângulos, e as proporções ficam de miniatura (cabeça maior, pernas mais curtas). Resultado: de 1.046 a 1.300 triângulos por miniatura, num arquivo único de 180 KB que só baixa ao abrir o Conflito. É mais que os 100 a 300 previstos na seção 2: com o desenho por instância e poucas dezenas de pilhas no mapa, o detalhe compensa. **Falta medir num celular de verdade.** Se pesar, baixe os números da tabela `PARTS`.

**Capacete próprio.** O capacete do original (visor em T, dois respiros e antena) é o dos clone troopers de Star Wars, e a regra do projeto é arte original. As miniaturas usam um visor em faixa, sem respiros nem antena. O `.blend` original não está no repositório: **o dono precisa guardá-lo**, porque o script depende dele.

**Gerar de novo:**

```bash
pip install bpy
python -I scripts/modelos/tropas.py clone_commander.blend apps/web/src/conflict/assets/tropas.glb
```

No script: `PARTS` define peças, triângulos, cores e patentes; `POSES`, a posição de mãos, pés e capa. No jogo: `soldier.ts` carrega, `pieces.ts` monta os veículos e `war-scene.ts` escolhe patente e pose. Sem rede, o mapa mostra só as plaquinhas e tenta de novo na próxima atualização.

## 1. Onde o guardinha entra (doc 08)

O doc 08 define o mapa de guerra com **uma miniatura por tipo de divisão** (infantaria, motorizada, mecanizada, blindada), um selo de veterania e uma barra de integridade, e manda repetir as peças **por instância** (uma geometria para muitas peças). O guardinha entra como a **miniatura de infantaria** (ou da guarda de fronteira e de base).

Regras do doc 08 que valem para o modelo:

- O comandante gerencia **divisões de contingentes simulados**. Nenhum jogador representa um soldado. Então o guardinha é uma **peça de mapa**, não um avatar.
- O mapa usa o mesmo motor do Mundo (three.js), em estilo cartoon flat.
- O padrão de interação é o do Mundo: tocar abre o **popup** com as ordens, e a opção abre a **tela completa** (detalhe da divisão).

## 2. Como o modelo precisa ser entregue

Siga o doc 29 (seção 3) e acrescente estas regras, porque a peça se repete centenas de vezes:

| Item                | Regra                                                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Formato             | `.glb` comprimido com meshopt, **sem textura**, só cor sólida por material.                                                     |
| Triângulos          | **100 a 300** por guardinha. Se o mapa mostrar 200 peças, são até 60 mil triângulos.                                            |
| Escala              | O guardinha mede cerca de **0,6 a 0,8 de altura** em unidades do mapa (1 unidade = 1 lote do Mundo). Combine com o dono.        |
| Origem              | No centro do pé, em `y = 0`, para a peça "pisar" na província.                                                                 |
| Frente              | O guardinha olha para **+Z**. A rotação da peça vira para o destino da ordem.                                                   |
| Partes separadas    | Só se precisar: o corpo e o **escudo ou a bandeira** em objetos à parte, para pintar na cor da nação (seção 4). O resto é um só. |
| Sem esqueleto       | Pose parada, sem animação. Movimento é deslocar a peça no mapa (seção 6).                                                       |
| Arte original       | Guarde a autoria. A regra do projeto é arte original (CLAUDE.md, seção 5).                                                      |

Se o dono quiser mais de uma pose (parado, marchando, em combate), entregue **um `.glb` por pose**, cada um com poucos triângulos. Não use animação por esqueleto no mapa.

## 3. Onde colocar os arquivos

```
apps/web/src/conflict/assets/guarda.glb       o modelo final, já comprimido
apps/web/src/conflict/models-glb.ts           carregador (o mesmo do doc 29, seção 5)
apps/web/src/conflict/war-scene.ts            cena do mapa de guerra (Fase 7)
```

O código do mapa de guerra fica num **pacote separado e carregado sob demanda** (`lazy`), como o Mundo. Quem não abre a aba Conflito não baixa o modelo.

## 4. Pintar na cor da nação (sem criar um modelo por nação)

O doc 08 pede que as províncias e as peças mostrem a cor da nação. Para não multiplicar modelos:

1. No Blender, pinte o **escudo ou a bandeira** em branco, num material separado chamado `team`.
2. O carregador separa as faces desse material numa geometria à parte (`guarda-team`).
3. O corpo (`guarda-body`) tem as cores fixas do modelo.
4. Cada nação tem **dois** `InstancedMesh`: corpo (cor fixa) e equipe (cor da nação via `setColorAt`).

Assim, 6 nações usam o mesmo `.glb`. A cor da nação vem do dado do servidor (nação dona da divisão), nunca do cliente.

## 5. Desenhar muitos guardinhas: `InstancedMesh`

Diferente dos prédios do Mundo (que viram um bloco único), as peças de divisão **se movem** e mudam de cor. Por isso usam `InstancedMesh`:

```ts
// apps/web/src/conflict/war-scene.ts (esboço)
const body = new THREE.InstancedMesh(guardaBody, material, MAX_PECAS);
const team = new THREE.InstancedMesh(guardaTeam, material, MAX_PECAS);
const m = new THREE.Matrix4();
const c = new THREE.Color();

function place(i: number, x: number, z: number, rotY: number, nationHex: string) {
  m.compose(
    new THREE.Vector3(x, 0, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY),
    new THREE.Vector3(1, 1, 1),
  );
  body.setMatrixAt(i, m);
  team.setMatrixAt(i, m);
  team.setColorAt(i, c.set(nationHex));
}
// depois de colocar todas: body.count = team.count = n; atualizar instanceMatrix e instanceColor.
```

- `MAX_PECAS` fixo (por exemplo 400). Só atualize `instanceMatrix.needsUpdate = true` quando algo mudar, como o Mundo faz (redesenha só quando muda).
- **Um único material** compartilhado, igual ao do Mundo (`MeshLambertMaterial` com cor por vértice e `flatShading`).
- Selo de veterania e barra de integridade: **sprites ou um `InstancedMesh` de planos**, separados do guardinha. Não alteram o modelo.

## 6. Movimento e ordens (o servidor manda)

- O servidor guarda a **tarefa** da divisão (início, fim previsto, destino), como no doc 08, seção 1. O cliente só **interpola** a posição da peça entre a origem e o destino, de acordo com o horário do servidor.
- O cliente **nunca** decide resultado de batalha nem posição final. Ele desenha o que o servidor disse.
- Sem animação por esqueleto: a "marcha" é deslizar a peça, com um leve balanço vertical simples (`y = abs(sin(t)) * 0.03`), só quando a peça se move e a aba está visível.
- Parar de redesenhar quando a aba fica oculta (economiza a bateria do celular).

## 7. Nível de detalhe

- **Zoom perto:** modelo completo (100 a 300 triângulos) com escudo.
- **Zoom longe:** troque por uma peça simples (um cone colorido ou um disco com a cor da nação). Só faça se o mapa passar de cerca de 300 peças visíveis (doc 08: "o detalhe diminui conforme o zoom").
- Agrupe as peças de uma mesma província em **uma pilha** (um guardinha com um número) quando houver muitas, em vez de desenhar todas.

## 8. Roteiro de entrada

1. O dono entrega o `.glb` do guardinha na escala, origem e frente da seção 2.
2. Comprimir: `npx @gltf-transform/cli optimize guarda.glb guarda.min.glb --compress meshopt --texture-compress false`.
3. Colocar em `apps/web/src/conflict/assets/` e criar o carregador (doc 29, seção 5), separando o material `team`.
4. Criar uma **página de teste** (rota só para admin) que mostra 200 guardinhas em fila, em 3 cores de nação. Serve para ver tamanho, frente, cor e desempenho antes do mapa de guerra existir.
5. Conferir no navegador (WebGL: `--use-gl=angle --use-angle=swiftshader`) e no celular: **menos de 20 chamadas de desenho** nessa página, 30 FPS ou mais num celular médio.
6. Só depois ligar às divisões reais, na Fase 7.
7. Registrar no `docs/09` e marcar a data no doc 08.

## 9. O que preciso do dono

- O arquivo do modelo (`.glb`, ou o `.blend` para eu conferir a escala e os materiais).
- A **altura desejada** em relação a um prédio do Mundo, para não ficar gigante.
- Se o guardinha é a **infantaria**, a **guarda de base** ou ambos.
- Se haverá **mais de uma pose** (parado, marchando, em combate).
- Se a cor da nação vai no **escudo**, na **bandeira** ou no **uniforme todo**.

## 10. O que não fazer

- Esqueleto, animação por osso, texturas ou luzes dentro do `.glb`.
- Um `Mesh` por guardinha. Use `InstancedMesh`.
- Um modelo diferente para cada nação. Use a cor por instância.
- Deixar o cliente calcular combate, posição final ou território. Quem manda é o servidor (CLAUDE.md, regra 2).
- Colocar o `.glb` no pacote inicial do app. Ele fica no pacote do Conflito.

## 11. Pendências

- O dono enviar o modelo e responder à seção 9.
- Criar o carregador, a página de teste de admin e a cena do mapa de guerra. **Nada disso foi feito.**
- A Fase 7 (sistema militar) ainda não começou. O modelo entra no mapa só quando ela começar.
