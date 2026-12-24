import {
  HOME_NATION,
  isCapital,
  isProvince,
  NATIONS,
  nationById,
  neighborsOf,
  PROVINCES,
  provinceById,
  TERRAIN,
  type NationProfile,
} from './map.js';
import { DIVISION_NAME, veterancy, type DivisionKind, type Support, type WarConfig } from './rules.js';

/**
 * Motor da guerra (doc 33): funções puras sobre um estado em memória. O servidor guarda o estado, chama
 * `warCycle` a cada ciclo e aplica as ordens. A DG e os bots passam pelas mesmas regras e pelas mesmas
 * funções de ordem. Tempos em milissegundos.
 */
export interface Division {
  id: string;
  nation: string;
  kind: DivisionKind;
  name: string;
  supports: Support[];
  /** Província onde está (na marcha e no ataque, a de origem). */
  at: string;
  status: 'treinando' | 'pronta' | 'marchando' | 'combate';
  integrity: number;
  org: number;
  xp: number;
  readyAt: number | null;
  to: string | null;
  departAt: number | null;
  arriveAt: number | null;
  battle: string | null;
  /** Militar da DG no comando; nulo = Estado-Maior (só defende). */
  commander: string | null;
  orderedAt: number;
}
export interface Round {
  n: number;
  /** Fatia da força que é do ataque, em %. */
  ratio: number;
  attack: { integrity: number; org: number; divisions: number };
  defense: { integrity: number; org: number; divisions: number; garrison: number };
}
export interface Battle {
  id: string;
  province: string;
  attacker: string;
  defender: string;
  startedAt: number;
  rounds: Round[];
}
export interface Relation {
  status: 'paz' | 'mobilizacao' | 'guerra' | 'tregua';
  /** Fim da mobilização ou da trégua. */
  until: number | null;
  aggressor: string | null;
  exhaustion: number;
}
export interface WarState {
  cycle: number;
  nextId: number;
  nations: Record<string, { material: number; reserve: number }>;
  provinces: Record<string, { owner: string; garrison: number; fort: number; fortReadyAt: number | null }>;
  divisions: Division[];
  battles: Battle[];
  relations: Record<string, Relation>;
}
export interface WarEvent {
  kind: 'guerra' | 'tregua' | 'paz' | 'batalha' | 'territorio' | 'divisao' | 'obra';
  text: string;
  province: string | null;
}
export interface FinishedBattle extends Battle {
  winner: 'ataque' | 'defesa' | 'cessar-fogo';
}
export type WarRng = () => number;

const MIN = 60_000;
const HOUR = 60 * MIN;
const round1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number) => Math.max(0, Math.min(100, n));
const pName = (id: string) => provinceById(id).name;
const nName = (id: string) => nationById(id).name;
export const relationKey = (a: string, b: string) => [a, b].sort().join('|');
export const relation = (s: WarState, a: string, b: string): Relation =>
  s.relations[relationKey(a, b)] ?? { status: 'paz', until: null, aggressor: null, exhaustion: 0 };
export const atWar = (s: WarState, a: string, b: string) => a !== b && relation(s, a, b).status === 'guerra';

export function initialWarState(cfg: WarConfig, now: number): WarState {
  const s: WarState = {
    cycle: 0,
    nextId: 1,
    nations: Object.fromEntries(NATIONS.map((n) => [n.id, { material: 200, reserve: 60 }])),
    provinces: Object.fromEntries(
      PROVINCES.map((p) => [p.id, { owner: p.nation, garrison: 100, fort: 0, fortReadyAt: null }]),
    ),
    divisions: [],
    battles: [],
    relations: {},
  };
  for (const n of NATIONS) {
    const own = PROVINCES.filter((p) => p.nation === n.id);
    // Efetivo inicial igual por território: uma divisão na capital e uma a cada duas províncias.
    const count = 1 + Math.floor(own.length / 2);
    const border = own.filter((p) => p.id !== n.capital);
    for (let i = 0; i < count; i++)
      s.divisions.push(
        makeDivision(
          s,
          n.id,
          i === 1 ? 'motorizada' : 'infantaria',
          [],
          i ? border[(i - 1) % border.length]!.id : n.capital,
          now,
        ),
      );
  }
  void cfg;
  return s;
}

