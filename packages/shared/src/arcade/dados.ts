import { BadPlay, clampScore, isInt, moveList, pick, roll, type ArcadeGame, type Rand } from './base.js';

/**
 * Dados da Nação (cientista): ler um gráfico de barras e achar o ponto pedido. Os números são
 * sorteados para o exercício, e a tela diz isso: não são estatística oficial.
 */
export const DADOS_KINDS = {
  difere: 'Toque na barra que não bate com a tabela',
  estranho: 'Toque na barra que foge do padrão',
  queda: 'Toque no dia em que o valor mais caiu',
  subida: 'Toque no dia em que o valor mais subiu',
} as const;
export type DadosKind = keyof typeof DADOS_KINDS;
export interface DadosRound {
  kind: DadosKind;
  title: string;
  unit: string;
  labels: string[];
  bars: number[];
  /** Só em `difere`. */
  table: number[] | null;
  /** A resposta pode ser "tudo confere" (do nível 3 em diante). */
  none: boolean;
}
export interface DadosPublic {
  rounds: DadosRound[];
}
const DAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const THEMES: [string, string, number, number][] = [
  ['Preço do pão', 'Đ', 8, 24],
  ['Trigo colhido', 'toneladas', 20, 70],
  ['Obras em andamento', '', 10, 45],
  ['Passageiros no ônibus', 'milhares', 15, 60],
  ['Água consumida', 'mil m³', 25, 80],
  ['Livros emprestados', '', 12, 50],
];

/** Sobra de uma reta traçada sem o ponto `skip`: a que sobra menos aponta o estranho. */
function residue(v: number[], skip: number): number {
  const p = v.map((y, x) => [x, y] as const).filter(([x]) => x !== skip);
  const mx = p.reduce((a, [x]) => a + x, 0) / p.length;
  const my = p.reduce((a, [, y]) => a + y, 0) / p.length;
  const sxx = p.reduce((a, [x]) => a + (x - mx) * (x - mx), 0);
  const k = p.reduce((a, [x, y]) => a + (x - mx) * (y - my), 0) / sxx;
  return p.reduce((a, [x, y]) => a + (y - my - k * (x - mx)) * (y - my - k * (x - mx)), 0);
}
const best = (n: number, value: (i: number) => number) => {
  let at = 0;
  for (let i = 1; i < n; i++) if (value(i) > value(at)) at = i;
  return at;
};
/** Barra certa; igual à quantidade de barras quando tudo confere. */
export function dadosAnswer(r: DadosRound): number {
  const n = r.bars.length;
  if (r.kind === 'difere') {
    const i = r.bars.findIndex((b, k) => b !== r.table![k]);
    return i < 0 ? n : i;
  }
  if (r.kind === 'queda') return best(n, (i) => (i ? r.bars[i - 1]! - r.bars[i]! : -1e9));
  if (r.kind === 'subida') return best(n, (i) => (i ? r.bars[i]! - r.bars[i - 1]! : -1e9));
  return best(n, (i) => -residue(r.bars, i));
}

function round(r: Rand, kind: DadosKind, level: number): DadosRound {
  const n = Math.min(DAYS.length, 4 + level);
  const [title, unit, lo, hi] = pick(r, THEMES);
  const labels = DAYS.slice(0, n);
  for (;;) {
    const span = hi - lo;
    const flat = (k: number) => Math.round(lo + span * k);
    let bars: number[];
    let want: number;
    if (kind === 'estranho') {
      const start = 0.25 + r() * 0.25;
      const step = ((r() < 0.5 ? -1 : 1) * (0.02 + r() * 0.05) * 5) / n;
      bars = labels.map((_, i) => flat(start + step * i + (r() - 0.5) * 0.03));
      want = roll(r, n);
      const jump = Math.round(span * (level === 1 ? 0.42 : level === 2 ? 0.3 : level === 3 ? 0.23 : 0.2));
      bars[want]! += bars[want]! - jump < 2 || r() < 0.6 ? jump : -jump;
      const base = { kind, title, unit, labels, bars, table: null, none: false };
      if (dadosAnswer(base) === want) return base;
    } else if (kind === 'queda' || kind === 'subida') {
      const up = kind === 'subida' ? -1 : 1;
      bars = labels.map(() => flat(r()));
      const falls = bars
        .slice(1)
        .map((b, i) => (bars[i]! - b) * up)
        .sort((a, b) => b - a);
      // A maior queda precisa ser vista a olho: uma folga clara para a segunda.
      if (falls[0]! > span * 0.25 && falls[0]! - falls[1]! > span * (level >= 3 ? 0.08 : 0.14))
        return { kind, title, unit, labels, bars, table: null, none: false };
    } else {
      const table = labels.map(() => flat(0.15 + r() * 0.75));
      bars = [...table];
      const none = level >= 3;
      want = none && r() < 0.35 ? n : roll(r, n);
      if (want < n) {
        const d = Math.max(
          3,
          Math.round(span * (level === 1 ? 0.3 : level === 2 ? 0.2 : level === 3 ? 0.15 : 0.11)),
        );
        bars[want]! += bars[want]! - d < 2 || r() < 0.5 ? d : -d;
      }
      return { kind, title, unit, labels, bars, table, none };
    }
  }
}

/** Toques: a barra escolhida em cada gráfico, em ordem; null = não deu tempo. */
export const dados: ArcadeGame<DadosPublic, null> = {
  id: 'dados',
  title: 'Dados da Nação',
  building: 'laboratorio',
  career: 'cientista',
  grade: 2,
  minSeconds: 10,
  maxSeconds: 90,
  setup(r, level) {
    const kinds: DadosKind[] = ['difere', 'estranho', 'difere', level > 1 ? 'queda' : 'estranho'];
    kinds.push(level > 1 ? 'queda' : 'difere', 'estranho');
    // Do nível 4 em diante, a pergunta pode ser a maior subida; no 5, há um gráfico a mais.
    if (level >= 4) kinds[3] = 'subida';
    if (level === 5) kinds.push('subida');
    const rounds = kinds.map((k) => round(r, k, level));
    return { pub: { rounds }, secret: null };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, pub.rounds.length);
    if (list.length !== pub.rounds.length) throw new BadPlay('faltam respostas');
    let hits = 0;
    pub.rounds.forEach((q, i) => {
      if (list[i] === null) return;
      if (!isInt(list[i], 0, q.bars.length - (q.none ? 0 : 1))) throw new BadPlay('barra inválida');
      if (list[i] === dadosAnswer(q)) hits++;
    });
    return {
      score: clampScore((hits / pub.rounds.length) * 100),
      playMs: 0,
      summary: { hits, total: pub.rounds.length },
    };
  },
};
