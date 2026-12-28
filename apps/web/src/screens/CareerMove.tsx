import { canReceiveXp } from '@nd/shared';
import { Medal } from 'lucide-react';
import { useState } from 'react';
import { money } from '../format';
import { Button, Card, Sheet } from '../ui';
import { Thumb } from '../ui/Art';
import { CAREER_ART } from './career-art';
import './Town.css';

export interface CareerChangeInfo {
  served: { career: string; name: string; rankName: string }[];
  /** XP que espera uma carreira nova; nulo depois da escolha. */
  pending: { xp: number; keepCents: number } | null;
}
interface Option {
  id: string;
  name: string;
  /** Nulo para quem ainda não está nela. */
  xp: number | null;
}
const num = (n: number) => n.toLocaleString('pt-BR');

/**
 * Fim das carreiras de polícia e bombeiros (doc 57): o título de quem serviu fica, e o XP vai para uma
 * carreira civil que a pessoa escolhe quando quiser.
 */
export function CareerMove({
  change,
  careers,
  busy,
  onMove,
}: {
  change: CareerChangeInfo;
  careers: Option[];
  busy: boolean;
  onMove: (id: string, name: string) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(!!change.pending);
  const options = careers
    .filter((c) => canReceiveXp(c.id))
    .sort((a, b) => Number(b.xp !== null) - Number(a.xp !== null));
  const [pick, setPick] = useState<string | null>(null);
  const chosen = options.find((o) => o.id === pick) ?? options[0]!;
  const served = `Você serviu como ${change.served.map((s) => s.rankName).join(' e ')}`;
  const p = change.pending;
  if (!p)
    return (
      <p className="sm row" style={{ margin: 0, gap: 8 }}>
        <Medal size={18} aria-hidden /> {served}
      </p>
    );
  return (
    <>
      <Card title="Sua carreira mudou">
        <p className="muted" style={{ marginTop: 0 }}>
          {served}. O título é seu, e os jogos dela agora são de todos.
        </p>
        <Button block onClick={() => setOpen(true)}>
          {p.xp ? `Escolher para onde vão ${num(p.xp)} XP` : 'Escolher a nova carreira'}
        </Button>
      </Card>
      <Sheet open={open} onClose={() => setOpen(false)} title="Sua carreira mudou" tall>
        <div className="stack">
          <p className="muted" style={{ margin: 0 }}>
            {served}. O título fica com você, e os jogos dessa carreira agora são de todos. Sem prazo para
            escolher.
          </p>
          <h3 className="sec" style={{ margin: 0 }}>
            {p.xp ? `Para onde vão os seus ${num(p.xp)} XP?` : 'Qual é a sua nova carreira?'}
          </h3>
          <div className="stack" role="radiogroup" aria-label="Nova carreira">
            {options.map((o) => (
              <button
                key={o.id}
                className="town-opt"
                role="radio"
                aria-checked={o.id === chosen.id}
                onClick={() => setPick(o.id)}
              >
                <Thumb id={CAREER_ART[o.id] ?? 'escola'} size={52} />
                <span className="grow">
                  <span className="h">{o.name}</span>
                  <br />
                  <span className="sm">
                    {o.xp === null
                      ? 'Entrada direta, sem prova'
                      : p.xp
                        ? `Você já está nela: ${num(o.xp)} XP viram ${num(o.xp + p.xp)}`
                        : 'Você já está nela'}
                  </span>
                </span>
              </button>
            ))}
          </div>
          <p className="sm" style={{ margin: 0 }}>
            Os pontos de habilidade voltam com o XP, para gastar na nova carreira.
            {p.keepCents
              ? ` Seu salário de ${money(p.keepCents)} por dia continua até a nova patente pagar mais.`
              : ''}{' '}
            A próxima patente segue pedindo missões, tempo e exame. A escolha é uma só.
          </p>
        </div>
        <div className="sheet-foot">
          <Button
            block
            disabled={busy}
            onClick={async () => {
              if (await onMove(chosen.id, chosen.name)) setOpen(false);
            }}
          >
            {p.xp ? `Levar meu XP para ${chosen.name}` : `Entrar em ${chosen.name}`}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