function makeDivision(
  s: WarState,
  nation: string,
  kind: DivisionKind,
  supports: Support[],
  at: string,
  now: number,
): Division {
  const id = `d${s.nextId++}`;
  const n = s.divisions.filter((d) => d.nation === nation && d.kind === kind).length;
  // Numeração sem repetir entre as que existem.
  const used = new Set(s.divisions.filter((d) => d.nation === nation).map((d) => d.name));
  let k = n + 1;
  const name = () =>
    `${k}ª Divisão ${DIVISION_NAME[kind] === 'Infantaria' ? 'de Infantaria' : DIVISION_NAME[kind]}`;
  while (used.has(name())) k++;
  return {
    id,
    nation,
    kind,
    name: name(),
    supports,
    at,
    status: 'pronta',
    integrity: 100,
    org: 100,
    xp: 0,
    readyAt: null,
    to: null,
    departAt: null,
    arriveAt: null,
    battle: null,
    commander: null,
    orderedAt: now,
  };
}

// ───────────── Cálculos usados também pela tela ─────────────

export function incomePerCycle(s: WarState, cfg: WarConfig, nation: string) {
  const industry = PROVINCES.filter((p) => s.provinces[p.id]!.owner === nation).reduce(
    (a, p) => a + p.industry,
    0,
  );
  const upkeep = s.divisions
    .filter((d) => d.nation === nation && d.status !== 'treinando')
    .reduce((a, d) => a + cfg.specs[d.kind].upkeep * (d.supports.includes('logistica') ? 0.7 : 1), 0);
  return { income: round1(industry * cfg.rules.materialPerIndustry), upkeep: round1(upkeep) };
}
export const trainCost = (cfg: WarConfig, kind: DivisionKind, supports: Support[]) =>
  Math.round(cfg.specs[kind].cost * (1 + (supports.length * cfg.rules.supportCostPct) / 100));
export const marchMs = (cfg: WarConfig, d: Pick<Division, 'kind' | 'supports'>, to: string) =>
  Math.round(
    (cfg.rules.marchMinutes * MIN) /
      (cfg.specs[d.kind].mobility *
        TERRAIN[provinceById(to).terrain].speed *
        (d.supports.includes('reconhecimento') ? 1.25 : 1)),
  );

/** Províncias ligadas à capital por território próprio: só elas recebem suprimento. */
export function suppliedProvinces(s: WarState, nation: string): Set<string> {
  const cap = nationById(nation).capital;
  const seen = new Set([cap]);
  const queue = [cap];
  while (queue.length)
    for (const n of neighborsOf(queue.pop()!))
      if (!seen.has(n) && s.provinces[n]!.owner === nation) {
        seen.add(n);
        queue.push(n);
      }
  return seen;
}
const supplied = (s: WarState, d: Division, map: Set<string>) =>
  map.has(d.at) && s.nations[d.nation]!.material > 0;

function power(cfg: WarConfig, d: Division, side: 'attack' | 'defense', fed: boolean) {
  const bonus = d.supports.includes(side === 'attack' ? 'artilharia' : 'engenharia') ? 1.15 : 1;
  return (
    cfg.specs[d.kind][side] *
    (d.integrity / 100) *
    (0.4 + (0.6 * d.org) / 100) *
    (1 + 0.1 * veterancy(d.xp)) *
    bonus *
    (fed ? 1 : 0.7)
  );
}
const strongest = (list: { d: Division; p: number }[], n: number) =>
  [...list].sort((a, b) => b.p - a.p).slice(0, n);

/** Força estimada da defesa de uma província (sem sorte). */
export function defenseOf(s: WarState, cfg: WarConfig, province: string) {
  const p = s.provinces[province]!;
  const fed = suppliedProvinces(s, p.owner);
  const front = strongest(
    s.divisions
      .filter(
        (d) =>
          d.nation === p.owner &&
          d.at === province &&
          (d.status === 'pronta' || d.status === 'combate') &&
          !isAttacking(s, d),
      )
      .map((d) => ({ d, p: power(cfg, d, 'defense', supplied(s, d, fed)) })),
    cfg.rules.frontWidth,
  );
  const base = front.reduce((a, x) => a + x.p, 0) + (cfg.rules.militia * p.garrison) / 100;
  return { front, total: base * TERRAIN[provinceById(province).terrain].defense * (1 + 0.2 * p.fort) };
}
export function attackOf(s: WarState, cfg: WarConfig, list: Division[]) {
  const nation = list[0]?.nation;
  const fed = nation ? suppliedProvinces(s, nation) : new Set<string>();
  const front = strongest(
    list.map((d) => ({ d, p: power(cfg, d, 'attack', supplied(s, d, fed)) })),
    cfg.rules.frontWidth,
  );
  return { front, total: front.reduce((a, x) => a + x.p, 0) };
}
const isAttacking = (s: WarState, d: Division) =>
  !!d.battle && s.battles.some((b) => b.id === d.battle && b.attacker === d.nation);

