// Limites e preços do plano único (doc 67): a mesma conta nas telas, nas cenas e no PDF. Valores ilustrativos.
import { AVIOES, NAVIOS, TROPAS } from './textos-conflito.mjs';

/** Patente, vagas no quartel, quantos vão por batalha e quantos podem ser pesados. */
export const LIMITES = [
  { nome: 'Soldado', vagas: 3, batalha: 1, pesados: 0 },
  { nome: 'Cabo', vagas: 5, batalha: 2, pesados: 0 },
  { nome: 'Sargento', vagas: 8, batalha: 3, pesados: 0 },
  { nome: 'Capitão', vagas: 11, batalha: 4, pesados: 3 },
  { nome: 'General', vagas: 15, batalha: 6, pesados: 6 },
];

/** Só Democratas: o que antes era soldo mais material vira um preço só, arredondado (em Đ). */
export const PRECO = {
  infantaria: 25,
  batedores: 25,
  socorristas: 40,
  engenheiros: 65,
  motorizada: 50,
  artilharia: 85,
  mecanizada: 110,
  blindada: 155,
  lancha: 70,
  transporte: 125,
  cacaminas: 140,
  fragata: 235,
  submarino: 235,
  drone: 25,
  helicoptero: 80,
  cargueiro: 135,
  radar: 125,
  caca: 160,
  bombardeiro: 225,
};
export const PESADOS = [
  'artilharia',
  'mecanizada',
  'blindada',
  'fragata',
  'submarino',
  'radar',
  'caca',
  'bombardeiro',
];
export const TUDO = [...TROPAS, ...NAVIOS, ...AVIOES];

/** Quartel cheio de exemplo, só com o Exército. */
export const EXEMPLO = [
  { infantaria: 3 },
  { infantaria: 3, batedores: 1, socorristas: 1 },
  { infantaria: 4, batedores: 1, socorristas: 1, engenheiros: 1, motorizada: 1 },
  {
    infantaria: 5,
    batedores: 1,
    socorristas: 1,
    engenheiros: 1,
    motorizada: 1,
    artilharia: 1,
    mecanizada: 1,
  },
  {
    infantaria: 5,
    batedores: 1,
    socorristas: 2,
    engenheiros: 1,
    motorizada: 1,
    artilharia: 2,
    mecanizada: 2,
    blindada: 1,
  },
];
const gente = (id) => TUDO.find((t) => t.id === id).gente;
const soma = (e, f) => Object.entries(e).reduce((a, [id, n]) => a + f(id) * n, 0);

/** O máximo de pessoas que cabe em cada patente, escolhendo sempre o pelotão mais numeroso. */
const maxGente = (l, i) => {
  const abertos = TUDO.filter((t) => t.patente <= i);
  const maior = (p) =>
    Math.max(0, ...abertos.filter((t) => PESADOS.includes(t.id) === p).map((t) => t.gente));
  const pes = maior(true) > maior(false) ? l.pesados : 0;
  return pes * maior(true) + (l.vagas - pes) * maior(false);
};
export const CONTAS = LIMITES.map((l, i) => {
  const e = EXEMPLO[i];
  const n = Object.values(e).reduce((a, b) => a + b, 0);
  const p = Object.entries(e).reduce((a, [id, q]) => a + (PESADOS.includes(id) ? q : 0), 0);
  if (n !== l.vagas || p > l.pesados) throw new Error(`exemplo fora do limite: ${l.nome}`);
  for (const id of Object.keys(e))
    if (TUDO.find((t) => t.id === id).patente > i) throw new Error(`${l.nome} não abre ${id}`);
  return {
    ...l,
    pessoas: soma(e, gente),
    maximo: maxGente(l, i),
    encher: soma(e, (id) => PRECO[id]),
    dias: Math.ceil(soma(e, (id) => PRECO[id]) / 60),
  };
});

/** Divisão dos impostos pedida pelo dono (02/01/2027). */
export const IMPOSTO = [
  ['Prefeitura', 40, '#2f7d4f'],
  ['Governo do estado', 25, '#c77a1e'],
  ['Tesouro Nacional', 35, '#1f3a68'],
];
