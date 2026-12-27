import type { RankDays } from '../ui/RankClock';
import type {
  Battle,
  Division,
  DivisionSpecs,
  FinishedBattle,
  medalsOf,
  ProgressRules,
  Relation,
  ServiceDef,
  ServicePay,
  WarRules,
} from '@nd/shared';

/** Resposta de `GET /war`: já vem filtrada pelo alcance da patente. */
export type WarDivision = Omit<Division, 'commander'> & { mine: boolean; commanded: boolean; attack: number };
export interface WarProvince {
  id: string;
  owner: string;
  supplied: boolean;
  details: { garrison: number; fort: number; fortReadyAt: number | null; defense: number } | null;
}
/** Temporada em curso (doc 33, seção 11). */
export interface SeasonView {
  number: number;
  theme: string;
  startedAt: string;
  endsAt: string;
}
export interface War {
  cycle: number;
  now: string;
  nextCycleAt: string;
  config: { rules: WarRules; specs: DivisionSpecs };
  relations: (Relation & { a: string; b: string })[];
  provinces: WarProvince[];
  divisions: WarDivision[];
  battles: Battle[];
  season: SeasonView | null;
  home: { material: number; reserve: number; capacity: number; income: number; upkeep: number };
  me: {
    soldier: boolean;
    rank: number | null;
    rankName: string | null;
    commandSlots: number;
    commanding: number;
    marchPct: number;
    vision: number;
    canStaff: boolean;
    highCommand: boolean;
  };
  services: {
    items: (ServiceDef & ServicePay & { locked: boolean })[];
    hospitalUntil: string | null;
    /** XP a mais, em %, para quem acerta a ajuda na cena. */
    touchPct: number;
    current: {
      id: string;
      service: string;
      status: 'andamento' | 'rota';
      endsAt: string;
      routeStarted: boolean;
      startedAt: string;
      touch: 'feito' | 'acertou' | null;
      xp: number;
    } | null;
  };
  progress: {
    rules: ProgressRules;
    xp: number;
    skills: string[];
    points: { total: number; spent: number; free: number };
    streak: number;
    servedToday: boolean;
    weekly: { done: number; goal: number; material: number };
    promotion: {
      nextRank: number | null;
      xp: { have: number; need: number; ok: boolean };
      days: RankDays;
      joinedAt: string | null;
      missions: { have: number; need: number; ok: boolean };
      exam: { ok: boolean; needPct: number };
      vacancy: { ok: boolean };
      eligible: boolean;
    } | null;
    medals: ReturnType<typeof medalsOf>;
  };
  events: { id: number; kind: string; text: string; province: string | null; at: string }[];
  reports: (FinishedBattle & { endedAt: string })[];
}