// ───────────── Ordens (as mesmas para jogadores e bots) ─────────────

export type OrderProblem =
  | 'DIVISION_NOT_FOUND'
  | 'DIVISION_BUSY'
  | 'NOT_ADJACENT'
  | 'NOT_AT_WAR'
  | 'CAPITAL_PROTECTED'
  | 'LOW_ORG'
  | 'NOT_IN_BATTLE'
  | 'NO_SLOT'
  | 'NO_MATERIAL'
  | 'NO_RESERVE'
  | 'NOT_OWNER'
  | 'FORT_MAX'
  | 'FORT_BUSY'
  | 'BAD_SUPPORT'
  | 'UNDER_ATTACK'
  | 'RELATION';
export const ORDER_MESSAGES: Record<OrderProblem, string> = {
  DIVISION_NOT_FOUND: 'Divisão não encontrada',
  DIVISION_BUSY: 'A divisão está ocupada com outra ordem',
  NOT_ADJACENT: 'O destino precisa fazer fronteira com a província atual',
  NOT_AT_WAR: 'Só é possível entrar em território de uma nação em guerra com a sua',
  CAPITAL_PROTECTED: 'As capitais não podem ser atacadas',
  LOW_ORG: 'A organização está baixa demais para atacar. Deixe a divisão se reorganizar',
  NOT_IN_BATTLE: 'A divisão não está em combate',
  NO_SLOT: 'Os centros de treinamento estão ocupados',
  NO_MATERIAL: 'Falta material bélico',
  NO_RESERVE: 'Falta efetivo na reserva',
  NOT_OWNER: 'A província não é da sua nação',
  FORT_MAX: 'A fortificação já está no nível máximo',
  FORT_BUSY: 'Já existe uma obra nesta província',
  BAD_SUPPORT: 'Escolha até dois apoios diferentes',
  UNDER_ATTACK: 'Não é possível construir com uma batalha em curso',
  RELATION: 'A relação entre as nações não permite isso agora',
};
export const MIN_ATTACK_ORG = 40;

