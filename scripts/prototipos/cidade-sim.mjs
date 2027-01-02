/* global console, process */
// Conta de exemplo da cidade simulada (doc 65): um dia por vez, sem sorteio. node scripts/prototipos/cidade-sim.mjs
// Serve para mostrar o formato do crescimento no plano. Não é o simulador de economia do jogo (doc 19).

export const FATORES = [
  'moradia',
  'emprego',
  'educacao',
  'saude',
  'seguranca',
  'infra',
  'qualidade',
  'economia',
];
/** Quanto cada fator pesa na nota da cidade. */
export const PESO = {
  moradia: 20,
  emprego: 20,
  educacao: 10,
  saude: 15,
  seguranca: 10,
  infra: 10,
  qualidade: 10,
  economia: 5,
};
export const FASES = [
  ['Povoado', 0],
  ['Vila', 2000],
  ['Cidade', 10000],
  ['Metrópole', 40000],
];
export const fase = (p) => FASES.findLast(([, m]) => p >= m)[0];
/** Gente do interior que esta cidade consegue atrair; perto do fim, o crescimento freia. */
export const INTERIOR = 60000;
const SERV = ['educacao', 'saude', 'seguranca', 'infra'];
const lim = (x) => Math.max(0, Math.min(100, x));

/**
 * `jogadores` ativos na cidade. A administração automática mantém o básico: serviços até 55 de nota.
 * Cada jogador abre empregos, traz material e ajuda nas obras, que sobem os serviços acima disso.
 */
export function simula({ jogadores = 0, dias = 180, pop = 800, auto = true } = {}) {
  let p = pop;
  let casas = pop * 1.1;
  let caixa = 0;
  const cap = Object.fromEntries(SERV.map((s) => [s, pop * 0.55]));
  const linha = [];
  for (let d = 0; d <= dias; d++) {
    const ativos = p * 0.6;
    // Empresas automáticas cobrem 70% do que a população precisa; as dos jogadores somam por cima.
    const vagasAuto = auto ? ativos * 0.7 : 0;
    const vagasJog = jogadores * Math.min(32, 4 + d * 0.16) * 12;
    const vagas = vagasAuto + vagasJog;
    const trabalham = Math.min(ativos, vagas);
    const renda = trabalham * 1;
    const consumo = renda * 0.8;
    const imposto = renda * 0.1 + consumo * 0.05;
    caixa += imposto;
    const n = {
      moradia: lim((casas / p) * 80 - 8),
      emprego: lim((vagas / ativos) * 80),
      ...Object.fromEntries(SERV.map((s) => [s, lim((cap[s] / p) * 100)])),
      qualidade: lim(45 + Math.min(40, jogadores * 1.2)),
      economia: lim((trabalham / ativos) * 75),
    };
    const nota = FATORES.reduce((s, f) => s + n[f] * PESO[f], 0) / 100;
    linha.push({
      d,
      p: Math.round(p),
      nota: Math.round(nota),
      n,
      imposto,
      consumo,
      renda,
      trabalham,
      vagas,
      casas,
    });
    // Obras: a administração põe o dinheiro no serviço mais fraco, até o básico.
    const fraco = SERV.reduce((a, b) => (cap[a] / p < cap[b] / p ? a : b));
    const teto = jogadores ? 0.95 : 0.55;
    if (auto && cap[fraco] / p < teto) {
      const gasto = Math.min(caixa * 0.5, (teto * p - cap[fraco]) / 0.9);
      cap[fraco] += gasto * 0.9;
      caixa -= gasto;
    }
    for (const s of SERV) cap[s] += jogadores * 2.6;
    casas += (auto ? p * 0.012 * (nota > 50 ? 1 : 0.3) : 0) + jogadores * 6;
    // A nota acima de 50 atrai gente do interior; abaixo, as pessoas vão embora.
    const taxa = (nota - 50) / 50;
    p = Math.max(200, Math.min(casas, p * (1 + taxa * 0.045 * Math.max(0, 1 - p / INTERIOR))));
  }
  return linha;
}
export const CENARIOS = [
  ['Sem nenhum jogador', { jogadores: 0 }],
  ['10 jogadores', { jogadores: 10 }],
  ['30 jogadores', { jogadores: 30 }],
].map(([t, o]) => [t, simula(o)]);

if (import.meta.url === `file://${process.argv[1]}`)
  for (const [t, l] of CENARIOS) {
    console.log(`\n${t}`);
    for (const d of [0, 15, 30, 60, 90, 120, 150, 180])
      console.log(
        d,
        l[d].p,
        fase(l[d].p),
        'nota',
        l[d].nota,
        Object.values(l[d].n).map(Math.round).join(' '),
      );
  }
