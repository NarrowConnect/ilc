/**
 * Mapa de guerra (Fase 7, doc 33): geografia fictícia em hexágonos. Cada letra é uma província;
 * ponto é mar. As vizinhanças saem daqui, então cliente e servidor veem sempre o mesmo mapa.
 */
export const WAR_GRID = [
  '.........H..III...............',
  '........HHH.III.JJJ......OOO..',
  '....K.K.HHHHIIIIJJJJLL...OOOO.',
  '...KKKKHHHHIIII.JJJJLLLL.OOOO.',
  '...KKKKKHHHH.I.F.JJJ.LLLMMOOO.',
  '...KKKKHHH..FFFFJJ...LLMMMM...',
  '...ZZKK...BBBFFF....NNNNMMMM..',
  '..ZZZZ..BBBBFFFFCCCNNNNPMMM...',
  '..ZZZZZ...BBB.AACCC.NNNPPPM...',
  '..ZZZZa..BBBBAAACCC..NRPPPP...',
  '...ZZaaaaGGGDDAAACCCRRRRPPPS..',
  '.bbbbaaaaGGGDDDEEC..RRRQPSSSSS',
  '.bbbbbaaaGGGDDDEEE..RRRQQQSSSS',
  '..bbb.a..XGDDDEEEE.TTTQQQQSS..',
  '..bbb..aXXXUDDDEVV.TTTTQQQQS..',
  '...b....XXXUUUVVVV.YTTTQ.Q....',
  '........XXXUUUUVVVVYYYT.......',
  '........XX.UUU.VVVYYY.........',
  '...........UUU..V.YYYY........',
  '..................YYY.........',
] as const;

export type Terrain = 'planicie' | 'montanha' | 'floresta' | 'deserto' | 'cidade' | 'costa';
export const TERRAIN: Record<Terrain, { name: string; defense: number; speed: number }> = {
  planicie: { name: 'Planície', defense: 1, speed: 1 },
  montanha: { name: 'Montanha', defense: 1.4, speed: 0.6 },
  floresta: { name: 'Floresta', defense: 1.2, speed: 0.8 },
  deserto: { name: 'Deserto', defense: 0.95, speed: 0.75 },
  cidade: { name: 'Cidade', defense: 1.35, speed: 1 },
  costa: { name: 'Costa', defense: 1.05, speed: 0.95 },
};

export type NationProfile =
  | 'defensiva'
  | 'expansionista'
  | 'militarista'
  | 'comercial'
  | 'pacifista'
  | 'isolacionista'
  | 'tecnocratica';
export interface NationDef {
  id: string;
  name: string;
  short: string;
  color: string;
  capital: string;
  profile: NationProfile;
}
export const HOME_NATION = 'dg';
/** Nomes provisórios (doc 01, seção 20). Fora a DG, todas são comandadas por bots. */
export const NATIONS: NationDef[] = [
  {
    id: 'dg',
    name: 'Democracia Gerenciada',
    short: 'DG',
    color: '#d4af37',
    capital: 'A',
    profile: 'defensiva',
  },
  {
    id: 'setentrional',
    name: 'Federação Setentrional',
    short: 'SET',
    color: '#5aa9e6',
    capital: 'I',
    profile: 'isolacionista',
  },
  {
    id: 'valoria',
    name: 'Império de Valória',
    short: 'VAL',
    color: '#c0504d',
    capital: 'M',
    profile: 'expansionista',
  },
  {
    id: 'oriental',
    name: 'República Oriental',
    short: 'ORI',
    color: '#d4609a',
    capital: 'Q',
    profile: 'militarista',
  },
  {
    id: 'austral',
    name: 'União Austral',
    short: 'AUS',
    color: '#4caf7a',
    capital: 'V',
    profile: 'comercial',
  },
  {
    id: 'livres',
    name: 'Estados Livres',
    short: 'LIV',
    color: '#9a7ad6',
    capital: 'Z',
    profile: 'pacifista',
  },
];
export const nationById = (id: string) => NATIONS.find((n) => n.id === id)!;

