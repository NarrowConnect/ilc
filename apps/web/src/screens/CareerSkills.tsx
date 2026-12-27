import {
  CAREER_BRANCHES,
  CAREER_SKILL_MESSAGES,
  CAREER_SKILLS,
  careerSkillPoints,
  careerSkillProblem,
  careerSkillText,
  type CareerSkillRules,
} from '@nd/shared';
import {
  Atom,
  BadgeCheck,
  BookOpen,
  Bot,
  BrickWall,
  Building2,
  Calculator,
  ChartLine,
  ClipboardCheck,
  Construction,
  DraftingCompass,
  Factory,
  FileText,
  FlaskConical,
  Hammer,
  Handshake,
  HardHat,
  LibraryBig,
  Lightbulb,
  Microscope,
  NotebookPen,
  PenLine,
  Rocket,
  Ruler,
  Scale,
  Settings2,
  ShoppingCart,
  Sparkles,
  Stamp,
  Star,
  Tag,
  Timer,
  Flashlight,
  RadioTower,
  CarFront,
  Search,
  Fingerprint,
  ShieldCheck,
  Siren,
  Droplets,
  Truck,
  Dumbbell,
  LifeBuoy,
  Cross,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { api, ApiError } from '../api';
import { TopBar } from '../shell';
import { refreshToday } from '../today';
import { Card, useToast } from '../ui';
import { Act, Stat } from '../ui/Hint';
import '../ui/skills.css';

/** Um ícone para cada habilidade (chaves em `packages/shared/src/career-skills.ts`). */
const ICONS: Record<string, LucideIcon> = {
  microscopio: Microscope,
  frasco: FlaskConical,
  atomo: Atom,
  caderno: NotebookPen,
  lampada: Lightbulb,
  foguete: Rocket,
  martelo: Hammer,
  capacete: HardHat,
  guindaste: Construction,
  regua: Ruler,
  compasso: DraftingCompass,
  tijolos: BrickWall,
  relogio: Timer,
  engrenagem: Settings2,
  robo: Bot,
  lista: ClipboardCheck,
  selo: BadgeCheck,
  fabrica: Factory,
  etiqueta: Tag,
  aperto: Handshake,
  carrinho: ShoppingCart,
  calculadora: Calculator,
  grafico: ChartLine,
  predio: Building2,
  documento: FileText,
  caneta: PenLine,
  carimbo: Stamp,
  livro: BookOpen,
  balanca: Scale,
  biblioteca: LibraryBig,
  lanterna: Flashlight,
  radio: RadioTower,
  viatura: CarFront,
  lupa: Search,
  digital: Fingerprint,
  distintivo: ShieldCheck,
  sirene: Siren,
  gota: Droplets,
  caminhao: Truck,
  halter: Dumbbell,
  boia: LifeBuoy,
  curativo: Cross,
};
const Icon = ({ id }: { id: string }) => {
  const I = ICONS[id] ?? Star;
  return <I size={26} aria-hidden />;
};

/** Árvore de uma carreira civil (doc 34, etapa 4). O servidor confere pontos, ordem e carreira ativa. */
export function CareerSkills({
  career,
  xp,
  owned,
  rules,
  onLearned,
  onClose,
}: {
  career: { id: string; name: string };
  xp: number;
  owned: string[];
  rules: CareerSkillRules;
  onLearned: () => void;
  onClose: () => void;
}) {
  const toast = useToast();
  const [mine, setMine] = useState(owned);
  const points = careerSkillPoints(xp, mine, career.id, rules);
  const learn = async (id: string, name: string) => {
    try {
      await api('/careers/skills', { body: { skill: id } });
      setMine((m) => [...m, id]);
      toast(`${name}: habilidade aprendida`, 'ok');
      onLearned();
      void refreshToday();
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
      return false;
    }
  };
  const active = CAREER_SKILLS.filter((s) => s.career === career.id && mine.includes(s.id));
  return (
    <>
      <TopBar title={`Árvore de ${career.name}`} back={onClose} />
      <main className="page">
        <div className="stats">
          <Stat
            icon={<Sparkles />}
            label="Pontos de habilidade"
            value={points.free}
            tone={points.free ? 'gold' : undefined}
            text={`Um ponto a cada ${rules.xpPerPoint} XP desta carreira. O XP não é gasto.`}
          />
          <Stat
            icon={<Star />}
            label="XP na carreira"
            value={xp}
            text={`Próximo ponto em ${rules.xpPerPoint - (xp % rules.xpPerPoint)} XP.`}
          />
        </div>
        <div className="skill-tree two">
          {CAREER_BRANCHES.filter((b) => b.career === career.id).map((b) => (
            <div key={b.id} className="skill-branch">
              <h4>{b.name}</h4>
              {CAREER_SKILLS.filter((s) => s.career === career.id && s.branch === b.id).map((s) => {
                const pr = careerSkillProblem(s.id, mine, xp, rules);
                const cost = rules.tierCost[s.tier - 1]!;
                return (
                  <Act
                    key={s.id}
                    className={`skill ${pr === 'SKILL_OWNED' ? 'owned' : pr ? 'locked' : 'open'}`}
                    info={{
                      icon: <Icon id={s.icon} />,
                      title: s.name,
                      text: `${careerSkillText(s, rules)}.`,
                      rows: [
                        {
                          icon: <Sparkles />,
                          label: 'Custo',
                          value: `${cost} ponto${cost === 1 ? '' : 's'}`,
                        },
                        { icon: <Sparkles />, label: 'Seus pontos livres', value: points.free },
                      ],
                      blocked: pr ? CAREER_SKILL_MESSAGES[pr] : null,
                      action: { label: 'Aprender', run: () => learn(s.id, s.name) },
                    }}
                  >
                    <span className="skill-ico">
                      <Icon id={s.icon} />
                    </span>
                    <span>{s.name}</span>
                  </Act>
                );
              })}
            </div>
          ))}
        </div>
        {active.length ? (
          <Card title="Valendo agora" className="list">
            {active.map((s) => (
              <div className="it" key={s.id}>
                <Icon id={s.icon} />
                <div className="grow">{careerSkillText(s, rules)}</div>
              </div>
            ))}
          </Card>
        ) : null}
      </main>
    </>
  );
}
