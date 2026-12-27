/** Faixas dos aviões que passam no Mundo (doc 53, etapa 4). */
export const BANNER = {
  /** Mais que isso não dá para ler no celular. */
  minText: 3,
  maxText: 40,
  minHours: 1,
  maxHours: 168,
  /** Recados da administração no ar ao mesmo tempo. */
  maxOpen: 3,
} as const;

/** Deixa numa linha só; corta com reticências o que passa do tamanho da faixa. */
export function bannerText(text: string): string {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > BANNER.maxText ? `${t.slice(0, BANNER.maxText - 1).trimEnd()}…` : t;
}
