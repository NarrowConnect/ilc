import {
  COMPANY_ACTIVITIES,
  formatDuration,
  KEEP_OPTIONS,
  MAKES,
  PRODUCTS,
  type ActivityId,
  type Expansion,
  type KeepPct,
  type Recipe,
} from '@nd/shared';
import { ChevronRight, Clock, Coins, Hammer, Lock } from 'lucide-react';
import { useMemo, useState } from 'react';
import { api } from '../api';
import { money, unitPrice } from '../format';
import { Pill, ProgressBar, Sheet } from '../ui';
import { ConfirmButton } from '../ui/Hint';
import { firmKind } from '../world/models';
import { kindThumbs } from '../world/thumbs';
import { recipeText } from './Company';
import { agree, chainOf, ofStage, stageGain, theStage, toStage, type StageLike } from './stage-rules';
import './Stages.css';

/**
 * Empresa que cresce (doc 53, etapa 5): a linha das etapas, o destino do que cada uma faz e a ampliação.
 */
export interface StageInfo extends StageLike {
  startedAt: string;
  readyAt: string;
  current: { finishAt: string; baseSeconds: number } | null;
}
type Run = (fn: () => Promise<unknown>, ok?: string) => Promise<boolean>;

const name = (a: ActivityId) => COMPANY_ACTIVITIES[a].name;
const secondsLeft = (iso: string, now: number) => Math.max(0, (Date.parse(iso) - now) / 1000);

/** As etapas em linha, do insumo ao produto final. Tocar escolhe a que aparece abaixo. */
export function StageLine({
  stages,
  chosen,
  now,
  onChoose,
}: {
  stages: StageInfo[];
  chosen: ActivityId;
  now: number;
  onChoose: (a: ActivityId) => void;
}) {
  const key = stages.map((s) => s.activity).join();
  const pics = useMemo(() => kindThumbs(key.split(',')), [key]);
  return (
    <div className="stages" role="group" aria-label="Etapas da empresa">
      {stages.flatMap((s, i) => {
        const left = s.status === 'em_obra' ? s.readyAt : s.current?.finishAt;
        return [
          i ? <ChevronRight key={`${s.activity}-seta`} size={16} aria-hidden /> : null,
          <button
            key={s.activity}
            className={s.status === 'pronta' && s.current ? 'on' : ''}
            aria-pressed={chosen === s.activity}
            onClick={() => onChoose(s.activity)}
          >
            {pics[s.activity] ? <img src={pics[s.activity]} alt="" /> : null}
            <b>{name(s.activity)}</b>
            <small>
              {left
                ? `${s.status === 'em_obra' ? 'Obra, ' : ''}${short(secondsLeft(left, now))}`
                : agree(s.activity, 'Parad')}
            </small>
          </button>,
        ];
      })}
    </div>
  );
}
/** Tempo curto para caber no cartão: só a maior unidade. */
const short = (s: number) =>
  s >= 3600 ? `${Math.ceil(s / 3600)} h` : s >= 60 ? `${Math.ceil(s / 60)} min` : `${Math.ceil(s)} s`;

/** Foto da empresa como está no mapa, com todas as etapas prontas. */
export function FirmPicture({ stages }: { stages: ActivityId[] }) {
  const kind = firmKind(stages);
  const pics = useMemo(() => kindThumbs([kind]), [kind]);
  return pics[kind] ? <img className="firm-pic" src={pics[kind]} alt="" /> : null;
}

/** Obra de uma etapa: quanto falta para ela produzir. */
export function StageWork({ s, now }: { s: StageInfo; now: number }) {
  const total = (Date.parse(s.readyAt) - Date.parse(s.startedAt)) / 1000;
  const left = secondsLeft(s.readyAt, now);
  return (
    <div className="card">
      <div className="h" style={{ marginBottom: 10 }}>
        {name(s.activity)} em obra
      </div>
      <ProgressBar
        value={total - left}
        max={total}
        label={left > 0 ? `Faltam ${formatDuration(left)}` : 'Concluindo…'}
      />
      <p className="sm" style={{ margin: '10px 0 0' }}>
        O resto da empresa continua produzindo.
      </p>
    </div>
  );
}

