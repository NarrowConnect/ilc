import {
  CalendarDays,
  BookOpen,
  ClipboardCheck,
  Crown,
  Factory,
  Flag,
  Gamepad2,
  Gift,
  Hammer,
  HardHat,
  House,
  MapPin,
  MessageCircle,
  Scale,
  Shield,
  Sparkles,
  Star,
  Sun,
  Swords,
  Trophy,
  Vote,
  type LucideIcon,
} from 'lucide-react';

/** Ícones do plano do dia: chaves vindas de `packages/shared/src/plan.ts` e `packages/core/src/plan.ts`. */
const ICONS: Record<string, LucideIcon> = {
  calendario: CalendarDays,
  livro: BookOpen,
  jogo: Gamepad2,
  fabrica: Factory,
  capacete: HardHat,
  escudo: Shield,
  conversa: MessageCircle,
  mapa: MapPin,
  martelo: Hammer,
  espadas: Swords,
  balanca: Scale,
  voto: Vote,
  trofeu: Trophy,
  lista: ClipboardCheck,
  bandeira: Flag,
  presente: Gift,
  coroa: Crown,
  casa: House,
  sol: Sun,
  brilho: Sparkles,
};
export function PlanIcon({ id, size = 22 }: { id: string; size?: number }) {
  const I = ICONS[id] ?? Star;
  return <I size={size} aria-hidden />;
}
