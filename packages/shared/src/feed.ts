import { z } from 'zod';

/**
 * Proporções das publicações (doc 28). A foto entra inteira (contain) na moldura; cortar é uma escolha de
 * quem publica, feita no editor.
 */
export const FEED_ASPECTS = ['1:1', '4:5', '4:3', '16:9'] as const;
export type FeedAspect = (typeof FEED_ASPECTS)[number];
/** Stories ocupam a tela em pé. Os antigos continuam em 16:9. */
export const STORY_ASPECT = '9:16';
export type MediaAspect = FeedAspect | typeof STORY_ASPECT;
/** Largura dividida pela altura. */
export const ASPECT_RATIO: Record<MediaAspect, number> = {
  '1:1': 1,
  '4:5': 4 / 5,
  '4:3': 4 / 3,
  '16:9': 16 / 9,
  '9:16': 9 / 16,
};

/** Proporção mais próxima de uma imagem (largura/altura), para sugerir a moldura. */
export function nearestAspect(width: number, height: number): FeedAspect {
  if (!width || !height) return '1:1';
  const r = width / height;
  // Compara em escala logarítmica: 1:2 e 2:1 ficam equidistantes de 1:1.
  const far = (a: FeedAspect) => Math.abs(Math.log(r / ASPECT_RATIO[a]));
  return FEED_ASPECTS.reduce((best, a) => (far(a) < far(best) ? a : best));
}

/**
 * Texto escrito por cima da mídia. Fica guardado como dado, e não queimado na imagem: assim passa pelo
 * filtro de termos, a moderação lê e a menção continua sendo um link.
 */
export const OVERLAY_COLORS = {
  branco: '#ffffff',
  preto: '#0b0b0b',
  dourado: '#f0d77a',
  vermelho: '#ff5a5f',
  verde: '#4ade80',
  azul: '#60a5fa',
} as const;
export type OverlayColor = keyof typeof OVERLAY_COLORS;
export const OVERLAY_SIZES = ['p', 'm', 'g'] as const;
export const OVERLAY_FONTS = ['forte', 'classica', 'maquina', 'mao'] as const;
export type OverlayFont = (typeof OVERLAY_FONTS)[number];
export const OVERLAY_MAX = 12;
/** Até onde a pinça aumenta e diminui um elemento. */
export const OVERLAY_SCALE = { min: 0.4, max: 5 } as const;
export const OVERLAY_TEXT_MAX = 80;
export const overlaySchema = z.object({
  text: z.string().trim().min(1).max(OVERLAY_TEXT_MAX),
  /** Centro do texto, em fração da moldura. */
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  size: z.enum(OVERLAY_SIZES),
  color: z.enum(Object.keys(OVERLAY_COLORS) as [OverlayColor, ...OverlayColor[]]),
  /** Fundo sólido atrás do texto. */
  box: z.boolean(),
  /** Tamanho dado pela pinça, sobre `size`. */
  scale: z.number().min(OVERLAY_SCALE.min).max(OVERLAY_SCALE.max).optional(),
  /** Giro em graus. */
  rot: z.number().min(-180).max(180).optional(),
  font: z.enum(OVERLAY_FONTS).optional(),
});
export type FeedOverlay = z.infer<typeof overlaySchema>;
export const overlaysSchema = z.array(overlaySchema).max(OVERLAY_MAX);

/** Fundos do story sem foto: cor de cima e cor de baixo. */
export const STORY_BGS = {
  noite: ['#1d2b4a', '#0b1018'],
  mata: ['#2f7a5c', '#0d2b22'],
  ouro: ['#e5bc4b', '#8a4b12'],
  brasa: ['#e0563f', '#4a1230'],
  mar: ['#3aa0c9', '#143a6b'],
  uva: ['#8a5bd6', '#2a1550'],
  papel: ['#f4efe3', '#d8cdb4'],
} as const;
export type StoryBg = keyof typeof STORY_BGS;
export const STORY_BG_IDS = Object.keys(STORY_BGS) as [StoryBg, ...StoryBg[]];

/** Enquete do story: uma pergunta e duas respostas. Cada pessoa vota uma vez. */
export const pollSchema = z.object({
  question: z.string().trim().min(1).max(60),
  options: z.tuple([z.string().trim().min(1).max(24), z.string().trim().min(1).max(24)]),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  scale: z.number().min(0.6).max(1.4).optional(),
  rot: z.number().min(-180).max(180).optional(),
});
export type StoryPoll = z.infer<typeof pollSchema>;

/** Quem foi citado e como o nome foi escrito. O link aponta para a pessoa, mesmo que ela troque de apelido. */
export interface FeedMention {
  userId: string;
  name: string;
}
export const MENTIONS_MAX = 10;
const NICK_MAX = 30;

/**
 * Para cada `@` do texto, os apelidos possíveis, do mais longo ao mais curto: o apelido pode ter espaço,
 * então "@ana maria chegou" pode citar "ana maria" ou "ana".
 */
export function mentionCandidates(text: string): string[][] {
  const out: string[][] = [];
  for (const m of text.matchAll(/(?<![\p{L}\p{N}_.@-])@/gu)) {
    const rest = text
      .slice(m.index + 1)
      .split(/[\n@]/, 1)[0]!
      .slice(0, NICK_MAX + 1);
    const found: string[] = [];
    for (let i = Math.min(rest.length, NICK_MAX); i >= 2; i--) {
      const cut = rest.slice(0, i);
      // Só corta em fim de palavra: "@anabela" não cita "ana".
      if (/[\p{L}\p{N}_]$/u.test(cut) && /^[\p{L}\p{N}_]/u.test(rest.slice(i))) continue;
      if (cut === cut.trim()) found.push(cut);
    }
    if (found.length) out.push(found);
  }
  return out;
}

/** Quebra o texto em trechos comuns e menções, para a tela montar os links. */
export function splitMentions(text: string, mentions: FeedMention[]): (string | FeedMention)[] {
  const byLength = [...mentions].sort((a, b) => b.name.length - a.name.length);
  const out: (string | FeedMention)[] = [];
  let plain = '';
  for (let i = 0; i < text.length;) {
    const hit =
      text[i] === '@' && !/[\p{L}\p{N}_.@-]$/u.test(text.slice(0, i))
        ? byLength.find((m) => {
            const end = i + 1 + m.name.length;
            return (
              text.slice(i + 1, end) === m.name &&
              !(/[\p{L}\p{N}_]$/u.test(m.name) && /^[\p{L}\p{N}_]/u.test(text.slice(end)))
            );
          })
        : undefined;
    if (hit) {
      if (plain) out.push(plain);
      plain = '';
      out.push(hit);
      i += 1 + hit.name.length;
    } else plain += text[i++];
  }
  if (plain) out.push(plain);
  return out;
}

const words = (v: string) =>
  v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .join(' ');
/** O texto contém um termo da lista `feed.blocked_words` (palavra inteira, sem acento)? */
export function hasBlockedTerm(text: string, list: unknown): boolean {
  if (!Array.isArray(list)) return false;
  const all = ` ${words(text)} `;
  return list.some((raw) => {
    const t = words(String(raw));
    return !!t && all.includes(` ${t} `);
  });
}
