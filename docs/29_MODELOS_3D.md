# 29 — Como adicionar modelos 3D com otimização

Guia para colocar arquivos 3D (feitos por artista, no Blender ou similar) no Mundo sem perder o desempenho do mapa, principalmente no celular e no APK. Hoje todos os modelos são feitos em código (`apps/web/src/world/models.ts`). Este documento é o plano para os modelos de artista entrarem **no lugar** dessas formas, sem mudar o resto (doc 07).

## 1. Como o Mundo desenha hoje (e o que isso exige do modelo)

| Fato do código | Consequência para um modelo novo |
|---|---|
| `modelGeometry(kind)` devolve uma `BufferGeometry` em cache (`models.ts`). | O modelo de artista precisa virar uma `BufferGeometry` com o mesmo formato. |
| Cada peça tem **cor por vértice** (atributo `color`), sem UV nem textura. Todas usam **um único material**. | O modelo precisa ter só cores chapadas, assadas nos vértices. Sem textura. |
| `scene.ts` junta (`mergeGeometries`) todos os objetos de um bloco de 8×8 lotes em **uma malha**. | O bairro todo sai em cerca de 25 chamadas de desenho. Um modelo com material próprio quebraria isso. |
| Medidas em **lotes**: 1 unidade = 1 lote. A origem é o canto do espaço ocupado e `y = 0` é o chão. | O modelo precisa ser exportado na escala e na origem certas (seção 3). |
| O Mundo só redesenha quando algo muda. | Não coloque animação contínua no modelo. |

Regra de ouro: **um modelo de artista precisa se comportar como as formas atuais**. Assim ele entra no merge por bloco e custa quase nada para desenhar.

## 2. Orçamento por modelo

Limites para manter o mapa fluido num celular médio.

| Tipo de modelo | Triângulos (máx.) | Observação |
|---|---|---|
| Casa, loja, árvore, poste | 150 a 400 | Aparecem às centenas. Árvores e postes, o mais enxuto possível. |
| Prédio comum (escola, museu, fábrica) | 600 a 1.500 | |
| Prédio de destaque (palácio, congresso) | até 3.000 | Poucas cópias no mapa. |

- **Orçamento do bairro:** alvo de até **150 mil triângulos** visíveis ao mesmo tempo. A conta é o triângulo do modelo × quantas cópias aparecem.
- **Sem textura.** Pinte por cor de vértice ou por material de cor sólida no Blender. Nada de PNG de textura, normal map ou PBR.
- **Sem partes invisíveis:** apague faces que ficam por baixo, coladas ao chão ou dentro de outras peças.
- **Sem luz, câmera ou animação** no arquivo. A luz e a câmera são da cena.

## 3. Como exportar do Blender

1. **Escala:** 1 lote = 1 unidade do Blender. Um prédio 2×2 mede 2×2 de base.
2. **Origem:** no canto do espaço ocupado, base em `y = 0`. O eixo para cima é **Y** (marque *+Y Up* na exportação).
3. **Orientação:** a frente do modelo olha para o lado que as formas atuais usam. Confira com um prédio existente e mantenha a mesma regra. O sistema gira o modelo em passos de 90°, em volta do centro.
4. **Aplique as transformações** (*Ctrl+A → All Transforms*) e junte as peças do mesmo modelo num único objeto.
5. **Cores:** use um material por cor (poucos, de cores sólidas). O carregador converte em cor de vértice.
6. **Formato:** **glTF binário (`.glb`)**, com *Apply Modifiers* ligado e sem *Lights*, *Cameras* e *Animation*.
7. **Compressão (obrigatória antes de entrar no repositório):**

```bash
npx @gltf-transform/cli optimize modelo.glb modelo.min.glb \
  --compress meshopt --texture-compress false
```

   A compressão **meshopt** reduz o arquivo e é leve para decodificar no celular. Se o modelo tiver textura (não deveria), use WebP e `--texture-size 512`.

8. **Tamanho:** alvo de menos de **30 KB por modelo** e menos de **400 KB** para o pacote todo de modelos do primeiro bairro.

## 4. Onde colocar os arquivos

```
apps/web/src/world/assets/            modelos .glb comprimidos (entram no bundle do Mundo)
apps/web/src/world/models-glb.ts      carregador que converte .glb em BufferGeometry
```

Os `.glb` ficam em `src/`, e não em `public/`. Assim o Vite os coloca no pacote do Mundo, que já é baixado só quando o cidadão abre o mapa (lazy). **Não** coloque modelos no pacote inicial do app.

## 5. Carregador sugerido (esboço)