export function marchProblem(s: WarState, d: Division | undefined, to: string): OrderProblem | null {
  if (!d) return 'DIVISION_NOT_FOUND';
  if (d.status !== 'pronta' || s.battles.some((b) => b.province === d.at)) return 'DIVISION_BUSY';
  if (!isProvince(to) || !neighborsOf(d.at).includes(to)) return 'NOT_ADJACENT';
  const owner = s.provinces[to]!.owner;
  if (owner === d.nation) return null;
  if (!atWar(s, owner, d.nation)) return 'NOT_AT_WAR';
  if (isCapital(to)) return 'CAPITAL_PROTECTED';
  if (d.org < MIN_ATTACK_ORG) return 'LOW_ORG';
  return null;
}
export function orderMarch(
  s: WarState,
  cfg: WarConfig,
  id: string,
  to: string,
  now: number,
): OrderProblem | null {
  const d = s.divisions.find((x) => x.id === id);
  const p = marchProblem(s, d, to);
  if (p) return p;
  Object.assign(d!, {
    status: 'marchando',
    to,
    departAt: now,
    arriveAt: now + marchMs(cfg, d!, to),
    orderedAt: now,
  });
  return null;
}
/** Recuar: o ataque volta à origem; a defesa sai para a província própria mais próxima. */
export function orderRetreat(s: WarState, id: string, now: number): OrderProblem | null {
  const d = s.divisions.find((x) => x.id === id);
  if (!d) return 'DIVISION_NOT_FOUND';
  if (d.status === 'marchando') {
    goHome(s, d);
    d.orderedAt = now;
    return null;
  }
  if (d.status !== 'combate') return 'NOT_IN_BATTLE';
  withdraw(s, d);
  d.org = clamp(d.org - 10);
  d.orderedAt = now;
  return null;
}
export function orderTrain(
  s: WarState,
  cfg: WarConfig,
  nation: string,
  kind: DivisionKind,
  supports: Support[],
  now: number,
): OrderProblem | null {
  if (supports.length > 2 || new Set(supports).size !== supports.length) return 'BAD_SUPPORT';
  syncHomeReserve(s, cfg);
  const n = s.nations[nation]!;
  const spec = cfg.specs[kind];
  const cost = trainCost(cfg, kind, supports);
  if (
    s.divisions.filter((d) => d.nation === nation && d.status === 'treinando').length >=
    cfg.rules.trainingSlots
  )
    return 'NO_SLOT';
  if (n.material < cost) return 'NO_MATERIAL';
  if (n.reserve < spec.manpower) return 'NO_RESERVE';
  n.material = round1(n.material - cost);
  n.reserve = round1(n.reserve - spec.manpower);
  s.divisions.push({
    ...makeDivision(s, nation, kind, supports, nationById(nation).capital, now),
    status: 'treinando',
    readyAt: now + spec.trainHours * HOUR,
  });
  return null;
}
export function orderFortify(
  s: WarState,
  cfg: WarConfig,
  nation: string,
  province: string,
  now: number,
): OrderProblem | null {
  const p = s.provinces[province];
  if (!p || p.owner !== nation) return 'NOT_OWNER';
  if (p.fortReadyAt) return 'FORT_BUSY';
  if (p.fort >= cfg.rules.fortMax) return 'FORT_MAX';
  if (s.battles.some((b) => b.province === province)) return 'UNDER_ATTACK';
  const n = s.nations[nation]!;
  if (n.material < cfg.rules.fortCost) return 'NO_MATERIAL';
  n.material = round1(n.material - cfg.rules.fortCost);
  p.fortReadyAt = now + cfg.rules.fortHours * HOUR;
  return null;
}
export function declareWar(
  s: WarState,
  cfg: WarConfig,
  from: string,
  to: string,
  now: number,
  ev: WarEvent[],
): OrderProblem | null {
  if (from === to || !s.nations[to] || relation(s, from, to).status !== 'paz') return 'RELATION';
  s.relations[relationKey(from, to)] = {
    status: 'mobilizacao',
    until: now + cfg.rules.mobilizationHours * HOUR,
    aggressor: from,
    exhaustion: 0,
  };
  ev.push({
    kind: 'guerra',
    text: `${nName(from)} declarou guerra: ${nName(to)}. Os combates só podem começar em ${cfg.rules.mobilizationHours} h.`,
    province: null,
  });
  return null;
}
/** Cessar-fogo: encerra as batalhas entre as duas e abre a trégua. O território fica com quem o controla. */
export function makeTruce(
  s: WarState,
  cfg: WarConfig,
  a: string,
  b: string,
  now: number,
  ev: WarEvent[],
  done: FinishedBattle[],
): OrderProblem | null {
  const r = relation(s, a, b);
  if (r.status !== 'guerra' && r.status !== 'mobilizacao') return 'RELATION';
  s.relations[relationKey(a, b)] = {
    status: 'tregua',
    until: now + cfg.rules.truceDays * 24 * HOUR,
    aggressor: null,
    exhaustion: 0,
  };
  for (const bt of s.battles.filter((x) => relationKey(x.attacker, x.defender) === relationKey(a, b)))
    endBattle(s, bt, 'cessar-fogo', ev, done);
  for (const d of s.divisions)
    if (d.status === 'marchando' && [a, b].includes(d.nation) && s.provinces[d.to!]!.owner !== d.nation)
      goHome(s, d);
  ev.push({
    kind: 'tregua',
    text: `${nName(a)} e ${nName(b)} assinaram uma trégua de ${cfg.rules.truceDays} dias.`,
    province: null,
  });
  return null;
}

// ───────────── Movimento e batalha ─────────────

