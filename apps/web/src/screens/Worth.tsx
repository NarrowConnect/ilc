import { COMPANY_ACTIVITIES, PRODUCTS, WORTH_MIN_DAYS, type ActivityId, type ProductId } from '@nd/shared';
import { AlertTriangle, CalendarClock, Store, TrendingUp, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { api } from '../api';
import { dayText, money, unitPrice } from '../format';
import { Button, Sheet, Spinner } from '../ui';
import { profitBars, shortMoney } from './goals-rules';

/** Painel "Vale a pena?" (doc 47, seção 3.2). Todas as contas vêm do servidor. */
interface WorthData {
  activity: ActivityId;
  days: { day: string; resultCents: number }[];
  resultCents: number;
  ileCents: number;
  netCents: number;
  unit: {
    product: ProductId;
    inCents: number;
    input: ProductId | null;
    outCents: number;
    leftCents: number;
    guess: boolean;
    /** O insumo vem de outra etapa da empresa. */
    own: boolean;
  };
  sales: { qty: number; nextRun: boolean; nowQty: number; nowCents: number; citizensCents: number };
  upgrade:
    | { state: 'max' }
    | {
        state: 'poucos_dias' | 'sem_lucro' | 'ok';
        name: string;
        costCents: number;
        times: number;
        missingDays: number;
        paybackDays: number | null;
        marketFull: boolean;
      };
}

export function WorthSheet({
  open,
  onClose,
  ...rest
}: {
  open: boolean;
  companyId: string;
  /** Etapas prontas: a conta por unidade é de uma por vez. */
  stages: ActivityId[];
  /** Parte do lucro que vai para a equipe; null sem equipe. */
  payrollPct: string | null;
  onMarket: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Vale a pena?" tall>
      <Panel {...rest} />
    </Sheet>
  );
}

const lower = (p: ProductId) => PRODUCTS[p].name.toLowerCase();
/** Quem se conta por unidade: no singular e no plural. */
const WORDS: Partial<Record<ProductId, [one: string, many: string]>> = {
  pao: ['pão', 'pães'],
  tabua: ['tábua', 'tábuas'],
  pao_especial: ['pão especial', 'pães especiais'],
  moveis: ['móvel', 'móveis'],
  maquinas: ['máquina', 'máquinas'],
};
/** "300 pães", "80 kg de farinha". */
const amountOf = (p: ProductId, q: number) => {
  const n = q.toLocaleString('pt-BR');
  const w = WORDS[p];
  return w ? `${n} ${w[q === 1 ? 0 : 1]}` : `${n} kg de ${lower(p)}`;
};
const oneOf = (p: ProductId) => WORDS[p]?.[0] ?? `kg de ${lower(p)}`;
/** Preço por unidade ao centavo: a terceira casa só atrapalha a comparação. */
const cents = (c: number) => (c < 0 ? `− ${unitPrice(Math.round(-c))}` : unitPrice(Math.round(c)));
const days = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'dia' : 'dias'}`;

function Panel({
  companyId,
  stages,
  payrollPct,
  onMarket,
}: {
  companyId: string;
  stages: ActivityId[];
  payrollPct: string | null;
  onMarket: () => void;
}) {
  const [w, setW] = useState<WorthData | null>(null);
  const [stage, setStage] = useState<ActivityId | null>(null);
  const load = useCallback(() => {
    api<WorthData>(`/companies/${companyId}/worth${stage ? `?activity=${stage}` : ''}`)
      .then(setW)
      .catch(() => {});
  }, [companyId, stage]);
  useEffect(load, [load]);
  if (!w) return <Spinner retry={load} />;
  const { unit, sales, upgrade } = w;
  // Pelos valores que aparecem: assim a conta fecha na tela.
  const left = Math.round(unit.inCents) - Math.round(unit.outCents);
  return (
    <div className="worth">
      <section>
        <span className="sm">
          {w.days.length > 1 ? `Lucro nos últimos ${w.days.length} dias` : 'Lucro de ontem'}
        </span>
        {w.days.length ? (
          <>
            <b className="big">{money(w.resultCents)}</b>
            <Bars list={w.days} />
            {w.ileCents > 0 ? (
              <p className="sm">{money(w.ileCents)} ficam guardados para o imposto sobre o lucro.</p>
            ) : null}
          </>
        ) : (
          <p className="sm">O primeiro dia da empresa fecha depois da meia-noite.</p>
        )}
      </section>

      {stages.length > 1 ? (
        <div className="chips" role="group" aria-label="Etapa">
          {stages.map((a) => (
            <button key={a} className="chip" aria-pressed={w.activity === a} onClick={() => setStage(a)}>
              {COMPANY_ACTIVITIES[a].name}
            </button>
          ))}
        </div>
      ) : null}
      <section>
        <h3 className="h">Cada {oneOf(unit.product)}</h3>
        <dl className="worth-sum">
          <div>
            <dt>Entra, já sem o imposto</dt>
            <dd>{cents(unit.inCents)}</dd>
          </div>
          {unit.input ? (
            <div>
              <dt>
                {unit.own ? 'O que renderia vendido como' : 'Sai em'} {lower(unit.input)}
                {unit.guess ? ' (preço de hoje)' : ''}
              </dt>
              <dd>{cents(unit.outCents)}</dd>
            </div>
          ) : null}
          <div className={left > 0 ? 'left' : 'loss'}>
            <dt>Sobra para a empresa</dt>
            <dd>{cents(left)}</dd>
          </div>
        </dl>
        {left <= 0 ? (
          <Note icon={<AlertTriangle />} warn>
            {unit.own
              ? 'Hoje rende mais vender o insumo do que transformar.'
              : 'Vender ao país assim dá prejuízo. Procure insumo mais barato ou anuncie a cidadãos.'}
          </Note>
        ) : payrollPct ? (
          <p className="sm">A equipe recebe depois: {payrollPct}% do lucro novo.</p>
        ) : null}
      </section>

      <section>
        <h3 className="h">
          {sales.nextRun ? 'Se produzir' : 'O que fazer com'} {amountOf(unit.product, sales.qty)}
        </h3>
        <div className="worth-way">
          <Store />
          <span>
            <b>Vender agora</b>
            <small>
              {sales.nowQty === 0
                ? 'O país volta a comprar amanhã'
                : sales.nowQty < sales.qty
                  ? `Hoje o país só compra ${amountOf(unit.product, sales.nowQty)}`
                  : 'O país paga na hora'}
            </small>
          </span>
          <b className="num">{money(sales.nowCents)}</b>
        </div>
        <div className="worth-way">
          <Users />
          <span>
            <b>Anunciar a cidadãos</b>
            <small>Só se alguém comprar</small>
          </span>
          <b className="num">até {money(sales.citizensCents)}</b>
        </div>
        {sales.nextRun ? null : (
          <Button block onClick={onMarket}>
            Ir para o Mercado
          </Button>
        )}
      </section>

      {upgrade.state === 'max' ? (
        <section>
          <h3 className="h">Nível máximo</h3>
          <p className="sm">Sua empresa já produz tudo o que pode por ciclo.</p>
        </section>
      ) : (
        <section>
          <h3 className="h">Subir para {upgrade.name}</h3>
          <p className="sm">
            Custa {money(upgrade.costCents)} e produz {upgrade.times.toLocaleString('pt-BR')} vezes o de hoje.
          </p>
          {upgrade.state === 'ok' ? (
            <Note icon={<TrendingUp />}>
              No ritmo desta semana, <b>se paga em cerca de {days(upgrade.paybackDays!)}</b>.
            </Note>
          ) : upgrade.state === 'poucos_dias' ? (
            <Note icon={<CalendarClock />}>
              {upgrade.missingDays === 1 ? 'Falta 1 dia' : `Faltam ${upgrade.missingDays} dias`} com movimento
              para calcular. São precisos {WORTH_MIN_DAYS} na semana.
            </Note>
          ) : (
            <Note icon={<AlertTriangle />} warn>
              A semana não deu lucro. Acerte isso antes de subir de nível.
            </Note>
          )}
          {upgrade.marketFull ? (
            <Note icon={<AlertTriangle />} warn>
              O país comprou tudo o que queria num dia desta semana. Produzindo mais, talvez você precise
              vender a cidadãos.
            </Note>
          ) : null}
        </section>
      )}
    </div>
  );
}

function Note({ icon, warn, children }: { icon: ReactNode; warn?: boolean; children: ReactNode }) {
  return (
    <p className={`worth-note ${warn ? 'warn' : ''}`}>
      {icon}
      <span>{children}</span>
    </p>
  );
}

/** Lucro de cada dia: sobe da linha quando ganhou, desce quando gastou mais do que vendeu. */
function Bars({ list }: { list: WorthData['days'] }) {
  const { zero, bars } = profitBars(list.map((d) => d.resultCents));
  const text = list.map((d) => `${dayText(d.day)}: ${money(d.resultCents)}`).join('; ');
  const letter = (day: string) =>
    new Date(`${day}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'narrow', timeZone: 'UTC' });
  return (
    <div className="worth-bars" role="img" aria-label={`Lucro por dia. ${text}`}>
      {list.map((d, i) => {
        const loss = d.resultCents < 0;
        return (
          <div key={d.day}>
            <div className="worth-area">
              <i
                className={loss ? 'loss' : ''}
                style={{ top: `${loss ? zero : zero - bars[i]!}%`, height: `${bars[i]}%` }}
              />
              <small style={loss ? { top: `${zero + bars[i]!}%` } : { bottom: `${100 - zero + bars[i]!}%` }}>
                {shortMoney(d.resultCents)}
              </small>
            </div>
            <em>{letter(d.day)}</em>
          </div>
        );
      })}
    </div>
  );
}
