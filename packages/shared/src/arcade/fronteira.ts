import { BadPlay, clampScore, isInt, moveList, pick, roll, type ArcadeGame, type Rand } from './base.js';

/** Posto de Fronteira: comparar os documentos com a regra e aprovar ou recusar. Tudo é fictício. */
export const FRONTEIRA_RULES = {
  validade: 'O passaporte precisa estar dentro da validade.',
  nome: 'O nome precisa ser igual nos dois documentos.',
  numero: 'O número do passaporte precisa ser igual nos dois documentos.',
  foto: 'A foto precisa ser da pessoa no balcão.',
  prazo: 'A visita não pode passar do limite de dias.',
  selo: 'O selo do passaporte precisa ser igual ao selo do dia.',
} as const;
export type FronteiraRule = keyof typeof FRONTEIRA_RULES;

/** Aparência: só cabelo e óculos mudam numa foto errada, nunca a cor da pele. */
export interface TravelerLook {
  skin: number;
  hair: number;
  style: number;
  glasses: boolean;
}
export interface Traveler {
  look: TravelerLook;
  passport: {
    name: string;
    country: string;
    number: string;
    validUntil: number;
    photo: TravelerLook;
    seal: number;
  };
  request: { name: string; number: string; reason: string; days: number };
  /** Regras em vigor para esta pessoa: podem mudar no meio do turno. */
  rules: FronteiraRule[];
  maxDays: number;
  /** Selo que vale no momento em que a pessoa chega. */
  seal: number;
}
/** Desenhos do selo do dia. */
export const FRONTEIRA_SEALS = ['Estrela', 'Folha', 'Sol', 'Âncora'] as const;
export interface FronteiraPublic {
  /** Dia de hoje, contado como `validUntil`. */
  today: number;
  travelers: Traveler[];
}
export interface FronteiraSecret {
  /** Regra quebrada por cada pessoa; null = pode entrar. */
  broken: (FronteiraRule | null)[];
}

/** Pessoas na fila, por nível. O tempo é o mesmo: em cima, cada uma recebe menos segundos. */
export const FRONTEIRA_TRAVELERS = [7, 7, 7, 8, 9] as const;
const FIRST = ['Téo', 'Lina', 'Caio', 'Nara', 'Ravi', 'Dora', 'Beto', 'Iara', 'Gael', 'Mila', 'Otto', 'Zeca'];
const LAST = ['Marin', 'Prado', 'Valente', 'Serra', 'Campos', 'Luz', 'Ferraz', 'Moura', 'Pires', 'Rocha'];
const ALMOST: Record<string, string> = {
  Marin: 'Martins',
  Prado: 'Prates',
  Valente: 'Valença',
  Serra: 'Serrano',
  Campos: 'Campelo',
  Luz: 'Luna',
  Ferraz: 'Ferreira',
  Moura: 'Mourão',
  Pires: 'Peres',
  Rocha: 'Rochedo',
};
const COUNTRIES = ['Valdória', 'Porto Alvo', 'Ilhas Merídia', 'Nordália', 'Campo Real'];
const REASONS = ['Trabalho', 'Turismo', 'Estudo', 'Visita à família', 'Evento'];
const LEVEL_RULES: Record<number, FronteiraRule[]> = {
  1: ['validade', 'nome'],
  2: ['validade', 'nome', 'numero', 'foto'],
  3: ['validade', 'nome', 'numero', 'foto', 'prazo'],
  4: ['validade', 'nome', 'numero', 'foto', 'selo'],
  5: ['validade', 'nome', 'numero', 'foto', 'prazo', 'selo'],
};