export interface ProvinceDef {
  id: string;
  name: string;
  terrain: Terrain;
  /** Peso na produção de material bélico. */
  industry: number;
  /** Dona no começo da simulação. */
  nation: string;
}
export const PROVINCES: ProvinceDef[] = [
  { id: 'A', name: 'Capital Democrática', terrain: 'cidade', industry: 4, nation: 'dg' },
  { id: 'B', name: 'Serra da Aliança', terrain: 'montanha', industry: 2, nation: 'dg' },
  { id: 'C', name: 'Campos do Leste', terrain: 'planicie', industry: 2, nation: 'dg' },
  { id: 'D', name: 'Vale Cívico', terrain: 'planicie', industry: 3, nation: 'dg' },
  { id: 'E', name: 'Bosque da União', terrain: 'floresta', industry: 2, nation: 'dg' },
  { id: 'F', name: 'Passo do Norte', terrain: 'montanha', industry: 1, nation: 'dg' },
  { id: 'G', name: 'Costa do Poente', terrain: 'costa', industry: 2, nation: 'dg' },
  { id: 'H', name: 'Geada Alta', terrain: 'montanha', industry: 1, nation: 'setentrional' },
  { id: 'I', name: 'Nordheim', terrain: 'cidade', industry: 4, nation: 'setentrional' },
  { id: 'J', name: 'Pinhal Branco', terrain: 'floresta', industry: 2, nation: 'setentrional' },
  { id: 'K', name: 'Baía Gélida', terrain: 'costa', industry: 2, nation: 'setentrional' },
  { id: 'L', name: 'Colinas de Ferro', terrain: 'montanha', industry: 3, nation: 'valoria' },
  { id: 'M', name: 'Valória Imperial', terrain: 'cidade', industry: 4, nation: 'valoria' },
  { id: 'N', name: 'Marca do Ocidente', terrain: 'planicie', industry: 2, nation: 'valoria' },
  { id: 'O', name: 'Ilhas da Coroa', terrain: 'costa', industry: 2, nation: 'valoria' },
  { id: 'P', name: 'Floresta Real', terrain: 'floresta', industry: 2, nation: 'valoria' },
  { id: 'Q', name: 'Cidade do Sol', terrain: 'cidade', industry: 4, nation: 'oriental' },
  { id: 'R', name: 'Estepe Dourada', terrain: 'planicie', industry: 2, nation: 'oriental' },
  { id: 'S', name: 'Porto da Aurora', terrain: 'costa', industry: 3, nation: 'oriental' },
  { id: 'T', name: 'Dunas do Sul', terrain: 'deserto', industry: 1, nation: 'oriental' },
  { id: 'U', name: 'Pampa Austral', terrain: 'planicie', industry: 2, nation: 'austral' },
  { id: 'V', name: 'Cidade Austral', terrain: 'cidade', industry: 4, nation: 'austral' },
  { id: 'X', name: 'Cabo das Marés', terrain: 'costa', industry: 2, nation: 'austral' },
  { id: 'Y', name: 'Deserto de Sal', terrain: 'deserto', industry: 1, nation: 'austral' },
  { id: 'Z', name: 'Porto Franco', terrain: 'cidade', industry: 3, nation: 'livres' },
  { id: 'a', name: 'Mata dos Livres', terrain: 'floresta', industry: 2, nation: 'livres' },
  { id: 'b', name: 'Enseada Livre', terrain: 'costa', industry: 2, nation: 'livres' },
];
const byId = new Map(PROVINCES.map((p) => [p.id, p]));
export const provinceById = (id: string) => byId.get(id)!;
export const isProvince = (id: string) => byId.has(id);
export const isCapital = (id: string) => NATIONS.some((n) => n.capital === id);

export interface Hex {
  col: number;
  row: number;
  province: string;
}
export const WAR_HEXES: Hex[] = WAR_GRID.flatMap((line, row) =>
  [...line].flatMap((c, col) => (c === '.' ? [] : [{ col, row, province: c }])),
);
export const hexNeighbors = (col: number, row: number): [number, number][] => {
  const o = row % 2;
  return [
    [col + 1, row],
    [col + o, row + 1],
    [col - 1 + o, row + 1],
    [col - 1, row],
    [col - 1 + o, row - 1],
    [col + o, row - 1],
  ];
};
export const provinceAt = (col: number, row: number): string | null => {
  const c = WAR_GRID[row]?.[col];
  return c && c !== '.' ? c : null;
};

const adjacency = new Map<string, Set<string>>(PROVINCES.map((p) => [p.id, new Set()]));
for (const h of WAR_HEXES)
  for (const [c, r] of hexNeighbors(h.col, h.row)) {
    const o = provinceAt(c, r);
    if (o && o !== h.province) adjacency.get(h.province)!.add(o);
  }
export const neighborsOf = (id: string): string[] => [...(adjacency.get(id) ?? [])].sort();

/** Províncias a até `steps` fronteiras da origem (a visão do mapa pela patente). */
export function provincesWithin(origin: string, steps: number): Set<string> {
  const seen = new Set([origin]);
  let edge = [origin];
  for (let i = 0; i < steps && edge.length; i++) {
    edge = edge.flatMap(neighborsOf).filter((p) => !seen.has(p) && !!seen.add(p));
  }
  return seen;
}
