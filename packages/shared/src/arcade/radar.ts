import { BadPlay, clampScore, isInt, moveList, pick, roll, type ArcadeGame, type Rand } from './base.js';

/** Vigia do Radar (militar): conferir sinal, rota e velocidade e identificar cada ponto. Não há disparo. */
export const RADAR = { contacts: 10, speed: 600, height: 3000 };
export const RADAR_KINDS = ['Amigo', 'Civil', 'Desconhecido'] as const;
export interface RadarContact {
  /** O que diz ser: 0 amigo, 1 civil, 2 não responde. */
  says: number;
  /** Senha que informou, quando diz ser amigo. */
  code: number | null;
  speed: number;
  height: number;
  /** Voa dentro do corredor azul. */
  inside: boolean;
  /** Posição na tela, em milésimos do raio, e rumo (passo por segundo, em milésimos). */
  x: number;
  y: number;
  dx: number;
  dy: number;
  /** Senha que vale na hora deste contato, quando ela troca no meio do turno. */
  today?: number;
}
export interface RadarPublic {
  code: number;
  /** A altura entra na regra do nível 3 em diante. */
  heights: boolean;
  /** Direção do corredor (vetor em milésimos) e sua distância do centro. */
  lane: { ux: number; uy: number; off: number; half: number };
  contacts: RadarContact[];
}
export const radarCode = (p: RadarPublic, c: RadarContact) => c.today ?? p.code;
/** 0 amigo, 1 civil, 2 desconhecido. */
export function radarAnswer(p: RadarPublic, c: RadarContact): number {
  if (c.says === 0) return c.code === radarCode(p, c) ? 0 : 2;
  if (c.says === 1)
    return c.inside && c.speed <= RADAR.speed && (!p.heights || c.height >= RADAR.height) ? 1 : 2;
  return 2;
}
/** O que entrega um falso civil ou amigo; vazio quando está tudo certo. */
export function radarWhy(p: RadarPublic, c: RadarContact): string {
  if (radarAnswer(p, c) !== 2) return c.says ? 'Rota e velocidade de civil' : 'A senha confere';
  if (c.says === 2) return 'Não respondeu ao chamado';
  if (c.says === 0) return `A senha agora é ${radarCode(p, c)}`;
  if (!c.inside) return 'Civil não sai do corredor azul';
  if (c.speed > RADAR.speed) return `Civil voa até ${RADAR.speed} km/h`;
  return `Civil voa acima de ${RADAR.height} m`;
}
const LANES: [number, number][] = [
  [1000, 0],
  [866, 500],
  [866, -500],
  [500, 866],
  [500, -866],
];
function contact(r: Rand, p: Omit<RadarPublic, 'contacts'>, want: number): RadarContact {
  const wrong = want === 2;
  // O falso civil é o caso mais comum; quem não responde é o mais fácil.
  const says = wrong ? pick(r, [0, 0, 1, 1, 1, 2]) : want;
  const flaw = wrong && says === 1 ? roll(r, p.heights ? 3 : 2) : -1;
  const inside = says === 1 ? flaw !== 0 : r() < 0.4;
  const speed =
    flaw === 1 ? 640 + roll(r, 30) * 10 : (says === 1 ? 380 : 420) + roll(r, says === 1 ? 22 : 45) * 10;
  const height = flaw === 2 ? 800 + roll(r, 18) * 100 : 3200 + roll(r, 60) * 100;
  let code: number | null = null;
  if (says === 0) {
    code = p.code;
    // Senha trocada é parecida, para obrigar a ler.
    if (wrong)
      code = pick(r, [(p.code % 10) * 10 + Math.floor(p.code / 10), p.code + 10, p.code + 1, p.code - 1]);
    if (wrong && (code === p.code || code < 10)) code = p.code + 2;
  }
  const { ux, uy, off, half } = p.lane;
  const side = inside
    ? off + roll(r, half) - half / 2
    : off + (off > 0 ? -1 : 1) * (half + 170 + roll(r, 330));
  const along = roll(r, 700) - 350;
  const way = r() < 0.5 ? 1 : -1;
  return {
    says,
    code,
    speed,
    height,
    inside,
    x: Math.round((ux * along - uy * side) / 1000),
    y: Math.round((uy * along + ux * side) / 1000),
    // Sempre paralelo ao corredor: quem está fora não entra durante a leitura.
    dx: Math.round((ux * way * speed) / 25_000),
    dy: Math.round((uy * way * speed) / 25_000),
  };
}

/** Toques: a resposta de cada contato, em ordem. */
export const radar: ArcadeGame<RadarPublic, null> = {
  id: 'radar',
  title: 'Vigia do Radar',
  building: 'academia',
  career: 'militar',
  grade: 3,
  minSeconds: 8,
  maxSeconds: 80,
  setup(r, level) {
    const [ux, uy] = pick(r, LANES);
    const base = {
      code: 21 + roll(r, 60),
      heights: level >= 3,
      lane: { ux, uy, off: (r() < 0.5 ? -1 : 1) * (120 + roll(r, 120)), half: 170 },
    };
    const kinds = [0, 0, 0, 1, 1, 1, 2, 2, 2, 2];
    if (level >= 4) kinds.push(0, 1);
    if (level === 5) kinds.push(2, 2);
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = roll(r, i + 1);
      [kinds[i], kinds[j]] = [kinds[j]!, kinds[i]!];
    }
    // Do nível 4 em diante, a senha troca na metade do turno.
    const later = 21 + ((base.code - 21 + 7 + roll(r, 40)) % 60);
    const contacts = kinds.map((k, i) => {
      if (level < 4 || i < kinds.length / 2) return contact(r, base, k);
      return { ...contact(r, { ...base, code: later }, k), today: later };
    });
    return { pub: { ...base, contacts }, secret: null };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, pub.contacts.length);
    let hits = 0;
    list.forEach((m, i) => {
      if (!isInt(m, 0, 2)) throw new BadPlay('resposta inválida');
      if (m === radarAnswer(pub, pub.contacts[i]!)) hits++;
    });
    return {
      score: clampScore((hits / pub.contacts.length) * 100),
      playMs: list.length * 700,
      summary: { hits, total: pub.contacts.length },
    };
  },
};
