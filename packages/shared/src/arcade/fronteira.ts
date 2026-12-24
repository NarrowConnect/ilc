import { BadPlay, clampScore, isInt, moveList, pick, roll, type ArcadeGame, type Rand } from './base.js';

/** Posto de Fronteira: comparar os documentos com a regra e aprovar ou recusar. Tudo é fictício. */
export const FRONTEIRA_RULES = {
  validade: 'O passaporte precisa estar dentro da validade.',
  nome: 'O nome precisa ser igual nos dois documentos.',
  numero: 'O número do passaporte precisa ser igual nos dois documentos.',
  foto: 'A foto precisa ser da pessoa no balcão.',
  prazo: 'A visita não pode passar do limite de dias.',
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
  passport: { name: string; country: string; number: string; validUntil: number; photo: TravelerLook };
  request: { name: string; number: string; reason: string; days: number };
  /** Regras em vigor para esta pessoa: podem mudar no meio do turno. */
  rules: FronteiraRule[];
  maxDays: number;
}
export interface FronteiraPublic {
  /** Dia de hoje, contado como `validUntil`. */
  today: number;
  travelers: Traveler[];
}
export interface FronteiraSecret {
  /** Regra quebrada por cada pessoa; null = pode entrar. */
  broken: (FronteiraRule | null)[];
}

export const FRONTEIRA_TRAVELERS = 7;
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
};

function traveler(
  r: Rand,
  today: number,
  rules: FronteiraRule[],
  maxDays: number,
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
    },
    request: { name: `${first} ${last}`, number, reason: pick(r, REASONS), days: 1 + roll(r, maxDays) },
    rules,
    maxDays,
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
    // Entre 3 e 4 recusas em 7: chutar sempre a mesma resposta não chega à nota mínima.
    const no = 3 + roll(r, 2);
    const refuse = Array.from({ length: FRONTEIRA_TRAVELERS }, (_, i) => i < no);
    for (let i = refuse.length - 1; i > 0; i--) {
      const j = roll(r, i + 1);
      [refuse[i], refuse[j]] = [refuse[j]!, refuse[i]!];
    }
    const travelers = refuse.map((bad, i) => {
      // No nível 3 o limite de dias cai no meio do turno.
      const maxDays = level === 3 && i >= 4 ? 10 : 30;
      return traveler(r, today, rules, maxDays, bad ? pick(r, rules) : null);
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
