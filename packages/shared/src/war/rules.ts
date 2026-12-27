import { z } from 'zod';

/** Parâmetros da guerra (doc 33). Ficam em `settings`; aqui só a forma e os nomes. */
export const DIVISION_KINDS = ['infantaria', 'motorizada', 'mecanizada', 'blindada'] as const;
export type DivisionKind = (typeof DIVISION_KINDS)[number];
export const DIVISION_NAME: Record<DivisionKind, string> = {
  infantaria: 'Infantaria',
  motorizada: 'Motorizada',
  mecanizada: 'Mecanizada',
  blindada: 'Blindada',
};

export const SUPPORTS = {
  engenharia: { name: 'Engenharia', effect: '+15% de defesa' },
  artilharia: { name: 'Artilharia', effect: '+15% de ataque' },
  reconhecimento: { name: 'Reconhecimento', effect: '+25% de velocidade' },
  logistica: { name: 'Logística', effect: '−30% de manutenção' },
  comunicacoes: { name: 'Comunicações', effect: '+50% na reorganização' },
} as const;
export type Support = keyof typeof SUPPORTS;
export const SUPPORT_IDS = Object.keys(SUPPORTS) as [Support, ...Support[]];

const pos = z.number().positive();
const divisionSpec = z.object({
  attack: pos,
  defense: pos,
  mobility: pos,
  /** Material bélico para formar. */
  cost: pos,
  /** Material por ciclo. */
  upkeep: z.number().min(0),
  /** Efetivo tirado da reserva. */
  manpower: pos,
  trainHours: pos,
});
export const divisionSpecsSchema = z.object({
  infantaria: divisionSpec,
  motorizada: divisionSpec,
  mecanizada: divisionSpec,
  blindada: divisionSpec,
});
export type DivisionSpecs = z.infer<typeof divisionSpecsSchema>;

export const warRulesSchema = z.object({
  /** Duração de um ciclo de combate e produção. */
  cycleMinutes: z.number().int().min(5).max(1440),
  /** Divisões de cada lado que lutam ao mesmo tempo: número maior não vence sozinho. */
  frontWidth: z.number().int().min(1).max(20),
  /** Força da guarnição local, que defende toda província mesmo sem divisões. */
  militia: z.number().min(0),
  materialPerIndustry: pos,
  /** Depósito: material guardado até quantos ciclos de produção. */
  stockCycles: pos,
  reservePerProvince: z.number().min(0),
  trainingSlots: z.number().int().min(1).max(20),
  marchMinutes: z.number().int().min(1),
  /** Material extra por apoio, em % do custo da divisão. */
  supportCostPct: z.number().min(0).max(200),
  fortCost: pos,
  fortHours: pos,
  fortMax: z.number().int().min(0).max(10),
  /** Aviso prévio entre a declaração e o primeiro combate. */
  mobilizationHours: z.number().min(0).max(240),
  truceDays: z.number().min(0).max(90),
  /** Exaustão por ciclo de guerra; em 100 vem a trégua. */
  exhaustionPerCycle: pos,
  /** Divisões que cada patente militar pode comandar (da mais baixa à mais alta). */
  commandSlots: z.array(z.number().int().min(0)).length(5),
  /** Dias sem dar ordem até a divisão voltar ao Estado-Maior. */
  commandIdleDays: pos,
  /** Alcance da visão, em fronteiras a partir da capital: civil e depois cada patente. */
  vision: z.array(z.number().int().min(0)).length(6),
});
export type WarRules = z.infer<typeof warRulesSchema>;

export interface WarConfig {
  /**
   * Pontos de efetivo da DG, vindos da população (doc 40, etapa 5). As divisões prontas e em treinamento
   * ocupam a capacidade. Sem este valor, a DG usa a reserva por território, como as outras nações.
   */
  homeCapacity?: number;
  rules: WarRules;
  specs: DivisionSpecs;
  /** Chance de um bot declarar guerra (0 desliga; 1 é o normal). */
  botAggression: number;
}

export const DEFAULT_WAR_RULES: WarRules = {
  cycleMinutes: 30,
  frontWidth: 4,
  militia: 5,
  materialPerIndustry: 1,
  stockCycles: 60,
  reservePerProvince: 0.4,
  trainingSlots: 2,
  marchMinutes: 60,
  supportCostPct: 15,
  fortCost: 120,
  fortHours: 8,
  fortMax: 3,
  mobilizationHours: 24,
  truceDays: 4,
  exhaustionPerCycle: 0.2,
  commandSlots: [0, 0, 1, 3, 6],
  commandIdleDays: 3,
  vision: [1, 1, 2, 3, 5, 99],
};
export const DEFAULT_DIVISION_SPECS: DivisionSpecs = {
  infantaria: { attack: 6, defense: 9, mobility: 1, cost: 120, upkeep: 0.8, manpower: 12, trainHours: 6 },
  motorizada: { attack: 7, defense: 7, mobility: 2, cost: 190, upkeep: 1.3, manpower: 10, trainHours: 10 },
  mecanizada: {
    attack: 10,
    defense: 10,
    mobility: 1.8,
    cost: 320,
    upkeep: 2.2,
    manpower: 10,
    trainHours: 16,
  },
  blindada: { attack: 14, defense: 9, mobility: 1.4, cost: 480, upkeep: 3.2, manpower: 8, trainHours: 24 },
};

