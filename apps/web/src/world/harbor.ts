import { WORLD_SIZE, worldKind } from '@nd/shared';
import * as THREE from 'three';
import { berth, farol, hullOf, navio, portTrain, sea } from './harbor-models';
import type { MapFlight } from './airfield';
import { Mb } from './mb';
import { trilho } from './tech-parts';

/** O que o servidor conta do porto para o mapa (doc 53, etapa 6). */
export interface MapPort {
  open: boolean;
  /** Nível do porto e do aeroporto prontos; 0 antes do prédio. */
  level: number;
  airLevel: number;
  /** O trem liga a estação ao cais. */
  train: boolean;
  /** `fill`: quanto da carga já subiu, de 0 a 1, em quartos. */
  ships: { id: string; country: string; fill: number }[];
  /** Pedidos do aeroporto à espera de uma empresa. */
  flights: MapFlight[];
  ornaments: { objectId: string; item: string }[];
}

/** O mar encosta na ilha pelo leste, na altura do porto. */
const SEA = { z: 7, w: 8, d: 35 };
/** Linha do trem: a mesma dos trilhos da pesquisa e do cais. */
const RAIL_X = 48.3;
const ARRIVE = 14;
/** Vagas dos navios ao longo da costa, a partir do meio do porto: uma por nível. */
const BERTHS = [0, 9.2, -9.2];
const ease = (u: number) => u * u * (3 - 2 * u);

/** Mar, navios e trem do porto. Só cenário: a carga e o preço estão na tela do Porto. */
export class WorldHarbor {
  readonly group = new THREE.Group();
  ships: THREE.Mesh[] = [];
  /** Casa do porto: tocar no navio vale como tocar no prédio. */
  door: { x: number; y: number } | null = null;
  private train: THREE.Mesh | null = null;
  private arrivals = new Map<string, number>();
  private known: Set<string> | null = null;
  /** Vaga de cada navio: quem já está no cais não muda de lugar quando outro parte. */
  private slots = new Map<string, number>();
  private key = '';

  constructor(private material: THREE.Material) {}

  get running() {
    return !!this.train;
  }

  /** `site`: onde está o porto, mesmo ainda em obra. Devolve se algo mudou. */
  set(site: { x: number; y: number } | null, port: MapPort): boolean {
    const key = JSON.stringify([site, port.train, port.ships, port.level]);
    if (key === this.key) return false;
    this.key = key;
    this.clear();
    if (!site) return true;
    this.door = { x: site.x, y: site.y };
    const len = worldKind('porto')!.h;
    const still = new Mb().piece(sea(SEA.w, SEA.d).translate(WORLD_SIZE + 0.3, 0, SEA.z)).piece(
      farol()
        .build()
        .translate(WORLD_SIZE + 6.4, -0.2, SEA.z + 3),
    );
    // Os trilhos atravessam a rua entre a estação e o cais.
    if (port.train) still.piece(trilho(false).translate(RAIL_X - 0.5, 0.01, site.y - 1));
    const mid = site.y + len / 2;
    for (const off of BERTHS.slice(1, port.level))
      still.piece(
        berth()
          .build()
          .translate(WORLD_SIZE + 0.3, 0, mid + off),
      );
    this.add(still.build());
    for (const id of [...this.slots.keys()]) if (!port.ships.some((s) => s.id === id)) this.slots.delete(id);
    port.ships.forEach((s) => {
      const taken = new Set(this.slots.values());
      if (!this.slots.has(s.id))
        this.slots.set(
          s.id,
          Math.max(
            0,
            BERTHS.findIndex((_, i) => !taken.has(i)),
          ),
        );
      const o = this.add(navio(s.fill, hullOf(s.country)).build(), true);
      o.position.set(WORLD_SIZE + 1.65, -0.42, mid - 0.2 + BERTHS[this.slots.get(s.id)!]!);
      o.userData.z = o.position.z;
      o.userData.id = s.id;
      this.ships.push(o);
      // Só quem encostou com o mapa aberto faz a entrada.
      if (this.known && !this.known.has(s.id)) this.arrivals.set(s.id, -1);
    });
    this.known = new Set(port.ships.map((s) => s.id));
    if (port.train) {
      const g = portTrain();
      g.computeBoundingBox();
      // Frente em +Z, com a ponta da máquina na origem.
      this.train = this.add(g.translate(-g.boundingBox!.max.x, 0, 0).rotateY(-Math.PI / 2), true);
      this.train.userData.far = site.y + len - 0.3;
    }
    this.update(0);
    return true;
  }

  private add(geo: THREE.BufferGeometry, moves = false) {
    const o = new THREE.Mesh(geo, this.material);
    o.castShadow = true;
    o.receiveShadow = !moves;
    this.group.add(o);
    return o;
  }

  update(t: number) {
    for (const o of this.ships) {
      const id = o.userData.id as string;
      let away = 0;
      const start = this.arrivals.get(id);
      if (start !== undefined) {
        if (start < 0) this.arrivals.set(id, t);
        const u = start < 0 ? 0 : (t - start) / ARRIVE;
        if (u >= 1) this.arrivals.delete(id);
        else away = (1 - u) ** 2 * 9;
      }
      o.position.z = (o.userData.z as number) + away;
      o.position.y = -0.42 + 0.025 * Math.sin(t * 0.9);
      o.rotation.z = 0.008 * Math.sin(t * 0.7);
    }
    if (this.train) {
      // Espera na estação, vai até o cais, espera e volta de ré.
      const u = (t % 64) / 64;
      const k = u < 0.2 ? 0 : u < 0.45 ? ease((u - 0.2) / 0.25) : u < 0.7 ? 1 : ease(1 - (u - 0.7) / 0.3);
      const near = 19.4;
      this.train.position.set(RAIL_X, 0.03, near + ((this.train.userData.far as number) - near) * k);
    }
  }

  private clear() {
    for (const o of [...this.group.children] as THREE.Mesh[]) {
      this.group.remove(o);
      o.geometry.dispose();
    }
    this.ships = [];
    this.train = null;
    this.door = null;
    this.arrivals.clear();
  }
  dispose() {
    this.clear();
  }
}