function traveler(
  r: Rand,
  today: number,
  rules: FronteiraRule[],
  maxDays: number,
  seal: number,
  broken: FronteiraRule | null,
): Traveler {
  const last = pick(r, LAST);
  const first = pick(r, FIRST);
  const number = `${String.fromCharCode(65 + roll(r, 26))}${10 + roll(r, 90)} ${100 + roll(r, 900)}`;
  const look: TravelerLook = { skin: roll(r, 4), hair: roll(r, 5), style: roll(r, 4), glasses: r() < 0.4 };
  const t: Traveler = {
    look,
    passport: {
      name: `${first} ${last}`,
      country: pick(r, COUNTRIES),
      number,
      validUntil: today + 20 + roll(r, 900),
      photo: { ...look },
      seal,
    },
    request: { name: `${first} ${last}`, number, reason: pick(r, REASONS), days: 1 + roll(r, maxDays) },
    rules,
    maxDays,
    seal,
  };
  if (broken === 'validade') t.passport.validUntil = today - 1 - roll(r, 300);
  if (broken === 'nome') t.request.name = `${first} ${ALMOST[last]!}`;
  if (broken === 'numero') {
    // Troca um algarismo do fim, que é onde o olho escorrega.
    const d = Number(number.at(-1));
    t.request.number = number.slice(0, -1) + ((d + 1 + roll(r, 9)) % 10);
  }
  if (broken === 'foto')
    t.passport.photo = { ...look, style: (look.style + 1 + roll(r, 3)) % 4, glasses: !look.glasses };
  if (broken === 'selo') t.passport.seal = (seal + 1 + roll(r, 3)) % 4;
  if (broken === 'prazo') t.request.days = maxDays + 1 + roll(r, 10);
  return t;
}

/** Confere uma pessoa contra as regras em vigor. */
export function fronteiraCheck(t: Traveler, today: number): FronteiraRule | null {
  const { passport: p, request: q, look: a } = t;
  const bad: Record<FronteiraRule, boolean> = {
    validade: p.validUntil < today,
    nome: p.name !== q.name,
    numero: p.number !== q.number,
    foto: p.photo.style !== a.style || p.photo.glasses !== a.glasses || p.photo.hair !== a.hair,
    prazo: q.days > t.maxDays,
    selo: p.seal !== t.seal,
  };
  return t.rules.find((k) => bad[k]) ?? null;
}

/** Toques: a decisão para cada pessoa, em ordem: 1 aprova, 0 recusa, null não deu tempo. */
export const fronteira: ArcadeGame<FronteiraPublic, FronteiraSecret> = {
  id: 'fronteira',
  title: 'Posto de Fronteira',
  building: 'ministerio',
  grade: 1,
  minSeconds: 12,
  maxSeconds: 90,
  setup(r, level) {
    const today = 1000 + roll(r, 300);
    const rules = LEVEL_RULES[level]!;
    // Recusas em cerca de metade da fila: chutar sempre a mesma resposta não chega à nota mínima.
    const people = FRONTEIRA_TRAVELERS[level - 1]!;
    const no = Math.floor(people / 2) + (people % 2 ? roll(r, 2) : 0);
    const refuse = Array.from({ length: people }, (_, i) => i < no);
    const seal = roll(r, 4);
    for (let i = refuse.length - 1; i > 0; i--) {
      const j = roll(r, i + 1);
      [refuse[i], refuse[j]] = [refuse[j]!, refuse[i]!];
    }
    const travelers = refuse.map((bad, i) => {
      // Do nível 3 em diante, o limite de dias cai no meio do turno.
      const late = i >= 4;
      const maxDays = (level === 3 || level === 5) && late ? 10 : 30;
      // Do nível 4 em diante, o selo do dia também troca.
      const now = level >= 4 && late ? (seal + 1) % 4 : seal;
      return traveler(r, today, rules, maxDays, now, bad ? pick(r, rules) : null);
    });
    return { pub: { today, travelers }, secret: { broken: travelers.map((t) => fronteiraCheck(t, today)) } };
  },
  replay(_pub, secret, moves) {
    const list = moveList(moves, secret.broken.length);
    if (list.length !== secret.broken.length) throw new BadPlay('faltam decisões');
    const review = secret.broken.map((broken, i) => {
      const m = list[i];
      if (m !== null && !isInt(m, 0, 1)) throw new BadPlay('decisão inválida');
      return { chosen: m, right: m === (broken ? 0 : 1), broken };
    });
    const hits = review.filter((x) => x.right).length;
    return {
      score: clampScore((hits / review.length) * 100),
      playMs: 0,
      summary: { hits, total: review.length },
      review,
    };
  },
};
