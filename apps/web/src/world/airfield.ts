import * as THREE from 'three';
import { fleetOf, type Aircraft } from './aircraft';
import { AIR, gatesOf } from './city-models';
import { hullOf } from './harbor-models';

export interface MapFlight {
  id: string;
  country: string;
}

/** Quanto dura a saída: ré, corrida na pista e subida. */
const LEAVE = 13;
const ease = (u: number) => u * u * (3 - 2 * u);
const clamp = (u: number) => Math.max(0, Math.min(1, u));

interface Parked {
  mesh: THREE.Mesh;
  gate: number;
  model: Aircraft;
  /** Começo da decolagem, em segundos; null enquanto o pedido espera. −1: no próximo quadro. */
  leaving: number | null;
}

/**
 * Aviões do aeroporto (doc 53, etapa 7): um parado por pedido aberto. Quando o pedido é enviado, ou o prazo
 * acaba, o avião corre na pista e vai embora. O modelo muda com o nível do aeroporto (doc 57). Só cenário: a carga está na tela do Aeroporto.
 */
export class Airfield {
  readonly group = new THREE.Group();
  private planes = new Map<string, Parked>();
  private level = 0;
  private at: { x: number; y: number } | null = null;

  constructor(private material: THREE.Material) {}

  get meshes() {
    return [...this.planes.values()].filter((p) => p.leaving === null).map((p) => p.mesh);
  }
  get door() {
    return this.at && { x: this.at.x + 12, y: this.at.y + 1 };
  }

  /** `site`: onde está o aeroporto pronto. Devolve se algo mudou. */
  set(site: { x: number; y: number } | null, level: number, flights: MapFlight[]): boolean {
    let changed = false;
    if (this.at?.x !== site?.x || this.at?.y !== site?.y || this.level !== level) {
      this.clear();
      this.at = site && { x: site.x, y: site.y };
      this.level = level;
      changed = true;
    }
    if (!site) return changed;
    this.group.position.set(site.x, 0, site.y);
    const open = new Set(flights.map((f) => f.id));
    for (const [id, p] of this.planes)
      if (p.leaving === null && !open.has(id)) {
        p.leaving = -1;
        // A sombra do mapa fica parada: sem isto, ela continuaria no pátio.
        p.mesh.castShadow = false;
        changed = true;
      }
    for (const f of flights) {
      if (this.planes.has(f.id)) continue;
      const used = new Set([...this.planes.values()].map((p) => p.gate));
      const gate = gatesOf(level).findIndex((_, i) => !used.has(i));
      if (gate < 0) continue;
      const fleet = fleetOf(level);
      const model = fleet[gate % fleet.length]!;
      const mesh = new THREE.Mesh(
        model.build(hullOf(f.country)).build().scale(model.scale, model.scale, model.scale),
        this.material,
      );
      mesh.castShadow = true;
      this.group.add(mesh);
      this.planes.set(f.id, { mesh, gate, model, leaving: null });
      this.park(mesh, gate, model);
      changed = true;
    }
    return changed;
  }

  private park(o: THREE.Mesh, gate: number, model: Aircraft) {
    o.position.set(gatesOf(this.level)[gate]!, model.y * model.scale + 0.035, AIR.apronZ + 0.2);
    o.rotation.set(0, Math.PI / 2, 0);
  }

  /** Modo economia: ninguém anima, então quem está de saída some logo. Devolve se tirou algum. */
  settle(): boolean {
    const gone = [...this.planes].filter(([, p]) => p.leaving !== null);
    for (const [id, p] of gone) this.remove(id, p);
    return gone.length > 0;
  }

  private remove(id: string, p: Parked) {
    this.group.remove(p.mesh);
    p.mesh.geometry.dispose();
    this.planes.delete(id);
  }

  update(t: number) {
    for (const [id, p] of this.planes) {
      if (p.leaving === null) continue;
      if (p.leaving < 0) {
        // Um de cada vez: quem sai junto espera a pista.
        const last = Math.max(...[...this.planes.values()].map((x) => x.leaving ?? -1));
        p.leaving = Math.max(t, last < 0 ? t : last + 5);
      }
      const s = t - p.leaving;
      if (s >= LEAVE) {
        this.remove(id, p);
        continue;
      }
      const o = p.mesh;
      const ground = p.model.y * p.model.scale + 0.05;
      const x0 = gatesOf(this.level)[p.gate]!;
      // Ré até a pista, já virando o nariz para a cabeceira, e a corrida até sair do mapa.
      const back = ease(clamp(s / 4));
      const run = clamp((s - 4.6) / (LEAVE - 4.6));
      const up = ease(clamp((run - 0.38) / 0.62));
      o.position.set(
        x0 + run * run * 46,
        ground + up * 9,
        AIR.apronZ + 0.2 + (AIR.runway[0] - AIR.apronZ - 0.2) * back,
      );
      o.rotation.set(0, (Math.PI / 2) * (1 - back), 0.3 * clamp((run - 0.34) / 0.12) * (1 - up * 0.4));
    }
  }

  private clear() {
    for (const p of this.planes.values()) {
      this.group.remove(p.mesh);
      p.mesh.geometry.dispose();
    }
    this.planes.clear();
  }
  dispose() {
    this.clear();
  }
}