/** Volta à província onde estava; se ela mudou de dono, à capital. */
function goHome(s: WarState, d: Division) {
  if (s.provinces[d.at]!.owner !== d.nation) d.at = nationById(d.nation).capital;
  Object.assign(d, { status: 'pronta', to: null, departAt: null, arriveAt: null, battle: null });
}
function withdraw(s: WarState, d: Division) {
  if (isAttacking(s, d)) return goHome(s, d);
  const safe = neighborsOf(d.at).find(
    (n) => s.provinces[n]!.owner === d.nation && !s.battles.some((b) => b.province === n),
  );
  if (!safe) d.integrity = round1(d.integrity * 0.7);
  d.at = safe ?? nationById(d.nation).capital;
  Object.assign(d, { status: 'pronta', to: null, departAt: null, arriveAt: null, battle: null });
}
function endBattle(
  s: WarState,
  b: Battle,
  winner: FinishedBattle['winner'],
  ev: WarEvent[],
  done: FinishedBattle[],
) {
  const attackers = s.divisions.filter((d) => d.battle === b.id && d.nation === b.attacker);
  const defenders = s.divisions.filter((d) => d.battle === b.id && d.nation === b.defender);
  // Sai da lista antes de mover: a província deixa de contar como campo de batalha.
  s.battles = s.battles.filter((x) => x.id !== b.id);
  const place = s.provinces[b.province]!;
  if (winner === 'ataque') {
    for (const d of defenders) withdraw(s, d);
    Object.assign(place, { owner: b.attacker, garrison: 30, fort: 0, fortReadyAt: null });
    for (const d of attackers)
      Object.assign(d, {
        at: b.province,
        status: 'pronta',
        to: null,
        departAt: null,
        arriveAt: null,
        battle: null,
      });
    // Quem tinha ficado para trás na província perdida (marcha para fora) segue o caminho; o resto recua.
    for (const d of s.divisions)
      if (d.nation !== b.attacker && d.at === b.province && d.status === 'pronta') goHome(s, d);
    const r = s.relations[relationKey(b.attacker, b.defender)];
    if (r) r.exhaustion = clamp(r.exhaustion + 4);
    ev.push({
      kind: 'territorio',
      text: `${nName(b.attacker)} tomou ${pName(b.province)}, antes de ${nName(b.defender)}.`,
      province: b.province,
    });
  } else {
    for (const d of attackers) goHome(s, d);
    for (const d of defenders) d.status = 'pronta';
    for (const d of defenders) d.battle = null;
    if (winner === 'defesa')
      ev.push({
        kind: 'batalha',
        text: `${nName(b.defender)} resistiu em ${pName(b.province)} ao ataque de ${nName(b.attacker)}.`,
        province: b.province,
      });
  }
  done.push({ ...b, winner });
}

function fightRound(
  s: WarState,
  cfg: WarConfig,
  b: Battle,
  rng: WarRng,
  ev: WarEvent[],
  done: FinishedBattle[],
) {
  const place = s.provinces[b.province]!;
  // Reforços da defesa que chegaram à província entram no combate.
  for (const d of s.divisions)
    if (d.nation === b.defender && d.at === b.province && d.status === 'pronta')
      Object.assign(d, { status: 'combate', battle: b.id });
  const attackers = s.divisions.filter((d) => d.battle === b.id && d.nation === b.attacker);
  if (!attackers.length) return endBattle(s, b, 'defesa', ev, done);
  const A = attackOf(s, cfg, attackers);
  const D = defenseOf(s, cfg, b.province);
  const luck = 0.9 + rng() * 0.2;
  const ratio = (A.total * luck) / Math.max(0.01, A.total * luck + D.total);
  const hit = (d: Division, share: number) => {
    d.org = round1(clamp(d.org - 20 * share));
    d.integrity = round1(clamp(d.integrity - 7 * share));
    d.xp = round1(d.xp + 2);
  };
  for (const { d } of A.front) hit(d, 1 - ratio);
  for (const { d } of D.front) hit(d, ratio);
  place.garrison = round1(clamp(place.garrison - 22 * ratio));

  // Destruídas saem do jogo; as desorganizadas recuam e dão lugar à reserva.
  for (const d of [...A.front, ...D.front].map((x) => x.d)) {
    if (d.integrity <= 5) {
      s.divisions = s.divisions.filter((x) => x.id !== d.id);
      ev.push({
        kind: 'divisao',
        text: `${d.name} (${nName(d.nation)}) foi desfeita em ${pName(b.province)}.`,
        province: b.province,
      });
    } else if (d.org < 15) withdraw(s, d);
  }
  const avg = (l: Division[], k: 'org' | 'integrity') =>
    l.length ? Math.round(l.reduce((a, d) => a + d[k], 0) / l.length) : 0;
  const left = (n: string) => s.divisions.filter((d) => d.battle === b.id && d.nation === n);
  const [la, ld] = [left(b.attacker), left(b.defender)];
  b.rounds.push({
    n: b.rounds.length + 1,
    ratio: Math.round(ratio * 100),
    attack: { integrity: avg(la, 'integrity'), org: avg(la, 'org'), divisions: la.length },
    defense: {
      integrity: avg(ld, 'integrity'),
      org: avg(ld, 'org'),
      divisions: ld.length,
      garrison: Math.round(place.garrison),
    },
  });
  if (!la.length) endBattle(s, b, 'defesa', ev, done);
  else if (!ld.length && place.garrison < 15) endBattle(s, b, 'ataque', ev, done);
}

