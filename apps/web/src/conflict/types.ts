import type {
  Battle,
  Division,
  DivisionSpecs,
  FinishedBattle,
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
export interface War {
  cycle: number;
  now: string;
  nextCycleAt: string;
  config: { rules: WarRules; specs: DivisionSpecs };
  relations: (Relation & { a: string; b: string })[];
  provinces: WarProvince[];
  divisions: WarDivision[];
  battles: Battle[];
  home: { material: number; reserve: number; income: number; upkeep: number };
  me: {
    soldier: boolean;
    rank: number | null;
    rankName: string | null;
    commandSlots: number;
    commanding: number;
    vision: number;
    canStaff: boolean;
    highCommand: boolean;
  };
  services: {
    items: (ServiceDef & ServicePay & { locked: boolean })[];
    hospitalUntil: string | null;
    current: {
      id: string;
      service: string;
      status: 'andamento' | 'rota';
      endsAt: string;
      routeStarted: boolean;
    } | null;
  };
  events: { id: number; kind: string; text: string; province: string | null; at: string }[];
  reports: (FinishedBattle & { endedAt: string })[];
}