/** Para onde vai o que a etapa faz: guardar para a seguinte, metade ou vender. */
export function KeepChoice({
  companyId,
  s,
  busy,
  run,
}: {
  companyId: string;
  s: StageInfo;
  busy: boolean;
  run: Run;
}) {
  if (!s.feeds) return null;
  const p = PRODUCTS[MAKES[s.activity]];
  const labels: Record<KeepPct, string> = {
    100: `Tudo ${toStage(s.feeds)}`,
    50: 'Metade',
    0: 'Vender tudo',
  };
  return (
    <section>
      <h2 style={{ fontSize: 18, marginBottom: 10 }}>Para onde vai: {p.name.toLowerCase()}</h2>
      <div className="chips" role="group" aria-label={`Destino de ${p.name.toLowerCase()}`}>
        {KEEP_OPTIONS.map((k) => (
          <button
            key={k}
            className="chip"
            aria-pressed={s.keepPct === k}
            disabled={busy}
            onClick={() =>
              s.keepPct !== k &&
              void run(
                () => api(`/companies/${companyId}/keep`, { body: { activity: s.activity, keepPct: k } }),
                'Destino guardado',
              )
            }
          >
            {labels[k]}
          </button>
        ))}
      </div>
      <p className="sm" style={{ margin: '10px 0 0' }}>
        {s.keepPct === 0
          ? 'A aba Mercado sugere vender tudo, e a equipe não usa este material sozinha.'
          : `Guardado para ${theStage(s.feeds)}: ${s.reservedQty.toLocaleString('pt-BR')} ${p.unit}. A venda sugerida deixa essa parte no depósito.`}
      </p>
    </section>
  );
}

/** Receita comum ou especial, para a etapa que tem duas (doc 53, etapa 8). */
export function RecipeChoice({
  companyId,
  s,
  market,
  busy,
  run,
}: {
  companyId: string;
  s: { activity: ActivityId; special: boolean; recipe: Recipe; other: Recipe };
  market: readonly { product: string; priceCents: number }[];
  busy: boolean;
  run: Run;
}) {
  const options = [
    { special: false, recipe: s.special ? s.other : s.recipe },
    { special: true, recipe: s.special ? s.recipe : s.other },
  ];
  const { output } = s.special ? options[1]!.recipe : options[0]!.recipe;
  const price = market.find((m) => m.product === output.product)?.priceCents ?? 0;
  return (
    <section>
      <h2 style={{ fontSize: 18, marginBottom: 10 }}>O que {theStage(s.activity)} faz</h2>
      <div className="chips" role="group" aria-label={`O que ${theStage(s.activity)} faz`}>
        {options.map((o) => (
          <button
            key={String(o.special)}
            className="chip"
            aria-pressed={s.special === o.special}
            disabled={busy}
            onClick={() =>
              s.special !== o.special &&
              void run(
                () =>
                  api(`/companies/${companyId}/recipe`, {
                    body: { activity: s.activity, special: o.special },
                  }),
                'Vale a partir do próximo ciclo',
              )
            }
          >
            {o.special ? PRODUCTS[o.recipe.output.product].name : 'Pão comum'}
          </button>
        ))}
      </div>
      <p className="sm" style={{ margin: '10px 0 0' }}>
        {recipeText(options[s.special ? 1 : 0]!.recipe)}. O Mercado Nacional paga {unitPrice(price)} por
        unidade hoje.
      </p>
    </section>
  );
}

/** Entrada para a ampliação, com o próximo passo e o preço. */
export function GrowEntry({
  expansion,
  onOpen,
}: {
  expansion: { open: boolean; options: ({ activity: ActivityId } & Expansion)[] };
  onOpen: () => void;
}) {
  const next = expansion.options.at(-1);
  const pics = useMemo(() => (next ? kindThumbs([next.activity]) : {}), [next?.activity]);
  if (!next || !expansion.open) return null;
  return (
    <button className="town-opt" onClick={onOpen}>
      {pics[next.activity] ? <img className="town-mini" src={pics[next.activity]} alt="" /> : <Hammer />}
      <span className="grow">
        <span className="h">Ampliar a empresa</span>
        <span className="sm" style={{ display: 'block' }}>
          {expansion.options.map((o) => name(o.activity)).join(' ou ')} por {money(next.costCents)}
        </span>
      </span>
      <ChevronRight size={18} color="var(--muted)" />
    </button>
  );
}

