/**
 * Contas do plano de funcionários e preços (doc 46). Não mexe no jogo nem no banco: compara os valores de
 * hoje, lidos do catálogo, com os propostos, usando as contas de preço e de produção do próprio jogo.
 *
 *   pnpm --filter @nd/sim exec tsx src/plano-funcionarios.ts
 */
import {
  ACTIVITY_IDS,
  buybackPrice,
  buyTotal,
  COMPANY_ACTIVITIES,
  DEFAULT_SETTINGS,
  runInput,
  runOutput,
  sellTotal,
  supplyPrice,
  taxOn,
  type ActivityId,
  type CompanyLevel,
  type PerCategory,
  type PerProduct,
  type ProductCategory,
  type ProductId,
  type Recipe,
} from '@nd/shared';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const get = <T>(key: string) => DEFAULT_SETTINGS.find((s) => s.key === key)!.value as T;
const recipes = get<Record<ActivityId, Recipe>>('cne.activities');
const levels = get<CompanyLevel[]>('cne.levels');
const slots = get<number[]>('cne.max_staff_by_level');
const categories = get<Record<ProductId, ProductCategory>>('market.product_categories');
const margins = get<PerCategory>('market.npc_margins_bps');
const wages = get<Record<ActivityId, number>>('jobs.reference_wages');
const ic = get<number>('tax.ic_bps');
const ile = get<number>('tax.ile_bps');

/** Valores que valiam antes da etapa 1 (até 25/12/2026). O catálogo já traz os novos. */
const HOJE = {
  precos: { trigo: 20, farinha: 50, pao: 40, madeira: 30, tabua: 80, minerio: 40, aco: 150 } as PerProduct,
  demanda: { trigo: 10, farinha: 10, pao: 20, madeira: 0, tabua: 10, minerio: 0, aco: 8 } as PerProduct,
  bonusCadaPct: 5,
  folhaPct: 60,
};

/** Valores propostos. */
export const PROPOSTA = {
  precos: { trigo: 60, farinha: 170, pao: 130, madeira: 50, tabua: 170, minerio: 60, aco: 220 } as PerProduct,
  demanda: { trigo: 60, farinha: 40, pao: 80, madeira: 40, tabua: 30, minerio: 40, aco: 25 } as PerProduct,
  /** Equipe completa, em qualquer nível: quanto produz a mais e quanto leva do lucro. */
  equipePct: 60,
  folhaPct: 20,
  /** Cada ponto, se a equipe inteira tiver um. */
  capricho: 20,
  rapidez: 10,
  treino: [60_00, 90_00, 120_00],
  diasPorNivel: 7,
};

export interface Equipe {
  n: number;
  producao: number;
  rapidez: number;
  automatico: number;
}
const vazia: Equipe = { n: 0, producao: 0, rapidez: 0, automatico: 0 };
type Quando = 'hoje' | 'proposta';

/** Horas em que uma pessoa comum abre o app, com até 90 minutos de variação para cada lado. */
const VISITAS = [7, 13, 20];
const DIAS = 400;
/** Sorteio com semente fixa: a conta dá sempre o mesmo resultado. */
let semente = 7;
const sorteio = () => (semente = (semente * 48271) % 2147483647) / 2147483647;
const abre = new Set(
  Array.from({ length: DIAS }, (_, d) =>
    VISITAS.map((v) => d * 1440 + v * 60 + Math.round(sorteio() * 180 - 90)),
  ).flat(),
);
/** Ciclos por dia: a pessoa reinicia quando abre o app; o Automático reinicia sozinho, tantas vezes por dia. */
export function ciclosPorDia(horas: number, automatico: number): number {
  let feitos = 0;
  let fim = -1;
  let saldo = 0;
  for (let m = 0; m < DIAS * 1440; m++) {
    if (m % 1440 === 0) saldo = automatico;
    if (fim >= 0 && m >= fim) {
      feitos++;
      fim = -1;
      if (saldo > 0) {
        saldo--;
        fim = m + horas * 60;
      }
    }
    if (fim < 0 && abre.has(m)) fim = m + horas * 60;
  }
  return feitos / DIAS;
}
const memo = new Map<string, number>();
const ciclos = (h: number, a: number) => {
  const k = `${h}:${a}`;
  if (!memo.has(k)) memo.set(k, ciclosPorDia(h, a));
  return memo.get(k)!;
};

