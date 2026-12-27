import type { TechSpot } from '@nd/shared';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { C, Mb } from './models';
import { techModel, techSign, type TechMover } from './tech-models';
import { orbital, satelite, semaforo } from './tech-parts';

/** Peça de pesquisa no mapa: pronta ou ainda com a placa de pesquisa em andamento. */
export interface TechMark extends TechSpot {
  done: boolean;
}

/** Segundos para o satélite ou a estação cruzar o céu. */
const PASS = 70;

/**
 * As pesquisas no mapa (doc 53, etapa 4). O que fica parado vira uma malha só; o que se mexe tem a sua.
 * É só cenário: nada aqui ocupa lote nem muda o jogo.
 */
export class WorldTechs {
  readonly group = new THREE.Group();
  /** Malha parada, para o toque acertar o telhado das peças. */
  still: THREE.Mesh | null = null;
  private cells = new Map<string, string>();
  private movers: { id: string; o: THREE.Mesh; at: THREE.Vector3; move: TechMover['move'] }[] = [];
  private sky: THREE.Mesh[] = [];
  private done = new Set<string>();

  constructor(private material: THREE.Material) {}

  /** Pesquisa cujas partes que se mexem ficam escondidas: outra peça do mapa ocupa o lugar delas. */
  private hidden: string | null = null;
  hideMovers(id: string | null) {
    this.hidden = id;
    this.applyHidden();
  }
  private applyHidden() {
    for (const m of this.movers) m.o.visible = m.id !== this.hidden;
  }

  at(x: number, y: number) {
    return this.cells.get(`${x},${y}`) ?? null;
  }
  has(id: string) {
    return this.done.has(id);
  }

  /** `roads`: máscara de cada trecho de rua, para os semáforos e os canteiros. */
  set(marks: TechMark[], roads: Map<string, number>) {
    this.clear();
    this.done = new Set(marks.filter((m) => m.done).map((m) => m.id));
    const parts: THREE.BufferGeometry[] = [];
    for (const m of marks) {
      for (let x = m.x; x < m.x + m.w; x++)
        for (let y = m.y; y < m.y + m.h; y++) this.cells.set(`${x},${y}`, m.id);
      const model = m.done ? techModel(m.id) : null;
      if (m.done && !model) continue;
      parts.push((model ? model.still.clone() : techSign(m.w, m.h)).translate(m.x, 0, m.y));
      for (const v of model?.movers ?? []) {
        const o = new THREE.Mesh(v.geo, this.material);
        o.castShadow = true;
        this.group.add(o);
        this.movers.push({
          id: m.id,
          o,
          at: new THREE.Vector3(m.x + v.at[0], v.at[1], m.y + v.at[2]),
          move: v.move,
        });
      }
    }
    const street = this.streets(roads);
    if (street) parts.push(street);
    const geo = parts.length ? mergeGeometries(parts, false) : null;
    for (const p of parts) p.dispose();
    if (geo) {
      this.still = new THREE.Mesh(geo, this.material);
      this.still.castShadow = true;
      this.still.receiveShadow = true;
      this.group.add(this.still);
    }
    if (this.done.has('satelites')) this.addSky(satelite(), 1.5);
    if (this.done.has('estacao_orbital')) this.addSky(orbital(), 1.7);
    this.applyHidden();
    this.update(0, 0);
  }

  /** Rodovias modernas põe canteiros nas retas; Cidades inteligentes, semáforos nos cruzamentos. */
  private streets(roads: Map<string, number>): THREE.BufferGeometry | null {
    const [green, lights] = [this.done.has('rodovias_modernas'), this.done.has('cidades_inteligentes')];
    if (!green && !lights) return null;
    const m = new Mb();
    const post = lights ? semaforo().scale(0.62, 0.62, 0.62) : null;
    let any = false;
    for (const [k, mask] of roads) {
      const [x, y] = k.split(',').map(Number) as [number, number];
      if (green && (mask === 5 || mask === 10)) {
        any = true;
        const alongZ = mask === 5;
        m.box(alongZ ? 0.07 : 1, 0.05, alongZ ? 1 : 0.07, C.leafDark, x + 0.5, 0.03, y + 0.5);
        if ((alongZ ? y : x) % 2) m.ball(0.05, C.leaf, x + 0.5, 0.09, y + 0.5);
      }
      if (post && mask === 15) {
        any = true;
        m.piece(post.clone().translate(x + 0.09, 0.05, y + 0.91));
        m.piece(
          post
            .clone()
            .rotateY(Math.PI / 2)
            .translate(x + 0.91, 0.05, y + 0.09),
        );
      }
    }
    return any ? m.build() : null;
  }

  private addSky(geo: THREE.BufferGeometry, s: number) {
    const o = new THREE.Mesh(geo, this.material);
    o.scale.setScalar(s);
    o.visible = false;
    this.group.add(o);
    this.sky.push(o);
  }

  /** `target`: centro da vista, para a estação cruzar o pedaço de céu que a pessoa está olhando. */
  update(t: number, night: number, target?: THREE.Vector3) {
    for (const m of this.movers) {
      m.o.position.copy(m.at);
      m.move(m.o, t);
    }
    this.sky.forEach((o, i) => {
      // Um passa, depois o outro, com um tempo de céu vazio entre eles.
      const u = (t / PASS + i * 0.5) % 1;
      o.visible = night > 0.4 && !!target && u < 0.35;
      if (!o.visible || !target) return;
      const d = (u / 0.35 - 0.5) * 44;
      o.position.set(target.x + d, 9, target.z - d * 0.35 + (i ? 4 : -4));
      o.rotation.set(0.35, t * 0.15, 0.25);
    });
  }

  private clear() {
    this.cells.clear();
    if (this.still) {
      this.group.remove(this.still);
      this.still.geometry.dispose();
      this.still = null;
    }
    // As geometrias das partes que se mexem ficam no cache dos modelos.
    for (const m of this.movers) this.group.remove(m.o);
    this.movers = [];
    for (const o of this.sky) {
      this.group.remove(o);
      o.geometry.dispose();
    }
    this.sky = [];
  }
  dispose() {
    this.clear();
  }
}
