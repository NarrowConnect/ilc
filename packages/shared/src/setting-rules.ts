import { buildLevelsSchema } from './construction.js';
import { DEFAULT_SETTINGS, type SettingDef } from './settings.js';

/**
 * Validação dos valores editados na tela de Configuração (admin). A mesma regra roda no
 * cliente (aviso imediato) e no servidor (que decide). Devolve a mensagem de erro ou null.
 */
const STRUCTURED: Record<string, (v: unknown) => string | null> = {
  'cnp.build_levels': (v) => {
    const r = buildLevelsSchema.safeParse(v);
    return r.success ? null : (r.error.issues[0]?.message ?? 'Níveis inválidos');
  },
};

/** Mínimos que, se violados, quebram uma regra do jogo (ex.: dividir por zero). */
const MIN: Record<string, number> = {
  'accelerators.parcel_divisor': 1,
  'accelerators.max_parcels_per_project': 0,
  'auth.min_age': 18,
  'auth.otp_ttl_seconds': 60,
  'auth.otp_max_attempts': 1,
  'auth.otp_max_sends_per_hour': 1,
};

const defs = new Map(DEFAULT_SETTINGS.map((d) => [d.key, d]));

export function settingDef(key: string): SettingDef | undefined {
  return defs.get(key);
}

export function validateSettingValue(key: string, value: unknown, current: unknown): string | null {
  if (value === null || value === undefined) return 'Informe o valor';
  if (Array.isArray(current) !== Array.isArray(value) || typeof current !== typeof value)
    return 'O valor precisa ser do mesmo tipo do atual';
  const structured = STRUCTURED[key];
  if (structured) return structured(value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'Número inválido';
    if (value < (MIN[key] ?? 0)) return `O mínimo é ${MIN[key] ?? 0}`;
    if (Number.isInteger(current) && !Number.isInteger(value)) return 'Use um número inteiro';
    if (key === 'academy.admission_pass_pct' && value > 100) return 'O máximo é 100%';
  }
  if (typeof value === 'string' && !value.trim()) return 'O texto não pode ficar vazio';
  return null;
}