export function dia(a: ActivityId, nivel: number, e: Equipe, q: Quando) {
  const r = recipes[a];
  const mult = levels[nivel - 1]!.multiplier;
  const vagas = slots[nivel - 1]!;
  const precos = q === 'hoje' ? HOJE.precos : PROPOSTA.precos;
  const bonus =
    q === 'hoje'
      ? e.n * HOJE.bonusCadaPct
      : (PROPOSTA.equipePct * e.n + PROPOSTA.capricho * e.producao) / vagas;
  const corte = q === 'hoje' ? 0 : (PROPOSTA.rapidez * e.rapidez) / vagas;
  const auto = q === 'hoje' ? 0 : Math.floor((2 * e.automatico) / vagas);
  const out = runOutput(r.output.qty, mult, bonus);
  // Na proposta, a equipe gasta insumo na mesma medida do que produz a mais.
  const inp = r.input ? runInput(r.input.qty, q === 'hoje' ? mult : (mult * (100 + bonus)) / 100) : 0;
  const venda = sellTotal(
    buybackPrice(precos[r.output.product as ProductId], margins[categories[r.output.product as ProductId]]),
    out,
  );
  const insumo = r.input
    ? buyTotal(
        supplyPrice(precos[r.input.product as ProductId], margins[categories[r.input.product as ProductId]]),
        inp,
      )
    : 0;
  const porCiclo = venda - taxOn(venda, ic) - insumo;
  const n = ciclos((r.seconds / 3600) * (1 - corte / 100), auto);
  const lucro = porCiclo * n;
  const pct = q === 'hoje' ? (e.n ? HOJE.folhaPct : 0) : (PROPOSTA.folhaPct * e.n) / vagas;
  const folha = Math.min((lucro * pct) / 100, wages[a] * e.n);
  return {
    ciclos: n,
    producao: out * n,
    porCiclo,
    lucro,
    folha,
    dono: lucro - folha,
    liquido: (lucro - folha) * (1 - ile / 10_000),
  };
}

