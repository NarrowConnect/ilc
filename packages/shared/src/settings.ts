import { DEFAULT_FURNITURE_COSTS } from './furniture.js';
import { DEFAULT_INCIDENT_RULES } from './incidents.js';
import {
  DEFAULT_IMPORT_PRICES,
  DEFAULT_FLIGHT_RULES,
  DEFAULT_SHIP_RULES,
  DEFAULT_TRAIN_RULES,
} from './port.js';
import { DEFAULT_TOWN_RULES, DEFAULT_TOWN_WORKS } from './town.js';
import { DEFAULT_PUSH_RULES } from './push.js';
import { DEFAULT_SQUAD_RULES } from './squads.js';
import { DEFAULT_PLAN_RULES } from './plan.js';
import { DEFAULT_CAREER_SKILLS } from './career-skills.js';
import { DEFAULT_PROGRESS } from './war/skills.js';
import { DEFAULT_DIVISION_SPECS, DEFAULT_SERVICES, DEFAULT_WAR_RULES } from './war/rules.js';
/**
 * Catálogo de parâmetros da Nação Digital, semeado na tabela `settings`.
 * Valores monetários em CENTAVOS. `status` indica se o valor foi aprovado no planejamento
 * ou se é ilustrativo (precisa de balanceamento antes de valer de verdade).
 * Referências de seção: docs/01_PROJETO_NACAO_DIGITAL.md.
 */
export type SettingStatus = 'aprovado' | 'ilustrativo' | 'pendente';

export interface SettingDef {
  key: string;
  value: unknown;
  description: string;
  status: SettingStatus;
  ref: string;
  /** Como a tela de Configuração mostra e edita o número. Sem `unit`: número simples. */
  unit?: SettingUnit;
}

/** money = centavos (mostra Đ); seconds = duração; bps = pontos-base (100 = 1%); pct = porcentagem. */
export type SettingUnit = 'money' | 'seconds' | 'bps' | 'pct';