function arrive(s: WarState, d: Division, now: number, ev: WarEvent[]) {
  const to = d.to!;
  const place = s.provinces[to]!;
  if (place.owner === d.nation) {
    Object.assign(d, { at: to, status: 'pronta', to: null, departAt: null, arriveAt: null });
    return;
  }
  const running = s.battles.find((b) => b.province === to);
  // A relação mudou no caminho, ou outra nação já ataca ali: volta.
  if (!atWar(s, d.nation, place.owner) || isCapital(to) || (running && running.attacker !== d.nation))
    return goHome(s, d);
  const b = running ?? {
    id: `b${s.nextId++}`,
    province: to,
    attacker: d.nation,
    defender: place.owner,
    startedAt: now,
    rounds: [],
  };
  if (!running) {
    s.battles.push(b);
    ev.push({
      kind: 'batalha',
      text: `${nName(d.nation)} atacou ${pName(to)}, de ${nName(place.owner)}.`,
      province: to,
    });
  }
  Object.assign(d, { status: 'combate', battle: b.id, to: null, departAt: null, arriveAt: null });
}

// ───────────── Ciclo ─────────────

/** Resolve um ciclo no instante `now`. Muda o estado recebido e devolve o que aconteceu. */
export function warCycle(s: WarState, cfg: WarConfig, now: number, rng: WarRng) {
  const events: WarEvent[] = [];
  const finished: FinishedBattle[] = [];
  s.cycle++;

  for (const [key, r] of Object.entries(s.relations)) {
    if (!r.until || r.until > now) continue;
    const [a, b] = key.split('|') as [string, string];
    if (r.status === 'mobilizacao') {
      Object.assign(r, { status: 'guerra', until: null });
      events.push({
        kind: 'guerra',
        text: `Começou a guerra entre ${nName(a)} e ${nName(b)}.`,
        province: null,
      });
    } else if (r.status === 'tregua') {
      delete s.relations[key];
      events.push({
        kind: 'paz',
        text: `A trégua entre ${nName(a)} e ${nName(b)} terminou em paz.`,
        province: null,
      });
    }
  }
  for (const d of s.divisions)
    if (d.status === 'treinando' && d.readyAt! <= now) {
      Object.assign(d, { status: 'pronta', readyAt: null });
      // O que cada nação forma ou constrói é assunto interno: só o da DG vai para o diário.
      if (d.nation === HOME_NATION)
        events.push({
          kind: 'divisao',
          text: `${d.name} (${nName(d.nation)}) concluiu o treinamento.`,
          province: d.at,
        });
    }
  for (const [id, p] of Object.entries(s.provinces))
    if (p.fortReadyAt && p.fortReadyAt <= now) {
      p.fort++;
      p.fortReadyAt = null;
      if (p.owner === HOME_NATION)
        events.push({
          kind: 'obra',
          text: `Fortificação de nível ${p.fort} pronta em ${pName(id)}.`,
          province: id,
        });
    }
  const moving = s.divisions
    .filter((d) => d.status === 'marchando' && d.arriveAt! <= now)
    .sort((a, b) => a.arriveAt! - b.arriveAt! || a.id.localeCompare(b.id));
  for (const d of moving) arrive(s, d, now, events);
  for (const b of [...s.battles]) fightRound(s, cfg, b, rng, events, finished);

  economy(s, cfg);
  for (const d of s.divisions)
    if (d.commander && d.orderedAt + cfg.rules.commandIdleDays * 24 * HOUR < now) d.commander = null;
  for (const [key, r] of Object.entries(s.relations)) {
    if (r.status !== 'guerra') continue;
    r.exhaustion = Math.round(clamp(r.exhaustion + cfg.rules.exhaustionPerCycle) * 100) / 100;
    if (r.exhaustion >= 100) {
      const [a, b] = key.split('|') as [string, string];
      makeTruce(s, cfg, a, b, now, events, finished);
    }
  }
  for (const n of NATIONS) staff(s, cfg, n.id, n.profile, now, rng, events);
  return { events, finished };
}