const D = (c: number) =>
  (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const linhas: string[] = [];
const tabela = (t: string, cab: string[], rows: (string | number)[][]) =>
  linhas.push(
    `### ${t}\n`,
    `| ${cab.join(' | ')} |`,
    `| ${cab.map(() => '---').join(' | ')} |`,
    ...rows.map((r) => `| ${r.join(' | ')} |`),
    '',
  );
const nome = (a: ActivityId) => COMPANY_ACTIVITIES[a].name;
const cheia = (nivel: number, por: Partial<Equipe> = {}): Equipe => {
  const v = slots[nivel - 1]!;
  return {
    n: v,
    producao: (por.producao ?? 0) * v,
    rapidez: (por.rapidez ?? 0) * v,
    automatico: (por.automatico ?? 0) * v,
  };
};

for (const q of ['hoje', 'proposta'] as const)
  tabela(
    `Nível I, ${q}: lucro do dono por dia, antes do ILE`,
    ['Empresa', 'Ciclos', 'Por ciclo', 'Sem equipe', '1 funcionário', '2 funcionários', 'Folha com 2'],
    ACTIVITY_IDS.map((a) => {
      const [z, u, d] = [0, 1, 2].map((n) => dia(a, 1, { ...vazia, n }, q));
      return [nome(a), z!.ciclos.toFixed(1), D(z!.porCiclo), D(z!.dono), D(u!.dono), D(d!.dono), D(d!.folha)];
    }),
  );

const formas: [string, Partial<Equipe>][] = [
  ['Aprendizes', {}],
  ['Todos com 1 Automático', { automatico: 1 }],
  ['1 Automático e 1 Produção', { automatico: 1, producao: 1 }],
  ['1 Automático e 2 Produção', { automatico: 1, producao: 2 }],
  ['1 Automático, 1 Produção e 1 Rapidez', { automatico: 1, producao: 1, rapidez: 1 }],
  ['1 Automático e 2 Rapidez', { automatico: 1, rapidez: 2 }],
  ['3 Produção', { producao: 3 }],
  ['3 Rapidez', { rapidez: 3 }],
];
tabela(
  'Nível I, proposta: o que cada escolha rende ao dono por dia',
  ['Equipe', ...ACTIVITY_IDS.map(nome)],
  formas.map(([t, f]) => [t, ...ACTIVITY_IDS.map((a) => D(dia(a, 1, cheia(1, f), 'proposta').dono))]),
);

const escolhas = formas.map(([t, f]) => ({
  t,
  ...Object.fromEntries(ACTIVITY_IDS.map((a) => [a, dia(a, 1, cheia(1, f), 'proposta').dono])),
}));
const evol = (a: ActivityId, q: Quando, f: Partial<Equipe>, comEquipe: boolean) =>
  levels.map((l) => {
    const e = comEquipe ? cheia(l.level, f) : vazia;
    const x = dia(a, l.level, e, q);
    const antes = l.level > 1 ? dia(a, l.level - 1, comEquipe ? cheia(l.level - 1, f) : vazia, q).liquido : 0;
    return {
      nivel: l.level,
      custo: l.costCents,
      ...x,
      dias: l.level > 1 ? l.costCents / (x.liquido - antes) : null,
    };
  });
const evolucao = {
  hoje: Object.fromEntries(ACTIVITY_IDS.map((a) => [a, evol(a, 'hoje', {}, false)])),
  aprendizes: Object.fromEntries(ACTIVITY_IDS.map((a) => [a, evol(a, 'proposta', {}, true)])),
  treinada: Object.fromEntries(
    ACTIVITY_IDS.map((a) => [a, evol(a, 'proposta', { automatico: 1, producao: 2 }, true)]),
  ),
};
for (const [t, k] of Object.entries(evolucao))
  tabela(
    `Dias para o nível se pagar (${t}), depois do ILE`,
    ['Empresa', 'I por dia', 'II', 'III', 'IV', 'V'],
    ACTIVITY_IDS.map((a) => [
      nome(a),
      D(k[a]![0]!.liquido),
      ...k[a]!.slice(1).map((x) => Math.round(x.dias!)),
    ]),
  );

// Treino: em quantos dias cada nível do funcionário se paga, com a equipe subindo junta no nível I.
const passos: Partial<Equipe>[] = [
  {},
  { automatico: 1 },
  { automatico: 1, producao: 1 },
  { automatico: 1, producao: 2 },
];
const retorno = Object.fromEntries(
  ACTIVITY_IDS.map((a) => [
    a,
    PROPOSTA.treino.map((c, i) => {
      const [antes, depois] = [passos[i]!, passos[i + 1]!].map(
        (f) => dia(a, 1, cheia(1, f), 'proposta').liquido,
      );
      return (c * slots[0]!) / (depois! - antes!);
    }),
  ]),
);
tabela(
  'Dias para o treino se pagar no nível I (Automático, Produção, Produção)',
  ['Empresa', '1º treino', '2º treino', '3º treino'],
  ACTIVITY_IDS.map((a) => [nome(a), ...retorno[a]!.map((d) => d.toFixed(0))]),
);

/** Do nível I ao V só com o lucro da empresa: contrata, treina e sobe assim que o caixa dá. */
function jornada(a: ActivityId, q: Quando) {
  let caixa = levels[0]!.costCents;
  let nivel = 1;
  const equipe: { dias: number; grau: number }[] = [];
  const chegada: (number | null)[] = [0, null, null, null, null];
  const diario: number[] = [];
  for (let d = 0; d < 1500; d++) {
    if (q === 'proposta') while (equipe.length < slots[nivel - 1]!) equipe.push({ dias: 0, grau: 0 });
    const e: Equipe = {
      n: equipe.length,
      automatico: equipe.filter((w) => w.grau >= 1).length,
      producao: equipe.reduce((s, w) => s + Math.max(0, w.grau - 1), 0),
      rapidez: 0,
    };
    const g = dia(a, nivel, e, q).liquido;
    diario.push(g);
    caixa += g;
    for (const w of equipe) {
      w.dias++;
      const custo = PROPOSTA.treino[w.grau];
      if (custo && w.dias >= PROPOSTA.diasPorNivel * (w.grau + 1) && caixa >= custo) {
        caixa -= custo;
        w.grau++;
      }
    }
    const prox = levels[nivel];
    if (prox && caixa >= prox.costCents) {
      caixa -= prox.costCents;
      chegada[nivel++] = d + 1;
    }
  }
  return { chegada, diario: diario.filter((_, i) => i % 5 === 0 && i <= 365) };
}
const jornadas = Object.fromEntries(
  ACTIVITY_IDS.map((a) => [a, { hoje: jornada(a, 'hoje'), proposta: jornada(a, 'proposta') }]),
);
for (const q of ['hoje', 'proposta'] as const)
  tabela(
    `Dia em que a empresa chega a cada nível, só com o próprio lucro (${q})`,
    ['Empresa', 'II', 'III', 'IV', 'V'],
    ACTIVITY_IDS.map((a) => [nome(a), ...jornadas[a]![q].chegada.slice(1).map((d) => d ?? 'mais de 1.500')]),
  );

// Garantias: contratar e treinar nunca reduzem o ganho do dono, em qualquer empresa, nível e combinação.
let casos = 0;
const falhas: string[] = [];
for (const a of ACTIVITY_IDS)
  for (const l of levels) {
    const v = slots[l.level - 1]!;
    const passo = Math.max(1, v / 4);
    for (let p = 0; p <= 2; p++)
      for (let au = 0; au <= 1; au++) {
        let antes = -1;
        for (let n = 0; n <= v; n += v <= 4 ? 1 : passo) {
          const g = dia(a, l.level, { n, producao: p * n, rapidez: 0, automatico: au * n }, 'proposta').dono;
          casos++;
          if (g <= antes) falhas.push(`${a} ${l.level} n=${n} p=${p} au=${au}`);
          antes = g;
        }
      }
  }
linhas.push(`Contratar compensa em ${casos} combinações testadas; falhas: ${falhas.length}`, '');

const saida = resolve(import.meta.dirname, '../../../docs/assets/funcionarios');
mkdirSync(saida, { recursive: true });
writeFileSync(resolve(saida, 'contas.md'), `# Contas do plano (geradas)\n\n${linhas.join('\n')}`);
const nivel1 = Object.fromEntries(
  ACTIVITY_IDS.map((a) => [
    a,
    {
      hoje: [0, 1, 2].map((n) => dia(a, 1, { ...vazia, n }, 'hoje')),
      proposta: [0, 1, 2].map((n) => dia(a, 1, { ...vazia, n }, 'proposta')),
    },
  ]),
);
const PRODUTOS = Object.keys(PROPOSTA.precos) as ProductId[];
const milhares = get<number>('pop.size') / 1000;
const antes = HOJE.precos;
const demandaHoje = HOJE.demanda;
const precos = PRODUTOS.map((id) => ({
  id,
  refHoje: antes[id],
  ref: PROPOSTA.precos[id],
  pagaHoje: buybackPrice(antes[id], margins[categories[id]]),
  paga: buybackPrice(PROPOSTA.precos[id], margins[categories[id]]),
  demandaHoje: demandaHoje[id] * milhares,
  demanda: PROPOSTA.demanda[id] * milhares,
}));
const br = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const vagas = levels.map((l, i) => ({
  nivel: `${['I', 'II', 'III', 'IV', 'V'][i]} · ${l.name}`,
  vagas: slots[i]!,
  produz: br(PROPOSTA.equipePct / slots[i]!),
  recebe: br(PROPOSTA.folhaPct / slots[i]!),
}));
writeFileSync(
  resolve(saida, 'contas.json'),
  JSON.stringify(
    { PROPOSTA, precos, vagas, nivel1, escolhas, evolucao, retorno, jornadas, casos, falhas },
    null,
    1,
  ),
);
console.log(linhas.join('\n'));
