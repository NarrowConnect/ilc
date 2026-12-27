import type { DivisionKind, Support } from '@nd/shared';
import {
  Binoculars,
  BrickWall,
  BriefcaseMedical,
  Construction,
  CookingPot,
  Crosshair,
  Flag,
  HeartHandshake,
  LifeBuoy,
  Map as MapIcon,
  Medal,
  Megaphone,
  Package,
  PersonStanding,
  Pickaxe,
  Radio,
  RadioTower,
  Shovel,
  ShieldCheck,
  Swords,
  Telescope,
  Tent,
  Truck,
  Users,
  Warehouse,
  Wrench,
} from 'lucide-react';
import type { ReactNode, SVGProps } from 'react';

const draw = (paths: ReactNode) =>
  function Icon({ size = 24, ...rest }: SVGProps<SVGSVGElement> & { size?: number }) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        {...rest}
      >
        {paths}
      </svg>
    );
  };
/** O Lucide não tem blindados: desenhos próprios no mesmo traço. */
const Tank = draw(
  <>
    <rect x="2" y="14" width="20" height="6" rx="3" />
    <path d="M5 14v-2a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v2" />
    <path d="M8 10V8a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2M15 7.5h7" />
    <path d="M7 17h.01M12 17h.01M17 17h.01" />
  </>,
);
const Carrier = draw(
  <>
    <path d="M2 16v-4l3-5h13l4 5v4z" />
    <path d="M9 7v4h5V7" />
    <circle cx="6.5" cy="17.5" r="2" />
    <circle cx="12" cy="17.5" r="2" />
    <circle cx="17.5" cy="17.5" r="2" />
  </>,
);

export const KIND_ICON: Record<DivisionKind, typeof Tank> = {
  infantaria: PersonStanding as unknown as typeof Tank,
  motorizada: Truck as unknown as typeof Tank,
  mecanizada: Carrier,
  blindada: Tank,
};
export const KIND_ABOUT: Record<DivisionKind, string> = {
  infantaria: 'Tropa a pé: barata e boa para segurar terreno.',
  motorizada: 'Infantaria em caminhões: chega mais depressa.',
  mecanizada: 'Tropa em blindados leves: equilíbrio entre ataque e defesa.',
  blindada: 'Tanques: o ataque mais forte e a manutenção mais cara.',
};
export const SUPPORT_ICON: Record<Support, typeof Truck> = {
  engenharia: Pickaxe,
  artilharia: Crosshair,
  reconhecimento: Telescope,
  logistica: Warehouse,
  comunicacoes: Radio,
};
export const SERVICE_ICON: Record<string, typeof Truck> = {
  mantimentos: Package,
  manutencao: Wrench,
  guarda: ShieldCheck,
  patrulha: Binoculars,
  trincheira: Shovel,
  resgate: LifeBuoy,
  acampamento: Tent,
  cozinha: CookingPot,
  radio: RadioTower,
  socorros: BriefcaseMedical,
  recrutas: Megaphone,
  ponte: Construction,
  reconhecimento: Telescope,
  mapa: MapIcon,
  fortificacao: BrickWall,
  civis: Users,
  revista: Medal,
  cerimonia: Flag,
  exercicio: Swords,
  ajuda: HeartHandshake,
};