/** Efetivo ocupado por uma nação: divisões prontas e em treinamento. */
export const manpowerInUse = (s: Pick<WarState, 'divisions'>, cfg: WarConfig, nation: string) =>
  s.divisions.filter((d) => d.nation === nation).reduce((n, d) => n + cfg.specs[d.kind].manpower, 0);

/** Na DG, a reserva é a capacidade da população menos o efetivo já ocupado. */
export function syncHomeReserve(s: WarState, cfg: WarConfig) {
  if (cfg.homeCapacity === undefined) return;
  s.nations[HOME_NATION]!.reserve = Math.max(
    0,
    round1(cfg.homeCapacity - manpowerInUse(s, cfg, HOME_NATION)),
  );
}

function economy(s: WarState, cfg: WarConfig) {
  for (const n of NATIONS) {
    const st = s.nations[n.id]!;
    const { income, upkeep } = incomePerCycle(s, cfg, n.id);
    const own = PROVINCES.filter((p) => s.provinces[p.id]!.owner === n.id).length;
    // Depósitos cheios: o excedente não se acumula, mas o que já existe acima do limite não some.
    const cap = Math.max(st.material, income * cfg.rules.stockCycles);
    st.material = round1(Math.max(0, Math.min(cap, st.material + income - upkeep)));
    // A reserva tem limite pelo território: população não é infinita.
    const byPopulation = n.id === HOME_NATION && cfg.homeCapacity !== undefined;
    if (byPopulation) syncHomeReserve(s, cfg);
    else st.reserve = round1(Math.min(own * 25, st.reserve + own * cfg.rules.reservePerProvince));
    const fed = suppliedProvinces(s, n.id);
    for (const d of s.divisions.filter((x) => x.nation === n.id && x.status === 'pronta')) {
      if (!supplied(s, d, fed)) {
        d.org = round1(clamp(d.org - 2));
        continue;
      }
      d.org = round1(clamp(d.org + (d.supports.includes('comunicacoes') ? 9 : 6)));
      if (d.integrity < 100 && st.material >= 2 && (byPopulation || st.reserve >= 0.2)) {
        d.integrity = round1(clamp(d.integrity + 2));
        st.material = round1(st.material - 2);
        // Na DG o efetivo da divisão inteira já está ocupado: recompor não gasta de novo.
        if (!byPopulation) st.reserve = round1(st.reserve - 0.2);
      }
    }
  }
  for (const [id, p] of Object.entries(s.provinces))
    if (!s.battles.some((b) => b.province === id)) p.garrison = round1(clamp(p.garrison + 2));
}

/** Chance por ciclo de abrir uma guerra, por perfil (multiplicada por `botAggression`). */
const DECLARE: Record<NationProfile, number> = {
  defensiva: 0,
  expansionista: 0.004,
  militarista: 0.003,
  tecnocratica: 0.0006,
  comercial: 0.0004,
  isolacionista: 0.0003,
  pacifista: 0,
};

/**
 * Estado-maior: decide pelos bots com as mesmas ordens dos jogadores e só com o que veem na fronteira.
 * Na DG, ele só repõe divisões e cobre a fronteira com as que ninguém comanda; nunca ataca nem declara guerra.
 */
