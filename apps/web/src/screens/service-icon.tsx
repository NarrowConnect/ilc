import type { CallService } from '@nd/shared';
import { BusFront, CarTaxiFront, Flame, HeartPulse, Recycle, Siren, type LucideIcon } from 'lucide-react';

const ICONS: Record<CallService, LucideIcon> = {
  policia: Siren,
  bombeiro: Flame,
  coleta: Recycle,
  saude: HeartPulse,
  onibus: BusFront,
  taxi: CarTaxiFront,
};

/** Ícone de cada serviço da cidade, o mesmo no mapa e nas telas. */
export function ServiceIcon({ id, size }: { id: CallService; size: number }) {
  const Icon = ICONS[id] ?? Siren;
  return <Icon size={size} />;
}