export const VETERANCY = ['Recruta', 'Treinada', 'Regular', 'Veterana', 'Elite'] as const;
const VET_XP = [0, 15, 45, 100, 180];
export const veterancy = (xp: number) => VET_XP.filter((m) => xp >= m).length - 1;

// ───────────── Serviços militares ─────────────

/**
 * Serviços da carreira militar. Suave: cumpriu o tempo, valeu. De risco: um sorteio e depois o desafio
 * de rota; falhar em qualquer etapa leva à internação (só o afastamento: nunca tira Đ nem XP).
 */
export interface ServiceDef {
  id: string;
  name: string;
  description: string;
  risk: boolean;
  /** Patente mínima (0 a 4). */
  minRank: number;
}
/** Quatro por patente (doc 49). Os da patente anterior continuam abertos. */
export const SERVICES: ServiceDef[] = [
  {
    id: 'mantimentos',
    name: 'Transporte de mantimentos',
    description: 'Leve suprimentos do depósito à base.',
    risk: false,
    minRank: 0,
  },
  {
    id: 'manutencao',
    name: 'Manutenção de equipamentos',
    description: 'Revise viaturas e geradores na oficina.',
    risk: false,
    minRank: 0,
  },
  {
    id: 'acampamento',
    name: 'Montar acampamento',
    description: 'Firme as estacas e arme as barracas da tropa.',
    risk: false,
    minRank: 0,
  },
  {
    id: 'cozinha',
    name: 'Cozinha de campanha',
    description: 'Prepare a comida quente do acampamento.',
    risk: false,
    minRank: 0,
  },
  {
    id: 'guarda',
    name: 'Guarda da base',
    description: 'Cumpra um turno longo de vigilância.',
    risk: false,
    minRank: 1,
  },
  {
    id: 'patrulha',
    name: 'Patrulha de fronteira',
    description: 'Percorra a divisa e volte com o relatório.',
    risk: true,
    minRank: 1,
  },
  {
    id: 'radio',
    name: 'Posto de rádio',
    description: 'Ache o sinal e mantenha as bases em contato.',
    risk: false,
    minRank: 1,
  },
  {
    id: 'socorros',
    name: 'Primeiros socorros',
    description: 'Cuide dos feridos na tenda de saúde.',
    risk: false,
    minRank: 1,
  },
  {
    id: 'trincheira',
    name: 'Apoio em trincheiras',
    description: 'Abasteça uma posição avançada.',
    risk: true,
    minRank: 2,
  },
  {
    id: 'recrutas',
    name: 'Instrução de recrutas',
    description: 'Comande o treino do pelotão novo.',
    risk: false,
    minRank: 2,
  },
  {
    id: 'ponte',
    name: 'Ponte de campanha',
    description: 'Monte a travessia, tábua por tábua.',
    risk: false,
    minRank: 2,
  },
  {
    id: 'reconhecimento',
    name: 'Reconhecimento',
    description: 'Observe o terreno sem ser visto.',
    risk: true,
    minRank: 2,
  },
  {
    id: 'resgate',
    name: 'Resgate de comboio',
    description: 'Guie um comboio isolado até a linha segura.',
    risk: true,
    minRank: 3,
  },
  {
    id: 'mapa',
    name: 'Mesa de operações',
    description: 'Planeje os movimentos com os oficiais.',
    risk: false,
    minRank: 3,
  },
  {
    id: 'fortificacao',
    name: 'Reforço das defesas',
    description: 'Erga o muro da base com o guindaste.',
    risk: false,
    minRank: 3,
  },
  {
    id: 'civis',
    name: 'Evacuação de civis',
    description: 'Leve as famílias em segurança até o helicóptero.',
    risk: true,
    minRank: 3,
  },
  {
    id: 'revista',
    name: 'Revista das tropas',
    description: 'Passe a tropa em revista.',
    risk: false,
    minRank: 4,
  },
  {
    id: 'cerimonia',
    name: 'Cerimônia da bandeira',
    description: 'Conduza o hasteamento da bandeira.',
    risk: false,
    minRank: 4,
  },
  {
    id: 'exercicio',
    name: 'Exercício nacional',
    description: 'Coordene o treino dos blindados.',
    risk: false,
    minRank: 4,
  },
  {
    id: 'ajuda',
    name: 'Socorro à população',
    description: 'Lance mantimentos de paraquedas a quem precisa.',
    risk: true,
    minRank: 4,
  },
];
export const SERVICE_IDS = SERVICES.map((s) => s.id) as [string, ...string[]];
export const serviceById = (id: string) => SERVICES.find((s) => s.id === id) ?? null;