export const DEFAULT_SETTINGS: readonly SettingDef[] = [
  // Cidadania e moeda
  {
    key: 'citizen.initial_balance',
    value: 500_00,
    unit: 'money',
    description: 'Capital inicial por cidadão (Đ500)',
    status: 'aprovado',
    ref: '9.2',
  },
  {
    key: 'citizen.initial_plots',
    value: 1,
    description: 'Terrenos iniciais por cidadão',
    status: 'ilustrativo',
    ref: '9.2 / 13.2',
  },
  {
    key: 'citizen.id_prefix',
    value: 'DG-',
    description: 'Prefixo do registro nacional (DG-000001)',
    status: 'aprovado',
    ref: '7.1',
  },

  {
    key: 'bcd.initial_issuance',
    value: 10_000_000_00,
    unit: 'money',
    description:
      'Ato de emissão inicial BCD → Tesouro (Đ10.000.000); cobre aberturas e rendas até o orçamento da Fase 5',
    status: 'aprovado',
    ref: '9.1',
  },
  {
    key: 'bcd.initial_split_bps',
    value: { reserva: 8000, tesouro: 1500, npc: 500 },
    description: 'Distribuição da emissão inicial: Reserva do BCD, Tesouro e fundo do Mercado Nacional',
    status: 'aprovado',
    ref: 'doc 40, etapa 2',
  },
  {
    key: 'bcd.release_rules',
    value: {
      treasuryFloorCents: 200_000_00,
      treasuryReleaseCents: 500_000_00,
      npcFloorCents: 50_000_00,
      npcReleaseCents: 100_000_00,
    },
    description:
      'Liberação da Reserva do BCD: quando o Tesouro ou o fundo do Mercado fica abaixo do piso, recebe esta parcela (não é emissão)',
    status: 'ilustrativo',
    ref: 'doc 40, etapa 2',
  },

  // Renda cidadã (PRBC — Modelo C)
  {
    key: 'prbc.guaranteed_daily',
    value: 10_00,
    unit: 'money',
    description: 'Renda garantida diária, mesmo desconectado',
    status: 'aprovado',
    ref: '10.1',
  },
  {
    key: 'prbc.complementary_daily',
    value: 10_00,
    unit: 'money',
    description: 'Renda complementar pela 1ª atividade do dia',
    status: 'aprovado',
    ref: '10.1',
  },
  {
    key: 'economy.daily_reward_cap',
    value: 300_00,
    unit: 'money',
    description:
      'Teto global diário das recompensas recorrentes que criam dinheiro, somando todas as fontes (renda cidadã, vendas, salários e premiações ficam fora)',
    status: 'aprovado',
    ref: 'doc 40, etapa 1',
  },
  {
    key: 'economy.weekly_goal_days',
    value: 5,
    description: 'Meta semanal flexível: dias com atividade na semana. Perder um dia não zera nada',
    status: 'ilustrativo',
    ref: '10.3',
  },

  // Recompensas por atividade (Đ)
  {
    key: 'rewards.minigame',
    value: 20_00,
    unit: 'money',
    description: 'Minigame comum',
    status: 'aprovado',
    ref: '10.2',
  },
  {
    key: 'rewards.quiz',
    value: 30_00,
    unit: 'money',
    description:
      'Quiz por nota (valor-base antigo). Desde 18/12/2026 os quizzes da Escola não usam: o Diário paga por acerto e o Constitucional, aceleradores',
    status: 'ilustrativo',
    ref: '10.2',
  },
  {
    key: 'rewards.quiz_daily_per_hit',
    value: 10_00,
    description:
      'Quiz Diário: Đ por acerto (5 perguntas). Fica fora do teto global: tem teto próprio (rewards.quiz_daily_cap)',
    status: 'aprovado',
    ref: 'doc 12, cap. 02',
    unit: 'money',
  },
  {
    key: 'rewards.quiz_daily_cap',
    value: 50_00,
    description:
      'Teto diário próprio do Quiz Diário (Đ50). Decidido em 18/12/2026: não conta no teto global de recompensas',
    status: 'aprovado',
    ref: 'doc 12, cap. 02',
    unit: 'money',
  },
  {
    key: 'arcade.open',
    value: 1,
    description: 'Novos mini jogos abertos aos cidadãos (1 liga, 0 desliga). A administração joga sempre',
    status: 'aprovado',
    ref: 'doc 42',
  },
  {
    key: 'limits.minigames_per_day',
    value: 5,
    description: 'Partidas pagas por dia somando os mini jogos comuns; as seguintes são treino',
    status: 'aprovado',
    ref: 'doc 40, etapa 1',
  },
  {
    key: 'limits.missions_paid_per_day',
    value: 1,
    description: 'Missões profissionais que pagam Đ por dia; as seguintes rendem só XP',
    status: 'aprovado',
    ref: 'doc 40, etapa 1',
  },
  {
    key: 'limits.contracts_paid_per_day',
    value: 2,
    description: 'Contratos pagos por dia (reservado: ainda não há atividade de contrato)',
    status: 'aprovado',
    ref: 'doc 40, etapa 1',
  },
  {
    key: 'limits.quiz_diario_per_day',
    value: 1,
    description: 'Partidas pagas do Quiz Diário por dia (5 perguntas cada); as seguintes são treino',
    status: 'aprovado',
    ref: 'doc 12, cap. 02',
  },
  {
    key: 'limits.quiz_constitucional_per_day',
    value: 1,
    description: 'Partidas do Quiz Constitucional que dão aceleradores por dia (5 perguntas cada)',
    status: 'aprovado',
    ref: 'doc 12, cap. 04',
  },

  // Aceleradores (doc 12, cap. 04)
  {
    key: 'accelerators.parcel_divisor',
    value: 15,
    description: 'Cada parcela tira duração ÷ 15 (5 parcelas = 1/3 da duração)',
    status: 'aprovado',
    ref: 'doc 12, cap. 04',
  },
  {
    key: 'careers.skills',
    value: DEFAULT_CAREER_SKILLS,
    description:
      'Habilidades das carreiras civis: XP por ponto, custo de cada degrau e quanto cada degrau soma ao efeito, em % (máximo 20 por degrau)',
    status: 'aprovado',
    ref: 'doc 34 §8',
  },
  {
    key: 'plan.rules',
    value: DEFAULT_PLAN_RULES,
    description:
      'Plano do dia: áreas diferentes para fechar o dia, parcelas de acelerador universal por dia e ao concluir os primeiros passos',
    status: 'ilustrativo',
    ref: 'doc 34',
  },
  {
    key: 'spy.accelerators_per_match',
    value: 1,
    description: 'Infiltrados: aceleradores universais por partida terminada, ganhando ou perdendo',
    status: 'aprovado',
    ref: 'doc 39',
  },
  {
    key: 'spy.accelerators_daily_cap',
    value: 10,
    description: 'Infiltrados: máximo de aceleradores que uma pessoa ganha por dia jogando',
    status: 'aprovado',
    ref: 'doc 39',
  },
  {
    key: 'spy.reward_per_match',
    value: 10_00,
    unit: 'money',
    description:
      'Infiltrados: Đ por partida terminada. Só paga quando os limites diário e semanal estiverem definidos',
    status: 'ilustrativo',
    ref: 'doc 39',
  },
  {
    key: 'spy.reward_daily_cap',
    value: 0,
    unit: 'money',
    description: 'Infiltrados: teto diário de Đ, próprio do jogo. Em zero, o jogo não paga Đ',
    status: 'pendente',
    ref: 'doc 39',
  },
  {
    key: 'spy.reward_weekly_cap',
    value: 0,
    unit: 'money',
    description: 'Infiltrados: teto de Đ por semana (segunda a domingo). Em zero, o jogo não paga Đ',
    status: 'pendente',
    ref: 'doc 39',
  },
  {
    key: 'spy.min_match_seconds',
    value: 120,
    unit: 'seconds',
    description: 'Infiltrados: partida mais curta que isto não dá prêmio',
    status: 'ilustrativo',
    ref: 'doc 39',
  },
  {
    key: 'spy.same_group_daily',
    value: 10,
    description:
      'Infiltrados: partidas por dia com o mesmo grupo (metade das pessoas ou mais) que dão prêmio e contam para medalhas. Em zero, sem limite',
    status: 'ilustrativo',
    ref: 'doc 39',
  },
  {
    key: 'spy.text_block_days',
    value: 7,
    description: 'Infiltrados: dias só com frases prontas depois de uma denúncia procedente',
    status: 'ilustrativo',
    ref: 'doc 39',
  },
  {
    key: 'squads.rules',
    value: DEFAULT_SQUAD_RULES,
    description:
      'Esquadrões: pessoas por grupo, meta semanal em dias completos (somando todos), dias próprios para receber e parcelas de acelerador por pessoa',
    status: 'ilustrativo',
    ref: 'doc 34 §10',
  },
  {
    key: 'accelerators.max_parcels_per_project',
    value: 5,
    description: 'Teto de parcelas aplicadas num mesmo projeto, somando todos os cidadãos (5 = 1/3)',
    status: 'aprovado',
    ref: 'doc 12, cap. 04',
  },

  // Empresas (CNE) e Mercado Nacional — doc 14 (decisões de 18/12/2026)
  {
    key: 'cne.lot_price',
    value: 100_00,
    unit: 'money',
    description: 'Preço do lote para abrir empresa (pago ao Tesouro)',
    status: 'aprovado',
    ref: 'doc 14',
  },
  {
    key: 'cne.max_per_citizen',
    value: 1,
    description: 'Quantas empresas cada cidadão pode ter',
    status: 'ilustrativo',
    ref: 'doc 14',
  },
  {
    key: 'cne.levels',
    value: [
      { level: 1, name: 'Microempresa', costCents: 500_00, multiplier: 1 },
      { level: 2, name: 'Pequena empresa', costCents: 2_500_00, multiplier: 2 },
      { level: 3, name: 'Média empresa', costCents: 10_000_00, multiplier: 4 },
      { level: 4, name: 'Grande empresa', costCents: 50_000_00, multiplier: 8 },
      { level: 5, name: 'Corporação', costCents: 200_000_00, multiplier: 16 },
    ],
    description:
      'Níveis da empresa: o nível I é o capital inicial (vai para a conta da empresa); os seguintes custam o valor (pago ao Tesouro) e multiplicam a produção',
    status: 'aprovado',
    ref: '12.3',
  },
  {
    key: 'cne.activities',
    value: {
      fazenda: { input: null, output: { product: 'trigo', qty: 100 }, seconds: 8 * 3600 },
      moinho: {
        input: { product: 'trigo', qty: 100 },
        output: { product: 'farinha', qty: 80 },
        seconds: 6 * 3600,
      },
      padaria: {
        input: { product: 'farinha', qty: 40 },
        output: { product: 'pao', qty: 100 },
        seconds: 4 * 3600,
      },
      madeireira: { input: null, output: { product: 'madeira', qty: 100 }, seconds: 8 * 3600 },
      serraria: {
        input: { product: 'madeira', qty: 100 },
        output: { product: 'tabua', qty: 70 },
        seconds: 6 * 3600,
      },
      mineradora: { input: null, output: { product: 'minerio', qty: 100 }, seconds: 8 * 3600 },
      siderurgica: {
        input: { product: 'minerio', qty: 100 },
        output: { product: 'aco', qty: 60 },
        seconds: 6 * 3600,
      },
      marcenaria: {
        input: { product: 'tabua', qty: 40 },
        output: { product: 'moveis', qty: 20 },
        seconds: 4 * 3600,
      },
      fabrica_maquinas: {
        input: { product: 'aco', qty: 40 },
        output: { product: 'maquinas', qty: 20 },
        seconds: 5 * 3600,
      },
    },
    description: 'Receita de um ciclo de produção por atividade (insumo, produto e duração em segundos)',
    status: 'aprovado',
    ref: '12.2 / 12.4',
  },
  {
    key: 'cne.special_recipes',
    value: {
      padaria: {
        input: { product: 'farinha', qty: 40 },
        output: { product: 'pao_especial', qty: 60 },
        seconds: 6 * 3600,
      },
    },
    description: 'Receita especial que o dono da etapa pode escolher no lugar da comum',
    status: 'ilustrativo',
    ref: 'doc 53, etapa 8',
  },
  {
    key: 'cne.machines',
    value: { qty: 5, speedPct: 10, days: 7 },
    description:
      'Máquinas instaladas: quantas por etapa no nível I (sobe com o nível), quanto o ciclo encurta (%) e por quantos dias',
    status: 'ilustrativo',
    ref: 'doc 53, etapa 8',
  },
  {
    key: 'cnp.furniture',
    value: DEFAULT_FURNITURE_COSTS,
    description: 'Móveis que cada enfeite de terreno gasta do depósito de uma empresa do dono',
    status: 'ilustrativo',
    ref: 'doc 53, etapa 8',
  },
  {
    key: 'cne.expansions',
    value: [
      { costCents: 2_500_00, seconds: 24 * 3600 },
      { costCents: 4_500_00, seconds: 48 * 3600 },
    ],
    description:
      'Ampliação da empresa: preço (pago ao Tesouro) e tempo de obra da segunda etapa e da terceira, em qualquer cadeia',
    status: 'aprovado',
    ref: 'doc 53, etapa 5',
  },
  {
    key: 'cne.expansions_open',
    value: 1,
    description: 'Novas ampliações de empresas: 1 liga, 0 desliga. Quem já ampliou continua produzindo',
    status: 'ilustrativo',
    ref: 'doc 53, etapa 5',
  },
  {
    key: 'cne.active_bonus_pct',
    value: 20,
    unit: 'pct',
    description: 'Bônus de produção do ciclo quando o dono concluiu alguma atividade no dia',
    status: 'ilustrativo',
    ref: '12.4',
  },
  {
    key: 'cne.max_staff_by_level',
    value: [2, 4, 8, 16, 32],
    description: 'Vagas de funcionários por nível da empresa (I a V)',
    status: 'ilustrativo',
    ref: 'doc 16, F5-1',
  },
  {
    key: 'cne.team_bonus_pct',
    value: 60,
    unit: 'pct',
    description:
      'Produção a mais com a equipe completa, em qualquer nível. Cada funcionário responde pela sua parte das vagas, e o insumo sobe junto',
    status: 'aprovado',
    ref: 'doc 46, seção 3',
  },
  {
    key: 'cne.staff_level_days',
    value: 7,
    description:
      'Dias trabalhados para o funcionário poder treinar e subir um nível. Conta o dia com ao menos um ciclo terminado',
    status: 'aprovado',
    ref: 'doc 46, seção 4',
  },
  {
    key: 'cne.staff_training_costs',
    value: [60_00, 90_00, 120_00],
    unit: 'money',
    description:
      'Preço de cada treino, pago pela empresa ao Tesouro. O tamanho da lista é o máximo de habilidades por funcionário',
    status: 'aprovado',
    ref: 'doc 46, seção 4',
  },
  {
    key: 'cne.skill_production_pct',
    value: 20,
    unit: 'pct',
    description:
      'Habilidade Produção: quanto a equipe completa produz a mais se cada um a escolher uma vez. O insumo sobe junto',
    status: 'aprovado',
    ref: 'doc 46, seção 4',
  },
  {
    key: 'cne.skill_speed_pct',
    value: 10,
    unit: 'pct',
    description: 'Habilidade Rapidez: quanto o ciclo encurta se cada um a escolher uma vez',
    status: 'aprovado',
    ref: 'doc 46, seção 4',
  },
  {
    key: 'cne.skill_auto_per_day',
    value: 2,
    description: 'Habilidade Automático: ciclos por dia que começam sozinhos se cada um a escolher uma vez',
    status: 'aprovado',
    ref: 'doc 46, seção 4',
  },
  {
    key: 'jobs.reference_wages',
    value: {
      fazenda: 45_00,
      moinho: 75_00,
      padaria: 90_00,
      madeireira: 50_00,
      serraria: 80_00,
      mineradora: 60_00,
      siderurgica: 100_00,
      marcenaria: 90_00,
      fabrica_maquinas: 110_00,
    },
    description: 'Salário diário de um funcionário por atividade (pago do caixa da empresa)',
    status: 'ilustrativo',
    ref: '11.3',
  },
  {
    key: 'payroll.margin_pct',
    value: 20,
    unit: 'pct',
    description:
      'Folha das empresas: parte do lucro novo do dia que vai para a equipe completa. Cada funcionário recebe pela sua parte das vagas',
    status: 'aprovado',
    ref: 'doc 46, seção 3',
  },
  {
    key: 'bankruptcy.grace_days',
    value: 7,
    description:
      'Dias seguidos com funcionário suspenso por falta de caixa até a empresa entrar em recuperação',
    status: 'ilustrativo',
    ref: 'doc 16, F5-2',
  },
  {
    key: 'bankruptcy.recovery_days',
    value: 14,
    description: 'Prazo da recuperação; vencido sem sair da insolvência, a empresa é encerrada',
    status: 'ilustrativo',
    ref: 'doc 16, F5-2',
  },
  {
    key: 'bankruptcy.liquidation_discount_pct',
    value: 30,
    unit: 'pct',
    description: 'Deságio sobre o preço de referência na venda do estoque ao encerrar a empresa',
    status: 'ilustrativo',
    ref: 'doc 16, F5-2',
  },
  {
    key: 'pop.size',
    value: 100_000,
    description: 'População virtual da DG (base da demanda do Mercado Nacional)',
    status: 'aprovado',
    ref: 'doc 03, Fase 5',
  },
  {
    key: 'pop.growth_bps_per_year',
    value: 200,
    unit: 'bps',
    description: 'Crescimento anual da população virtual (100 = 1%), composto por dia de jogo',
    status: 'aprovado',
    ref: 'doc 16, F5-6',
  },
  {
    key: 'pop.days_per_year',
    value: 4,
    description: 'Quantos dias reais valem um ano simulado',
    status: 'aprovado',
    ref: 'doc 03, Fase 5',
  },
  {
    key: 'pop.active_share_pct',
    value: 60,
    unit: 'pct',
    description: 'Parte da população em idade ativa: é a mão de obra que as empresas podem contratar',
    status: 'aprovado',
    ref: 'doc 16, F5-6',
  },
  {
    key: 'market.reference_prices',
    value: {
      trigo: 60,
      farinha: 170,
      pao: 130,
      madeira: 50,
      tabua: 170,
      minerio: 60,
      aco: 220,
      pao_especial: 260,
      moveis: 650,
      maquinas: 800,
    },
    description:
      'Preço de referência inicial por unidade, em centavos. O Mercado Nacional compra abaixo dele e vende acima',
    status: 'aprovado',
    ref: 'doc 46, seção 2',
  },
  {
    key: 'market.prices_since',
    value: '2000-01-01T00:00:00.000Z',
    description:
      'Quando os preços iniciais passaram a valer. Negociações, referências e cestas de inflação anteriores não contam',
    status: 'aprovado',
    ref: 'doc 46, seção 7',
  },
  {
    key: 'market.product_categories',
    value: {
      trigo: 'common',
      farinha: 'essential',
      pao: 'essential',
      madeira: 'common',
      tabua: 'essential',
      minerio: 'common',
      aco: 'strategic',
      pao_especial: 'common',
      moveis: 'common',
      maquinas: 'strategic',
    },
    description: 'Categoria de cada produto no Mercado entre jogadores: strategic, essential ou common',
    status: 'aprovado',
    ref: 'doc 16, F5-4',
  },
  {
    key: 'market.price_bands_pct',
    value: { common: 30, essential: 20, strategic: 15 },
    description: 'Faixa de preço das ordens em torno da referência vigente, por categoria do produto (%)',
    status: 'aprovado',
    ref: 'doc 40, etapa 2',
  },
  {
    key: 'market.ref_max_step_pct',
    value: 5,
    unit: 'pct',
    description: 'Quanto a referência de um produto pode mudar por dia real, para cima ou para baixo',
    status: 'aprovado',
    ref: 'doc 40, etapa 2',
  },
  {
    key: 'market.ref_pair_trades',
    value: 3,
    description:
      'Negociações entre as mesmas duas empresas no dia que contam para a referência (evita preço combinado)',
    status: 'aprovado',
    ref: 'doc 40, etapa 2',
  },
  {
    key: 'market.max_open_orders',
    value: 10,
    description: 'Máximo de ordens abertas por empresa no Mercado entre jogadores',
    status: 'aprovado',
    ref: 'doc 16, F5-4',
  },
  {
    key: 'market.order_valid_days',
    value: [1, 3, 7],
    description: 'Prazos, em dias, que a pessoa pode escolher para um anúncio no Mercado entre jogadores',
    status: 'aprovado',
    ref: 'doc 14, seção 15',
  },
  {
    key: 'market.ref_window_trades',
    value: 20,
    description: 'Quantas negociações recentes entram no preço de referência de um produto',
    status: 'aprovado',
    ref: 'doc 16, F5-4',
  },
  {
    key: 'market.npc_demand_per_1000',
    value: {
      trigo: 60,
      farinha: 40,
      pao: 80,
      madeira: 40,
      tabua: 30,
      minerio: 40,
      aco: 25,
      pao_especial: 5,
      moveis: 8,
      maquinas: 6,
    },
    description:
      'Consumo diário por mil habitantes: quanto o Mercado Nacional compra por dia (somando todos)',
    status: 'aprovado',
    ref: 'doc 14',
  },
  {
    key: 'market.npc_supply_per_day',
    value: {
      trigo: 6000,
      farinha: 3000,
      pao: 0,
      madeira: 4000,
      tabua: 0,
      minerio: 4000,
      aco: 0,
      pao_especial: 0,
      moveis: 0,
      maquinas: 0,
    },
    description: 'Quanto o Mercado Nacional vende por dia a empresas que precisam de insumo',
    status: 'aprovado',
    ref: 'doc 14',
  },
  {
    key: 'market.citizen_daily_quota',
    value: {
      trigo: 50,
      farinha: 40,
      pao: 0,
      madeira: 50,
      tabua: 20,
      minerio: 50,
      aco: 10,
      pao_especial: 0,
      moveis: 5,
      maquinas: 3,
    },
    description:
      'Recursos do dia: quanto cada cidadão sempre pode comprar do Mercado Nacional por dia, mesmo quando a oferta nacional acaba',
    status: 'ilustrativo',
    ref: 'doc 14, seção 17',
  },
  {
    key: 'market.npc_supply_decay_per_1000',
    value: 500,
    description:
      'Quanto a oferta diária do Mercado Nacional recua a cada 1.000 unidades produzidas por jogadores nos últimos 7 dias',
    status: 'ilustrativo',
    ref: 'doc 16, F5-5',
  },
  {
    key: 'market.npc_supply_floor_pct',
    value: 20,
    unit: 'pct',
    description:
      'Piso da oferta do Mercado Nacional, em % da oferta base, mesmo com muita produção de jogadores',
    status: 'ilustrativo',
    ref: 'doc 16, F5-5',
  },
  {
    key: 'market.npc_margins_bps',
    value: { common: 2000, essential: 1500, strategic: 1000 },
    description: 'Margem do Mercado Nacional por categoria: compra abaixo e vende acima da referência',
    status: 'aprovado',
    ref: 'doc 40, etapa 2',
  },

  // Construção no terreno (CNP)
  {
    key: 'cnp.build_levels',
    value: [
      { level: 1, name: 'Casa simples', costCents: 500_00, seconds: 6 * 3600 },
      {
        level: 2,
        name: 'Casa média',
        costCents: 1500_00,
        seconds: 24 * 3600,
        materials: { tabua: 100 },
      },
      {
        level: 3,
        name: 'Casa grande',
        costCents: 4000_00,
        seconds: 72 * 3600,
        materials: { tabua: 200, aco: 40 },
      },
    ],
    description:
      'Níveis da construção no terreno: custo em Đ (pago ao Tesouro), materiais do estoque das empresas do dono e duração real de cada obra',
    status: 'aprovado',
    ref: '13.2 / doc 12, cap. 04',
  },
  {
    key: 'rewards.mission_professional',
    value: 100_00,
    unit: 'money',
    description: 'Missão profissional',
    status: 'aprovado',
    ref: '10.2',
  },
  {
    key: 'rewards.contract',
    value: 40_00,
    unit: 'money',
    description: 'Contrato avulso pago por NPC/Tesouro',
    status: 'aprovado',
    ref: '10.2',
  },

  // Indicadores cívicos
  {
    key: 'civic.initial_score',
    value: 100,
    description: 'ILC inicial (escala 0–100)',
    status: 'aprovado',
    ref: '2.3',
  },
  {
    key: 'civic.classes',
    value: [
      { cls: 'A', min: 90, label: 'Excelência' },
      { cls: 'B', min: 75, label: 'Regularidade' },
      { cls: 'C', min: 50, label: 'Atenção' },
      { cls: 'D', min: 25, label: 'Irregularidade' },
      { cls: 'E', min: 0, label: 'Situação crítica' },
    ],
    description: 'Classes de conformidade ILC/ICF',
    status: 'aprovado',
    ref: '2.3',
  },
  {
    key: 'sarc.categories',
    value: [
      { cat: 'I', points: 2, validityDays: 30 },
      { cat: 'II', points: 5, validityDays: 60 },
      { cat: 'III', points: 10, validityDays: 90 },
      { cat: 'IV', points: 20, validityDays: 180 },
      { cat: 'V', points: 40, validityDays: null },
    ],
    description: 'Categorias SARC: perda proposta e validade da advertência',
    status: 'ilustrativo',
    ref: '4.1',
  },
  {
    key: 'srr.appeal_deadlines_days',
    value: { warning: 15, points_loss: 30, fiscal_class: 30 },
    description: 'Prazos de recurso ao SRR',
    status: 'ilustrativo',
    ref: '6.1',
  },
  {
    key: 'srr.rehabilitation_days',
    value: { I: 30, II: 60, III: 90, IV: 180, V: 365 },
    description: 'Período mínimo do Programa Nacional de Reabilitação',
    status: 'ilustrativo',
    ref: '6.2',
  },
  {
    key: 'merit.pmc_by_category',
    value: { I: 5, II: 10, III: 25, IV: 50, V: 100 },
    description: 'PMC por categoria de mérito',
    status: 'ilustrativo',
    ref: '5.2',
  },

  // Carreiras

  // Tributos
  {
    key: 'tax.ir_brackets',
    value: [
      { upTo: 1_000_00, rateBps: 0 },
      { upTo: 3_000_00, rateBps: 500 },
      { upTo: 10_000_00, rateBps: 1000 },
      { upTo: null, rateBps: 1500 },
    ],
    description: 'IR progressivo mensal (faixas em centavos, alíquota em pontos-base)',
    status: 'aprovado',
    ref: '14.2',
  },
  {
    key: 'tax.ile_bps',
    value: 1000,
    unit: 'bps',
    description:
      'ILE — imposto sobre o lucro da empresa, provisionado por dia e cobrado a cada período fiscal',
    status: 'aprovado',
    ref: '14.1',
  },
  {
    key: 'tax.ic_bps',
    value: 500,
    unit: 'bps',
    description: 'IC — imposto sobre a comercialização, retido em cada venda da empresa (doc 15)',
    status: 'aprovado',
    ref: '14.1',
  },
  {
    key: 'tax.ipi_monthly_bps',
    value: 50,
    unit: 'bps',
    description: 'Imposto sobre Patrimônio Imobiliário (0,5% por período fiscal)',
    status: 'aprovado',
    ref: '14.1',
  },
  {
    key: 'tax.period_days',
    value: 30,
    description: 'Duração do período fiscal: ILE, IPI e IR fecham a cada tantos dias reais',
    status: 'aprovado',
    ref: 'doc 40, etapa 2',
  },
  {
    key: 'tax.period_anchor',
    value: '2026-12-24',
    description: 'Primeiro dia do primeiro período fiscal. Nada antes dele é cobrado',
    status: 'aprovado',
    ref: 'doc 40, etapa 2',
  },

  // Orçamento público (SNOP) — doc 16, F5-10
  {
    key: 'budget.allocation_bps',
    value: {
      defesa: 1500,
      renda: 1500,
      salarios: 1500,
      infraestrutura: 1200,
      desenvolvimento: 800,
      ciencia: 500,
      esportes_cultura: 300,
      saude: 1000,
      educacao: 1000,
      reserva: 700,
    },
    description:
      'Dotação do orçamento por ministério, em pontos-base (soma 10.000 = 100%). A sobra de centavos vai para a reserva',
    status: 'aprovado',
    ref: 'doc 16, F5-10',
  },
  {
    key: 'budget.large_expense_cents',
    value: 5_000_00,
    unit: 'money',
    description: 'Despesa pública acima deste valor precisa da aprovação de outro administrador',
    status: 'aprovado',
    ref: 'doc 16, F5-10',
  },

  // Pesquisa e desenvolvimento — doc 16 §4 e doc 20
  {
    key: 'research.slots_base',
    value: 1,
    description: 'Vagas de pesquisa simultâneas sem nenhuma instalação',
    status: 'aprovado',
    ref: 'doc 16, F6-2',
  },
  {
    key: 'research.facility_slots',
    value: { universidade: 1, laboratorio: 1 },
    description: 'Vagas de pesquisa que cada instalação ativa abre, por tipo',
    status: 'aprovado',
    ref: 'doc 16, F6-2',
  },
  {
    key: 'research.pp_per_hour',
    value: { basica: 4, universidade: 12, laboratorio: 8 },
    description:
      'Pontos de Pesquisa (PP) por hora da vaga básica e de cada instalação ativa, para a pesquisa ligada a ela',
    status: 'aprovado',
    ref: 'doc 16, F6-4',
  },
  {
    key: 'research.active_pp_project_daily_cap',
    value: 250,
    description:
      'Teto diário nacional de PP ativo por projeto (soma de todos os cidadãos): mantém o PP ativo como complemento do passivo',
    status: 'aprovado',
    ref: 'doc 20, simulação',
  },
  {
    key: 'research.health_base',
    value: 50,
    description: 'Indicador nacional de saúde sem nenhuma tecnologia (0 a 100)',
    status: 'aprovado',
    ref: 'doc 16 §4.6',
  },
  {
    key: 'research.reward_per_activity',
    value: 20_00,
    unit: 'money',
    description: 'Análise de Dados: Đ por partida paga, proporcional à nota. O Đ vem do Tesouro, nunca de PP',
    status: 'aprovado',
    ref: 'doc 20',
  },
  {
    key: 'research.reward_cap',
    value: 40_00,
    unit: 'money',
    description: 'Teto diário do Đ da pesquisa, contado também dentro do teto global de recompensas',
    status: 'aprovado',
    ref: 'doc 16, Q6.3',
  },
  {
    key: 'research.pp_per_activity',
    value: 50,
    description: 'PP que uma partida paga de Análise de Dados dá ao projeto escolhido, proporcional à nota',
    status: 'aprovado',
    ref: 'doc 20',
  },
  {
    key: 'research.active_pp_daily_cap',
    value: 150,
    description: 'Teto diário de PP ativo por cidadão (evita farm e deixa o PP passivo dominante)',
    status: 'aprovado',
    ref: 'doc 16, F6-7',
  },
  {
    key: 'limits.research_per_day',
    value: 3,
    description: 'Partidas pagas de Análise de Dados por dia; as seguintes são treino (sem PP e sem Đ)',
    status: 'aprovado',
    ref: 'doc 20',
  },
  {
    key: 'research.cancel_refund_pct',
    value: 100,
    unit: 'pct',
    description: 'Cancelamento de uma pesquisa: devolução da parte do custo que ainda não foi consumida',
    status: 'aprovado',
    ref: 'doc 16, Q6.4',
  },

  // Carreiras e XP (doc 21)
  {
    key: 'careers.ranks',
    value: {
      xp: [0, 150, 400, 800, 1500],
      minDays: [0, 3, 7, 8, 12],
      vacancies: [0, 0, 0, 10, 3],
      missions: [0, 2, 4, 8, 12],
    },
    description:
      'Patentes (iguais em todas as carreiras): XP mínimo, dias mínimos na patente anterior, vagas por patente (0 = sem limite) e missões exigidas na patente anterior',
    status: 'aprovado',
    ref: 'doc 01 §8.2',
  },
  {
    key: 'careers.salaries',
    value: {
      jurista: [75_00, 140_00, 225_00, 350_00, 500_00],
      cientista: [70_00, 125_00, 200_00, 315_00, 450_00],
      engenheiro: [65_00, 120_00, 190_00, 300_00, 425_00],
      militar: [60_00, 110_00, 180_00, 280_00, 400_00],
      economista: [60_00, 110_00, 180_00, 280_00, 400_00],
      industrial: [50_00, 100_00, 160_00, 245_00, 350_00],
      policia: [50_00, 100_00, 160_00, 245_00, 350_00],
      bombeiro: [50_00, 100_00, 160_00, 245_00, 350_00],
    },
    description:
      'Salário diário por carreira, da 1ª à 5ª patente, em centavos. Cada pessoa recebe só o maior; pago pelo Tesouro, fora do teto diário',
    status: 'ilustrativo',
    ref: 'doc 21',
  },
  {
    key: 'careers.salary_idle_days',
    value: 7,
    description: 'Dias sem abrir o jogo até o salário da carreira pausar (0 = nunca pausa)',
    status: 'ilustrativo',
    ref: 'doc 21',
  },
  {
    key: 'careers.admission_pass_pct',
    value: 60,
    unit: 'pct',
    description: 'Nota mínima da prova de admissão (10 questões)',
    status: 'aprovado',
    ref: 'doc 01 §8',
  },
  {
    key: 'careers.promotion_pass_pct',
    value: 80,
    unit: 'pct',
    description: 'Nota mínima do exame de promoção (doc 12)',
    status: 'aprovado',
    ref: 'doc 12',
  },
  {
    key: 'careers.exam_questions',
    value: 10,
    description: 'Questões da prova de admissão e do exame de promoção',
    status: 'aprovado',
    ref: 'doc 01 §8',
  },
  {
    key: 'careers.exam_retry_hours',
    value: 12,
    description: 'Intervalo mínimo entre duas tentativas do mesmo exame, em horas',
    status: 'aprovado',
    ref: 'doc 12',
  },
  {
    key: 'careers.exam_valid_days',
    value: 30,
    description: 'Dias em que uma aprovação (admissão ou promoção) ainda vale para ingressar ou promover',
    status: 'aprovado',
    ref: 'doc 21',
  },
  {
    key: 'xp.quiz_per_hit',
    value: 10,
    description: 'XP por acerto no Quiz Profissional (doc 12)',
    status: 'aprovado',
    ref: 'doc 12',
  },
  {
    key: 'xp.daily_cap_quiz',
    value: 50,
    description: 'Teto diário de XP vindo do Quiz Profissional (por carreira)',
    status: 'aprovado',
    ref: 'doc 12',
  },
  {
    key: 'xp.work_per_task',
    value: 20,
    description: 'XP por tarefa de trabalho (ex.: Análise de Dados paga, para o cientista)',
    status: 'aprovado',
    ref: 'doc 12',
  },
  {
    key: 'xp.career_game',
    value: 20,
    description: 'XP do jogo da carreira, uma vez por dia por jogo, com nota mínima de 60%',
    status: 'ilustrativo',
    ref: 'doc 43',
  },
  {
    key: 'xp.daily_cap_work',
    value: 100,
    description: 'Teto diário de XP vindo de trabalho (por carreira)',
    status: 'aprovado',
    ref: 'doc 12',
  },
  {
    key: 'library.xp_by_kind',
    value: { leitura: 5, artigo: 10, exercicio: 15, material: 25, modulo: 50 },
    description: 'XP por tipo de conteúdo da Biblioteca, uma vez por conteúdo e só pela conclusão (doc 12)',
    status: 'aprovado',
    ref: 'doc 12',
  },
  {
    key: 'library.min_read_seconds',
    value: 20,
    unit: 'seconds',
    description:
      'Piso do tempo de leitura na Biblioteca; o tempo exigido cresce com o tamanho e o tipo do conteúdo',
    status: 'ilustrativo',
    ref: 'doc 21',
  },
  {
    key: 'library.words_per_minute',
    value: 220,
    description: 'Ritmo de leitura usado para calcular o tempo mínimo de cada conteúdo da Biblioteca',
    status: 'aprovado',
    ref: 'doc 40, etapa 3',
  },
  {
    key: 'library.time_factor_pct',
    value: { leitura: 60, artigo: 70, exercicio: 80, material: 90, modulo: 100 },
    description: 'Quanto do tempo de leitura calculado é exigido, por tipo de conteúdo (%)',
    status: 'aprovado',
    ref: 'doc 40, etapa 3',
  },
  {
    key: 'xp.daily_cap_library',
    value: 60,
    description:
      'Teto diário de XP vindo da Biblioteca (por carreira); passado o teto, o conteúdo fica para outro dia',
    status: 'aprovado',
    ref: 'doc 12',
  },
  {
    key: 'limits.career_quiz_per_day',
    value: 2,
    description: 'Partidas recompensadas do Quiz Profissional por dia; as seguintes são treino',
    status: 'aprovado',
    ref: 'doc 12',
  },

  // Participação popular (SNPP, doc 23)
  {
    key: 'snpp.stage1_days',
    value: 3,
    description: 'Duração padrão da etapa 1 (aprovar ou rejeitar), em dias',
    status: 'ilustrativo',
    ref: 'doc 01 §22',
  },
  {
    key: 'snpp.stage2_days',
    value: 2,
    description: 'Duração padrão da etapa 2 (prioridade dos aprovados), em dias',
    status: 'ilustrativo',
    ref: 'doc 01 §22',
  },
  {
    key: 'snpp.max_proposals',
    value: 10,
    description: 'Máximo de propostas por ciclo de votação',
    status: 'ilustrativo',
    ref: 'doc 23',
  },
  {
    key: 'snpp.require_vote_civil',
    value: 0,
    description:
      '1 = pesquisa de regime civil só pode ser iniciada depois de aprovada no SNPP; 0 = o admin pode iniciar direto',
    status: 'ilustrativo',
    ref: 'doc 16, F6-9',
  },

  // SIFT e SRMC (doc 26)
  {
    key: 'sift.warnings_before_penalty',
    value: 0,
    description:
      'Advertências fiscais válidas antes de uma penalidade do SIFT (0 = a penalidade não exige advertência)',
    status: 'ilustrativo',
    ref: 'doc 01 §3',
  },
  {
    key: 'merit.grade_thresholds',
    value: [25, 50, 100, 200, 350, 500],
    description: 'PMC mínimo de cada grau da Hierarquia Nacional de Mérito (I a VI)',
    status: 'ilustrativo',
    ref: 'doc 01 §5.3',
  },
  {
    key: 'merit.max_pending_nominations',
    value: 3,
    description: 'Indicações de mérito pendentes que um mesmo cidadão pode ter ao mesmo tempo',
    status: 'ilustrativo',
    ref: 'doc 26',
  },

  // Homologação (doc 25)
  {
    key: 'research.nominees',
    value: 3,
    description:
      'Quantos maiores contribuintes de PP ativo são indicados ao SRMC quando uma tecnologia desbloqueia',
    status: 'aprovado',
    ref: 'doc 16, F6-9',
  },
  {
    key: 'research.nominee_min_pp',
    value: 20,
    description: 'PP ativo mínimo que o cidadão precisa ter dado ao projeto para ser indicado',
    status: 'aprovado',
    ref: 'doc 16, F6-9',
  },

  // Justiça cívica (SARC e SRR, doc 24)
  {
    key: 'civic.base_score',
    value: 100,
    description: 'ILC inicial de todo cidadão (escala 0 a 100)',
    status: 'ilustrativo',
    ref: 'doc 01 §2.3',
  },
  {
    key: 'civic.points_by_category',
    value: [2, 5, 10, 20, 40],
    description: 'Pontos de ILC perdidos por penalidade confirmada, categorias I a V',
    status: 'ilustrativo',
    ref: 'doc 01 §4.1',
  },
  {
    key: 'civic.warning_valid_days',
    value: [30, 60, 90, 180, 0],
    description: 'Dias de validade da advertência, categorias I a V (0 = vai direto a processo)',
    status: 'ilustrativo',
    ref: 'doc 01 §4.1',
  },
  {
    key: 'civic.warnings_before_penalty',
    value: 3,
    description:
      'Advertências válidas da mesma infração antes de a penalidade ser possível (categoria V dispensa)',
    status: 'ilustrativo',
    ref: 'doc 01 §4.2',
  },
  {
    key: 'civic.defense_days',
    value: 7,
    description: 'Dias que o cidadão tem para apresentar defesa depois da notificação',
    status: 'ilustrativo',
    ref: 'doc 01 §2.1',
  },
  {
    key: 'civic.appeal_days_warning',
    value: 15,
    description: 'Prazo, em dias, para contestar uma advertência',
    status: 'ilustrativo',
    ref: 'doc 01 §6.1',
  },
  {
    key: 'civic.appeal_days_penalty',
    value: 30,
    description: 'Prazo, em dias, para contestar uma perda de pontos',
    status: 'ilustrativo',
    ref: 'doc 01 §6.1',
  },
  {
    key: 'civic.pnr_days',
    value: [30, 60, 90, 180, 365],
    description: 'PNR: dias limpos, depois da regularização, para recuperar os pontos (categorias I a V)',
    status: 'ilustrativo',
    ref: 'doc 01 §6.2',
  },

  // Estabilidade
  {
    key: 'econ.inflation_bands_bps',
    value: { stable: 200, attention: 500, instability: 1000 },
    description: 'Limites mensais de inflação: estável ≤2%, atenção ≤5%, instabilidade ≤10%, acima é crise',
    status: 'aprovado',
    ref: '17.1',
  },

  {
    key: 'snee.basket',
    value: {
      trigo: 3,
      farinha: 3,
      pao: 5,
      madeira: 1,
      tabua: 2,
      minerio: 1,
      aco: 2,
      pao_especial: 0,
      moveis: 0,
      maquinas: 0,
    },
    description:
      'Cesta de preços da inflação: peso de cada produto (o índice soma preço de referência × peso; 0 tira o produto da cesta)',
    status: 'aprovado',
    ref: 'doc 16, F5-11',
  },

  // Plataforma
  {
    key: 'auth.min_age',
    value: 18,
    description: 'Idade mínima para cadastro',
    status: 'aprovado',
    ref: 'Decisão 17/12/2026',
  },
  {
    key: 'auth.otp_ttl_seconds',
    value: 300,
    unit: 'seconds',
    description: 'Validade do OTP (5 min)',
    status: 'aprovado',
    ref: 'Plano técnico',
  },
  {
    key: 'auth.otp_max_attempts',
    value: 5,
    description: 'Tentativas por código',
    status: 'aprovado',
    ref: 'Plano técnico',
  },
  {
    key: 'auth.otp_max_sends_per_hour',
    value: 3,
    description: 'Envios por hora por destino (telefone ou e-mail)',
    status: 'aprovado',
    ref: 'Plano técnico',
  },
  // Feed dos cidadãos (Fase 3, doc 28)
  {
    key: 'feed.max_posts_per_day',
    value: 5,
    description: 'Máximo de publicações por cidadão por dia',
    status: 'ilustrativo',
    ref: 'doc 28',
  },
  {
    key: 'feed.max_comments_per_day',
    value: 30,
    description: 'Máximo de comentários por cidadão por dia',
    status: 'ilustrativo',
    ref: 'doc 28',
  },
  {
    key: 'feed.reports_to_hide',
    value: 3,
    description:
      'Denúncias abertas (de pessoas diferentes) que ocultam uma publicação até a decisão da moderação',
    status: 'ilustrativo',
    ref: 'doc 28',
  },
  {
    key: 'feed.story_hours',
    value: 24,
    description: 'Duração de um story, em horas',
    status: 'ilustrativo',
    ref: 'doc 28',
  },
  {
    key: 'feed.max_stories_per_day',
    value: 10,
    description: 'Máximo de stories por cidadão por dia',
    status: 'ilustrativo',
    ref: 'doc 28',
  },
  {
    key: 'feed.blocked_words',
    value: [] as string[],
    description:
      'Termos proibidos no Feed (publicações, comentários e stories). Sem acento e sem diferença de maiúsculas; lista vazia desliga o filtro',
    status: 'ilustrativo',
    ref: 'doc 28',
  },
  {
    key: 'feed.auto_posts',
    value: 1,
    description:
      'Publicações automáticas do governo no Feed quando uma pesquisa ou obra da cidade termina (1 liga, 0 desliga)',
    status: 'aprovado',
    ref: 'doc 57',
  },
  // Copa Nacional de Inteligência (Fase 4c, doc 31)
  {
    key: 'copa.window_days',
    value: 3,
    description: 'Dias em que uma edição da Copa fica aberta para a prova',
    status: 'ilustrativo',
    ref: 'doc 31',
  },
  {
    key: 'copa.interval_days',
    value: 16,
    description:
      'Dias entre o início de uma edição e o da seguinte (4 anos simulados). A primeira é aberta por um admin; 0 desliga a abertura automática',
    status: 'aprovado',
    ref: 'doc 12',
  },
  {
    key: 'copa.min_hits_pct',
    value: 50,
    description: 'Percentual mínimo de acertos para receber prêmio na Copa',
    status: 'ilustrativo',
    ref: 'doc 31',
  },
  {
    key: 'copa.prizes',
    value: [
      { cents: 100000, pmc: 100 },
      { cents: 60000, pmc: 60 },
      { cents: 30000, pmc: 30 },
    ],
    description:
      'Prêmios da Copa, do 1º lugar em diante (cents = centavos de Đ, pagos pelo Tesouro; pmc = mérito cívico). Só saem com a homologação',
    status: 'ilustrativo',
    ref: 'doc 12',
  },
  // Projetos nacionais (Fase 4c, doc 32)
  {
    key: 'xp.national_project',
    value: 100,
    description: 'XP por projeto nacional concluído, uma vez por projeto, para quem contribuiu o mínimo',
    status: 'aprovado',
    ref: 'doc 12',
  },
  {
    key: 'xp.daily_cap_project',
    value: 100,
    description: 'Teto diário de XP vindo de projetos nacionais',
    status: 'aprovado',
    ref: 'doc 40, etapa 3',
  },
  {
    key: 'projects.min_contributions',
    value: 3,
    description: 'Contribuições mínimas de uma pessoa para receber o XP de um projeto nacional',
    status: 'aprovado',
    ref: 'doc 32',
  },
  // Conflito e carreira militar (Fase 7, doc 33)
  {
    key: 'war.rules',
    value: DEFAULT_WAR_RULES,
    description:
      'Regras da guerra: ciclo (minutos), frente, guarnição, produção, formação, marcha, fortificação, mobilização, trégua, exaustão, comando e visão por patente',
    status: 'aprovado',
    ref: 'doc 33',
  },
  {
    key: 'war.divisions',
    value: DEFAULT_DIVISION_SPECS,
    description:
      'Divisões: ataque, defesa, mobilidade, custo e manutenção em material bélico, efetivo e horas de formação',
    status: 'aprovado',
    ref: 'doc 33',
  },
  {
    key: 'war.manpower_pct',
    value: 1,
    unit: 'pct',
    description: 'Capacidade de efetivo militar da DG: parte da população economicamente ativa (%)',
    status: 'aprovado',
    ref: 'doc 40, etapa 5',
  },
  {
    key: 'war.bot_aggression',
    value: 1,
    description: 'Disposição dos bots para declarar guerra (0 desliga, 1 é o normal, até 10)',
    status: 'ilustrativo',
    ref: 'doc 33',
  },
  {
    key: 'war.services',
    value: DEFAULT_SERVICES,
    description:
      'Serviços militares: duração (minutos), XP, material entregue, chance de sucesso (%) e horas de hospital se falhar',
    status: 'aprovado',
    ref: 'doc 33',
  },
  {
    key: 'war.progress',
    value: DEFAULT_PROGRESS,
    description:
      'Evolução militar: XP por ponto de habilidade, custo por posição na árvore, bônus de sequência (% por dia e máximo de dias) e operação da semana (serviços e material)',
    status: 'aprovado',
    ref: 'doc 33',
  },
  {
    key: 'war.touch_xp_pct',
    value: 10,
    unit: 'pct',
    description: 'XP a mais para quem acerta a ajuda na cena do serviço militar',
    status: 'ilustrativo',
    ref: 'doc 49',
  },
  {
    key: 'xp.daily_cap_military',
    value: 80,
    description: 'Teto diário de XP vindo dos serviços militares',
    status: 'aprovado',
    ref: 'doc 33',
  },
  {
    key: 'events.remind_hours',
    value: 24,
    description: 'Eventos: horas antes do começo em que os inscritos recebem o lembrete no celular',
    status: 'ilustrativo',
    ref: 'doc 37',
  },
  {
    key: 'events.call_interval_minutes',
    value: 10,
    description: 'Eventos: minutos entre duas convocações do mesmo evento',
    status: 'ilustrativo',
    ref: 'doc 37',
  },
  {
    key: 'push.rules',
    value: DEFAULT_PUSH_RULES,
    description:
      'Avisos no celular: horário de silêncio, máximo por pessoa em 24 horas, validade em horas e a partir de quantos sai um resumo',
    status: 'ilustrativo',
    ref: 'doc 36',
  },

  // Alpha 1.0 (doc 40): questionário dos jogadores
  {
    key: 'survey.enabled',
    value: 1,
    description: 'Questionário de avaliação da Alpha: 1 = ligado, 0 = desligado',
    status: 'aprovado',
    ref: 'doc 40',
  },
  {
    key: 'survey.every_days',
    value: 2,
    description:
      'Dias de uso entre um convite e outro para o questionário (dias em que a pessoa abriu o app)',
    status: 'aprovado',
    ref: 'doc 40',
  },
  {
    key: 'survey.start_day',
    value: '2026-12-24',
    description: 'Dia em que começa a contagem dos dias de uso para o questionário',
    status: 'aprovado',
    ref: 'doc 40',
  },
  // Bairro vivo (docs 52 e 53)
  {
    key: 'town.open',
    value: 0,
    description:
      'Bairro vivo: atributos, votação e obras coletivas (1 liga, 0 desliga). Desligado, a produção das empresas não muda',
    status: 'aprovado',
    ref: 'doc 53',
  },
  {
    key: 'town.attributes',
    value: DEFAULT_TOWN_RULES,
    description:
      'Atributos do bairro: habitantes atendidos no começo, faixas alta e baixa, efeito na produção e seus limites, pontos do dia, tamanho das obras pelos jogadores ativos, XP de quem ajuda e fases',
    status: 'aprovado',
    ref: 'doc 53',
  },
  {
    key: 'town.works',
    value: DEFAULT_TOWN_WORKS,
    description:
      'Obras do bairro: liberada para votação, tábua, aço (kg), prazo mínimo em dias e habitantes atendidos',
    status: 'aprovado',
    ref: 'doc 53',
  },
  {
    key: 'town.vote_days',
    value: 2,
    description: 'Duração da votação que escolhe a próxima obra do bairro, em dias',
    status: 'aprovado',
    ref: 'doc 53',
  },
  {
    key: 'town.plane_minutes',
    value: 5,
    description: 'Minutos entre um avião com faixa e outro no Mundo (0 desliga os aviões)',
    status: 'ilustrativo',
    ref: 'doc 53',
  },
  {
    key: 'town.incidents_open',
    value: 1,
    description:
      'Ocorrências do bairro para polícia e bombeiros (1 liga, 0 desliga). Só aparecem com o bairro aberto e o prédio pronto',
    status: 'aprovado',
    ref: 'doc 53',
  },
  {
    key: 'town.incidents',
    value: DEFAULT_INCIDENT_RULES,
    description:
      'Ocorrências do bairro: intervalo e prazo em minutos, pontos de Segurança por chamado e teto do dia, XP de quem resolve',
    status: 'ilustrativo',
    ref: 'doc 53',
  },
  // Porto e trem (doc 53, etapa 6)
  {
    key: 'trade.open',
    value: 0,
    description:
      'Comércio com outros países: navios, trem e enfeites (1 liga, 0 desliga). Ao ligar com o porto pronto, a Reserva abre o fundo de comércio uma única vez',
    status: 'aprovado',
    ref: 'doc 53',
  },
  {
    key: 'trade.fund_cents',
    value: 100_000_00,
    unit: 'money',
    description: 'Abertura do fundo de comércio exterior, tirada da Reserva uma única vez',
    status: 'aprovado',
    ref: 'doc 53',
  },
  {
    key: 'trade.daily_limit_cents',
    value: 2000_00,
    unit: 'money',
    description: 'Valor máximo das cargas que o porto e o aeroporto abrem por dia, somados',
    status: 'aprovado',
    ref: 'doc 53',
  },
  {
    key: 'trade.ship',
    value: DEFAULT_SHIP_RULES,
    description:
      'Navios: quanto pagam acima do Mercado Nacional, valor da carga em centavos, prazo em dias e parte de cada pessoa',
    status: 'aprovado',
    ref: 'doc 53',
  },
  {
    key: 'trade.flight',
    value: DEFAULT_FLIGHT_RULES,
    description:
      'Aviões: quanto pagam acima do Mercado Nacional, valor do pedido em centavos, prazo em horas, pedidos abertos, horário, envios por pessoa e parte do limite do dia',
    status: 'ilustrativo',
    ref: 'doc 53',
  },
  {
    key: 'trade.train',
    value: DEFAULT_TRAIN_RULES,
    description: 'Trem de carga: horas de saída e unidades por empresa em cada viagem',
    status: 'aprovado',
    ref: 'doc 53',
  },
  {
    key: 'trade.imports',
    value: DEFAULT_IMPORT_PRICES,
    description: 'Preço em centavos de cada enfeite de fora. O dinheiro vai para o fundo de comércio',
    status: 'ilustrativo',
    ref: 'doc 53',
  },
];
