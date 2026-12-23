/** 0: só redesenha quando algo muda. 1: movimento leve. 2: tudo. */
export type Quality = 0 | 1 | 2;
export type QualityChoice = 'auto' | 'completo' | 'economia';
const KEY = 'nd_mapa_animado';
const read = (k: string, s: Storage) => {
  try {
    return s.getItem(k);
  } catch {
    return null;
  }
};
export const qualityChoice = (): QualityChoice => {
  const v = read(KEY, localStorage);
  return v === 'completo' || v === 'economia' ? v : 'auto';
};
export function setQualityChoice(v: QualityChoice) {
  try {
    localStorage.setItem(KEY, v);
    sessionStorage.removeItem(KEY);
  } catch {
    // Sem armazenamento, vale o automático.
  }
}

/** Média de intervalo entre quadros (ms) acima da qual o aparelho está sofrendo. */
const SLOW_MS = 44;
const SAMPLE = 45;

/**
 * Decide sozinho quanto o aparelho aguenta: mede os intervalos entre quadros e desce um nível quando
 * eles ficam longos. Também respeita "reduzir movimento" e a bateria fraca. Nunca sobe na mesma sessão,
 * para não ficar oscilando.
 */
export class QualityMeter {
  level: Quality;
  private fixed: boolean;
  private last = 0;
  private sum = 0;
  private n = 0;
  private skip = 12;

  constructor(private onChange: (q: Quality) => void) {
    const choice = qualityChoice();
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.fixed = choice !== 'auto' || calm;
    const saved = Number(read(KEY, sessionStorage) ?? 2);
    this.level = calm || choice === 'economia' ? 0 : choice === 'completo' ? 2 : ((saved as Quality) ?? 2);
    if (!this.fixed) this.watchBattery();
  }

  private watchBattery() {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{ level: number; charging: boolean }>;
    };
    void nav
      .getBattery?.()
      .then((b) => {
        if (b.level <= 0.2 && !b.charging && this.level > 1) this.set(1);
      })
      .catch(() => {});
  }

  private set(q: Quality) {
    this.level = q;
    try {
      sessionStorage.setItem(KEY, String(q));
    } catch {
      // Segue só na memória.
    }
    this.onChange(q);
  }

  /** Chamar em todo quadro com animação ligada. */
  tick(time: number) {
    if (this.fixed || this.level === 0) return;
    const dt = time - this.last;
    this.last = time;
    // Troca de aba, primeira carga e compilação dos efeitos não contam.
    if (dt <= 0 || dt > 400) return;
    if (this.skip > 0) {
      this.skip--;
      return;
    }
    this.sum += dt;
    if (++this.n < SAMPLE) return;
    const avg = this.sum / this.n;
    this.sum = this.n = 0;
    if (avg > SLOW_MS) {
      this.skip = 12;
      this.set((this.level - 1) as Quality);
    }
  }
}