export function GrowSheet({
  open,
  company,
  freeCents,
  recipes,
  market,
  icBps,
  busy,
  run,
  onClose,
}: {
  open: boolean;
  company: {
    id: string;
    stages: StageInfo[];
    expansion: { open: boolean; options: ({ activity: ActivityId } & Expansion)[] };
    status: string;
  };
  freeCents: number;
  recipes: Record<ActivityId, Recipe>;
  market: Parameters<typeof stageGain>[1];
  icBps: number;
  busy: boolean;
  run: Run;
  onClose: () => void;
}) {
  const { options } = company.expansion;
  const [picked, setPicked] = useState<ActivityId | null>(null);
  const next = options.find((o) => o.activity === picked) ?? options.at(-1);
  const owned = company.stages.map((s) => s.activity);
  const chain = chainOf(owned[0]!);
  const after = next ? chain.filter((a) => owned.includes(a) || a === next.activity) : owned;
  const shot = firmKind(after);
  const pics = useMemo(() => (open ? kindThumbs([shot, ...chain]) : {}), [open, shot, chain]);
  const gain = next ? stageGain(recipes, market, owned, next.activity, icBps) : null;
  const short = next ? Math.max(0, next.costCents - freeCents) : 0;
  return (
    <Sheet open={open} onClose={onClose} title="Ampliar a empresa" tall>
      <div className="worth">
        {pics[shot] ? (
          <div className="grow-shot">
            <img src={pics[shot]} alt="" />
            <span>Como vai ficar</span>
          </div>
        ) : null}
        <div className="grow-list">
          {chain.map((a) => {
            const has = company.stages.find((s) => s.activity === a);
            const can = options.find((o) => o.activity === a);
            const text = (
              <>
                {pics[a] ? <img className="stage-pic" src={pics[a]} alt="" /> : null}
                <span>
                  <b>{name(a)}</b>
                  <span className="sm" style={{ display: 'block' }}>
                    {recipeText(recipes[a])}
                  </span>
                </span>
                {has ? (
                  <Pill tone={has.status === 'pronta' ? 'ok' : 'warn'}>
                    {has.status === 'pronta' ? agree(a, 'Pront') : 'Em obra'}
                  </Pill>
                ) : can ? (
                  <em>{money(can.costCents)}</em>
                ) : (
                  <Lock size={18} aria-label="Depois da etapa vizinha" />
                )}
              </>
            );
            return can && options.length > 1 ? (
              <button
                key={a}
                className="grow-row"
                aria-pressed={next?.activity === a}
                onClick={() => setPicked(a)}
              >
                {text}
              </button>
            ) : (
              <div key={a} className={`grow-row ${has || can ? '' : 'later'}`}>
                {text}
              </div>
            );
          })}
        </div>
        {gain && next ? (
          <section>
            <h3 className="h">O que muda</h3>
            <dl className="worth-sum">
              <div>
                <dt>
                  {gain.qty} {PRODUCTS[gain.product].unit} de {PRODUCTS[gain.product].name.toLowerCase()}{' '}
                  {gain.kind === 'vender' ? 'vendidos assim' : 'comprados no Mercado'}
                </dt>
                <dd>{money(gain.before)}</dd>
              </div>
              <div className="left">
                <dt>
                  {gain.kind === 'vender'
                    ? `Os mesmos, depois ${ofStage(next.activity)}`
                    : `Vindos ${ofStage(next.activity)}`}
                </dt>
                <dd>{money(gain.after)}</dd>
              </div>
            </dl>
            <p className="sm">
              O nível e a equipe valem para todas as etapas. Preços de hoje: o país compra uma quantidade por
              dia, e mais gente vendendo o mesmo produto enche essa conta mais cedo.
            </p>
          </section>
        ) : null}
      </div>
      {next ? (
        <div className="sheet-foot">
          <ConfirmButton
            disabled={busy}
            info={{
              icon: <Hammer />,
              title: `Construir ${theStage(next.activity)}`,
              text: 'A obra corre sozinha, e a empresa continua produzindo enquanto isso.',
              rows: [
                { icon: <Coins />, label: 'Sai do caixa', value: money(next.costCents) },
                { icon: <Coins />, label: 'Caixa livre', value: money(freeCents) },
                { icon: <Clock />, label: 'Tempo de obra', value: formatDuration(next.seconds) },
              ],
              blocked:
                company.status === 'recuperacao'
                  ? 'A empresa está em recuperação. Regularize a folha antes de ampliar.'
                  : short
                    ? `Faltam ${money(short)} no caixa livre. Venda mais ou aporte na aba Dinheiro.`
                    : null,
              action: {
                label: 'Construir',
                run: async () => {
                  const ok = await run(
                    () => api(`/companies/${company.id}/stages`, { body: { activity: next.activity } }),
                    'Obra começada',
                  );
                  if (ok) onClose();
                  return ok;
                },
              },
            }}
          >
            {short ? `Faltam ${money(short)}` : `Construir por ${money(next.costCents)}`}
          </ConfirmButton>
        </div>
      ) : null}
    </Sheet>
  );
}
