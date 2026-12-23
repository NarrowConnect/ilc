import { z } from 'zod';

/** Eventos da Democracia (doc 37): inscrição, vagas e convocação pelo grupo do WhatsApp. */
export const EVENT_CATEGORIES = [
  { id: 'civico', label: 'Cívico' },
  { id: 'cultural', label: 'Cultural' },
  { id: 'politico', label: 'Político' },
  { id: 'comunitario', label: 'Comunitário' },
  { id: 'educacional', label: 'Educacional' },
  { id: 'ambiental', label: 'Ambiental' },
] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number]['id'];
const categoryIds = EVENT_CATEGORIES.map((c) => c.id) as [EventCategory, ...EventCategory[]];

export const eventInputSchema = z.object({
  title: z.string().trim().min(3, 'Dê um título ao evento').max(120),
  description: z.string().trim().max(2000).default(''),
  location: z.string().trim().max(160).default(''),
  category: z.enum(categoryIds),
  startsAt: z.iso.datetime({ offset: true }),
  durationMinutes: z.number().int().min(15).max(10_080),
  /** Sem número, não há limite. */
  maxParticipants: z.number().int().min(1).max(100_000).nullable(),
  url: z
    .url({ protocol: /^https$/, error: 'Use um endereço que comece com https://' })
    .max(500)
    .nullable(),
});
export type EventInput = z.infer<typeof eventInputSchema>;

export const eventCallSchema = z.object({
  text: z.string().trim().min(10, 'Escreva a mensagem').max(3000),
  /** Manda no grupo do WhatsApp. Os inscritos são avisados no celular de qualquer forma. */
  group: z.boolean(),
});

export type EventPhase = 'agendado' | 'acontecendo' | 'encerrado' | 'cancelado';
export function eventPhase(
  e: { startsAt: Date; durationMinutes: number; cancelledAt: Date | null },
  now: Date,
): EventPhase {
  if (e.cancelledAt) return 'cancelado';
  if (now < e.startsAt) return 'agendado';
  return now.getTime() < e.startsAt.getTime() + e.durationMinutes * 60_000 ? 'acontecendo' : 'encerrado';
}

/** "qui., 24/12 às 19:00", no fuso do jogo. */
export function eventWhen(at: Date, tz = 'America/Sao_Paulo'): string {
  const day = at.toLocaleDateString('pt-BR', {
    timeZone: tz,
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  });
  return `${day} às ${at.toLocaleTimeString('pt-BR', { timeZone: tz, hour: '2-digit', minute: '2-digit' })}`;
}

/** Texto sugerido para o grupo. A administração pode mudar antes de enviar. */
export function eventInvite(
  e: Pick<EventInput, 'title' | 'description' | 'location' | 'category' | 'url'> & { startsAt: Date },
  appUrl: string,
): string {
  // Asterisco no meio do título quebraria o negrito do WhatsApp.
  const title = e.title.replace(/\*/g, '');
  return [
    `*EVENTO DA DEMOCRACIA*\n*${title}*`,
    [
      `Quando: ${eventWhen(e.startsAt)}`,
      e.location && `Onde: ${e.location}`,
      `Categoria: ${EVENT_CATEGORIES.find((c) => c.id === e.category)!.label}`,
    ]
      .filter(Boolean)
      .join('\n'),
    e.description,
    [e.url && `Link: ${e.url}`, `Inscreva-se no aplicativo: ${appUrl}`].filter(Boolean).join('\n'),
    '_Mensagem oficial da Nação Digital_',
  ]
    .filter(Boolean)
    .join('\n\n');
}