function staff(
  s: WarState,
  cfg: WarConfig,
  nation: string,
  profile: NationProfile,
  now: number,
  rng: WarRng,
  ev: WarEvent[],
) {
  const home = nation === HOME_NATION;
  const mine = () => s.divisions.filter((d) => d.nation === nation && d.status === 'pronta' && !d.commander);
  const own = PROVINCES.filter((p) => s.provinces[p.id]!.owner === nation).map((p) => p.id);
  const foes = NATIONS.filter(
    (n) => ['guerra', 'mobilizacao'].includes(relation(s, nation, n.id).status) && n.id !== nation,
  ).map((n) => n.id);
  const { income, upkeep } = incomePerCycle(s, cfg, nation);

  // Sem material e com exército maior que a produção: dispensa a mais fraca e o efetivo volta à reserva.
  if (s.nations[nation]!.material <= 0 && upkeep > income) {
    const out = mine().sort((a, b) => a.integrity - b.integrity || a.id.localeCompare(b.id))[0];
    if (out) {
      s.divisions = s.divisions.filter((d) => d.id !== out.id);
      s.nations[nation]!.reserve = round1(
        s.nations[nation]!.reserve + (cfg.specs[out.kind].manpower * out.integrity) / 100,
      );
    }
  }
  // Formação: só o que a produção sustenta. O da DG guarda folga para as decisões dos militares.
  const kind: DivisionKind =
    rng() < 0.55 ? 'infantaria' : rng() < 0.6 ? 'motorizada' : rng() < 0.6 ? 'mecanizada' : 'blindada';
  const training = s.divisions.filter((d) => d.nation === nation && d.status === 'treinando');
  const load = upkeep + training.reduce((a, d) => a + cfg.specs[d.kind].upkeep, 0) + cfg.specs[kind].upkeep;
  if (load <= income * 0.75 && s.nations[nation]!.material >= trainCost(cfg, kind, []) * (home ? 2.5 : 1.2))
    orderTrain(s, cfg, nation, kind, [], now);

  const troops = (p: string) =>
    s.divisions.filter(
      (d) =>
        d.nation === nation &&
        ((d.at === p && d.status !== 'marchando' && d.status !== 'treinando') || d.to === p),
    ).length;
  const border = own.filter((p) => neighborsOf(p).some((n) => foes.includes(s.provinces[n]!.owner)));
  // Alvo: a província inimiga mais fraca na fronteira. O ataque se concentra ao lado dela.
  const target = home
    ? undefined
    : border
        .flatMap((from) => neighborsOf(from).map((n) => ({ from, n })))
        .filter(({ n }) => atWar(s, nation, s.provinces[n]!.owner) && !isCapital(n))
        .map((x) => ({ ...x, d: defenseOf(s, cfg, x.n).total }))
        .sort((a, b) => a.d - b.d || a.n.localeCompare(b.n) || a.from.localeCompare(b.from))[0];

  // Marcha: primeiro cobre a fronteira vazia; depois junta o que sobra para o ataque (uma por ciclo).
  const weak = [...border].sort((a, b) => troops(a) - troops(b) || a.localeCompare(b))[0];
  const goal = weak && (troops(weak) === 0 || !target) ? weak : target?.from;
  if (goal) {
    const need = goal === weak ? troops(weak) + 1 : 1;
    const donor = mine().find((d) => d.at !== goal && (!border.includes(d.at) || troops(d.at) > need));
    const step = donor && nextStep(s, donor, goal);
    if (step) orderMarch(s, cfg, donor.id, step, now);
  }

  // Ataque: só com vantagem estimada, e sempre fica alguém na fronteira.
  if (target) {
    const send = mine()
      .filter((d) => d.at === target.from && d.org >= 70 && d.integrity >= 60)
      .slice(0, Math.max(0, troops(target.from) - 1));
    if (send.length && attackOf(s, cfg, send).total > target.d * 1.05)
      for (const d of send) orderMarch(s, cfg, d.id, target.n, now);
  }
  if (home) return;
  // Declaração: uma guerra por vez, contra vizinho que também não esteja em guerra.
  const busy = (n: string) =>
    NATIONS.some((o) => o.id !== n && ['guerra', 'mobilizacao'].includes(relation(s, n, o.id).status));
  if (rng() < DECLARE[profile] * cfg.botAggression && !busy(nation)) {
    const options = [...new Set(own.flatMap(neighborsOf).map((p) => s.provinces[p]!.owner))]
      .filter((n) => n !== nation && !busy(n) && relation(s, nation, n).status === 'paz')
      .sort();
    const to = options[Math.floor(rng() * options.length)];
    if (to) declareWar(s, cfg, nation, to, now, ev);
  }
}

/** Primeiro passo do caminho mais curto por território próprio. */
function nextStep(s: WarState, d: Division, goal: string): string | null {
  const prev = new Map<string, string>([[d.at, '']]);
  const queue = [d.at];
  while (queue.length) {
    const p = queue.shift()!;
    if (p === goal) {
      let step = p;
      while (prev.get(step) !== d.at) step = prev.get(step)!;
      return step;
    }
    for (const n of neighborsOf(p))
      if (!prev.has(n) && s.provinces[n]!.owner === d.nation) {
        prev.set(n, p);
        queue.push(n);
      }
  }
  return null;
}