const servicePay = z.object({
  minutes: z.number().int().min(1).max(1440),
  xp: z.number().int().min(0),
  /** Material bélico entregue à DG. */
  material: z.number().min(0),
  /** Chance de sucesso do sorteio, em %. Só vale nos serviços de risco. */
  chancePct: z.number().min(0).max(100).default(100),
  hospitalHours: z.number().min(0).max(240).default(0),
});
export type ServicePay = z.infer<typeof servicePay>;
/** O combinado de um serviço em curso. `touch`: a ajuda na cena, que se tenta uma vez só. */
export type ServiceTerms = ServicePay & { touch?: 'feito' | 'acertou' };

export const DEFAULT_SERVICES: Record<string, ServicePay> = {
  mantimentos: { minutes: 20, xp: 10, material: 4, chancePct: 100, hospitalHours: 0 },
  manutencao: { minutes: 45, xp: 18, material: 8, chancePct: 100, hospitalHours: 0 },
  acampamento: { minutes: 30, xp: 13, material: 6, chancePct: 100, hospitalHours: 0 },
  cozinha: { minutes: 60, xp: 21, material: 9, chancePct: 100, hospitalHours: 0 },
  guarda: { minutes: 120, xp: 30, material: 10, chancePct: 100, hospitalHours: 0 },
  patrulha: { minutes: 30, xp: 30, material: 8, chancePct: 85, hospitalHours: 2 },
  radio: { minutes: 45, xp: 18, material: 8, chancePct: 100, hospitalHours: 0 },
  socorros: { minutes: 60, xp: 21, material: 9, chancePct: 100, hospitalHours: 0 },
  trincheira: { minutes: 45, xp: 45, material: 14, chancePct: 75, hospitalHours: 4 },
  recrutas: { minutes: 60, xp: 21, material: 9, chancePct: 100, hospitalHours: 0 },
  ponte: { minutes: 90, xp: 26, material: 12, chancePct: 100, hospitalHours: 0 },
  reconhecimento: { minutes: 40, xp: 38, material: 10, chancePct: 80, hospitalHours: 3 },
  resgate: { minutes: 60, xp: 60, material: 20, chancePct: 65, hospitalHours: 6 },
  mapa: { minutes: 60, xp: 21, material: 10, chancePct: 100, hospitalHours: 0 },
  fortificacao: { minutes: 90, xp: 26, material: 14, chancePct: 100, hospitalHours: 0 },
  civis: { minutes: 50, xp: 50, material: 16, chancePct: 70, hospitalHours: 5 },
  revista: { minutes: 45, xp: 18, material: 8, chancePct: 100, hospitalHours: 0 },
  cerimonia: { minutes: 60, xp: 21, material: 10, chancePct: 100, hospitalHours: 0 },
  exercicio: { minutes: 120, xp: 30, material: 14, chancePct: 100, hospitalHours: 0 },
  ajuda: { minutes: 60, xp: 60, material: 20, chancePct: 65, hospitalHours: 6 },
};
/** O banco pode ter a tabela de antes dos serviços novos: o que falta entra com o valor padrão. */
export const servicesSchema = z.object(
  Object.fromEntries(
    SERVICES.map((s) => [s.id, servicePay.default(DEFAULT_SERVICES[s.id]!)]),
  ) as unknown as Record<string, typeof servicePay>,
);
/** Patente mínima para formar divisões e fortificar (Capitão). Guerra e trégua são do Alto Comando. */
export const STAFF_RANK = 3;

export const ROUTE_ACTIVITY = 'militar.rota';
export const ROUTE_SIZE = 5;
export const ROUTE_ROUNDS = 5;
export const ROUTE_SECONDS = 20;
export interface RouteRound {
  /** Risco de cada casa, de 0 a 5: `risk[linha][coluna]`. */
  risk: number[][];
  /** Três rotas da esquerda para a direita: a linha em cada coluna. */
  routes: number[][];
}
export const routeRisk = (r: RouteRound, i: number) =>
  r.routes[i]!.reduce((a, row, col) => a + r.risk[row]![col]!, 0);

/** Um mapa com três rotas e uma única de menor risco. */
export function buildRouteRound(rng: () => number): { round: RouteRound; best: number } {
  for (;;) {
    const risk = Array.from({ length: ROUTE_SIZE }, () =>
      Array.from({ length: ROUTE_SIZE }, () => Math.floor(rng() * 6)),
    );
    const routes = [0, 1, 2].map((k) => {
      let row = [0, 2, 4][k]!;
      return Array.from({ length: ROUTE_SIZE }, (_, c) => {
        if (c) row = Math.max(0, Math.min(ROUTE_SIZE - 1, row + Math.floor(rng() * 3) - 1));
        return row;
      });
    });
    const round = { risk, routes };
    const sums = routes.map((_, i) => routeRisk(round, i));
    const min = Math.min(...sums);
    // A melhor vence por 2 ou mais: a resposta nunca é discutível.
    if (sums.filter((x) => x < min + 2).length === 1) return { round, best: sums.indexOf(min) };
  }
}