O carregador lê o `.glb` uma vez, converte para o formato atual (cor por vértice, sem UV) e guarda no mesmo `cache` de `modelGeometry`.

```ts
// apps/web/src/world/models-glb.ts (esboço)
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

export async function loadGlbGeometry(url: string): Promise<THREE.BufferGeometry> {
  const gltf = await loader.loadAsync(url);
  const parts: THREE.BufferGeometry[] = [];
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const mat = o.material as THREE.MeshStandardMaterial;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld); // pega escala e posição
    const flat = g.index ? g.toNonIndexed() : g;               // sombreamento facetado
    flat.deleteAttribute('uv');
    flat.computeVertexNormals();
    const n = flat.getAttribute('position').count;
    const rgb = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) rgb.set([mat.color.r, mat.color.g, mat.color.b], i * 3);
    flat.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    parts.push(flat);
  });
  const geo = mergeGeometries(parts, false);
  if (!geo) throw new Error('modelo vazio');
  return geo;
}
```

Para entrar no mapa:

1. Em `models.ts`, `modelGeometry(kind)` passa a consultar primeiro um mapa `GLB_MODELS: Record<string, BufferGeometry>`. Se existir um `.glb` para o `kind`, usa; senão, usa a forma em código. Cada prédio migra sozinho, sem quebrar os outros.
2. O Mundo carrega todos os `.glb` **antes** do primeiro desenho (`await Promise.all`), mostrando o indicador de carregamento que já existe. Quem falhar cai na forma em código.
3. As funções `footprint`, `worldKind` e as regras de posicionamento (`packages/shared/src/world.ts`) **não mudam**. O tamanho em lotes de cada `kind` continua sendo o do catálogo.

## 6. Boas práticas para manter o desempenho

- **Mantenha o merge por bloco.** Nunca crie um `Mesh` por objeto do mapa. Isso trocaria 25 desenhos por centenas.
- **Um único material.** Se um modelo precisar de transparência (vidro), faça uma segunda malha separada, de poucos triângulos. Não use transparência no merge principal.
- **Mais de ~200 cópias iguais** (árvores, postes, casas): considere `InstancedMesh`, com uma geometria compartilhada e uma matriz por cópia. Só vale para esses casos. Para o resto, o merge por bloco é melhor.
- **LOD simples:** na visão mais afastada, use uma versão mais simples do modelo. Só faça se o orçamento do bairro estourar.
- **Sombras:** só o "sol" projeta sombra. Modelos pequenos (flores, postes) não precisam receber sombra.
- **Descarte:** ao trocar um modelo, chame `geometry.dispose()`, como `scene.ts` já faz nos blocos.
- **Pixel ratio:** o limite atual é 2 (`setPixelRatio(Math.min(devicePixelRatio, 2))`). Em aparelho fraco, 1,5 já resolve.

## 7. Roteiro de entrada (um prédio por vez)

1. O artista entrega o `.glb` na escala e na origem desta página, já comprimido.
2. Coloque em `apps/web/src/world/assets/` e registre no `GLB_MODELS` (seção 5).
3. Rode `pnpm --filter @nd/web build` e veja o tamanho do pacote do Mundo.
4. Abra o Mundo no navegador (WebGL: `--use-gl=angle --use-angle=swiftshader`) e confira:
   - o modelo no lugar certo, sem flutuar nem afundar;
   - os giros de 90° (editor);
   - o zoom máximo e mínimo.
5. Meça o desempenho no celular: use o contador de quadros e as chamadas de desenho (`renderer.info.render.calls`). O alvo é **abaixo de 60 chamadas** no bairro piloto e **30 FPS ou mais** num celular médio.
6. Registre o modelo no `docs/09` e a data no doc 07.

## 8. O que não fazer

- Texturas grandes, normal maps, materiais PBR, reflexos ou luzes no arquivo.
- Modelos de jogos ou bancos pagos sem licença. A regra do projeto é **arte original** (CLAUDE.md, seção 5). Guarde a licença ou a autoria junto de cada modelo.
- Subir `.blend` e arquivos de trabalho no repositório. Só entram os `.glb` finais.
- Mudar o tamanho em lotes de um prédio por causa do modelo novo. O catálogo e as regras de posicionamento valem para o cliente e o servidor.

## 9. Pendências

- Criar `models-glb.ts` e o `GLB_MODELS` (esboço na seção 5). Hoje **não existe** carregador de glTF no código.
- Escolher o primeiro prédio piloto (sugestão: o Palácio, que tem poucas cópias).
- Definir com o artista a paleta de cores, para manter o estilo cartoon flat.
