import {
  BAND_LABEL,
  ECON_EVENT_KINDS,
  PRODUCT_IDS,
  PRODUCTS,
  type EconEventKind,
  type InflationBand,
  type ProductId,
} from '@nd/shared';
import { CalendarDays, CalendarRange, Gift, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type EconomyReport } from '../api';
import { money } from '../format';
import { TopBar } from '../shell';
import { Button, Card, Field, Pill, ProgressBar, Spinner, useToast } from '../ui';
import { Stat } from '../ui/Hint';
import { Thumb } from '../ui/Art';

const REASON: Record<string, string> = {
  citizen_opening: 'Aberturas de conta',
  prbc_guaranteed: 'Renda garantida',
  prbc_complementary: 'Renda complementar',
  reward: 'Recompensas',
  salary: 'Salários (renda da população)',
  career_salary: 'Salários das carreiras',
  adjustment: 'Ajustes',
  transfer: 'Transferências',
  tax: 'Tributos (IC e ILE)',
  issuance: 'Emissão do BCD',
  construction: 'Obras no terreno',
  lot_purchase: 'Venda de lotes',
  copa_prize: 'Prêmios da Copa de Inteligência',
  company_upgrade: 'Níveis de empresas',
  company_expansion: 'Ampliação de empresas',
  staff_training: 'Treino de funcionários',
  market_sale: 'Compras do Mercado Nacional',
  export_sale: 'Cargas vendidas a outros países',
  import_purchase: 'Enfeites de fora',
  market_purchase: 'Insumos vendidos pelo Mercado',
  budget_allocation: 'Dotação aos ministérios',
  public_expense: 'Despesas públicas',
};
const SOURCE: Record<string, string> = {
  minigame: 'Mini jogos',
  quiz: 'Quiz Constitucional',
  quiz_diario: 'Quiz Diário',
  mission: 'Missões',
  contract: 'Contratos',
  research: 'Pesquisa',
  spy: 'Infiltrados',
};
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
const dayLabel = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    weekday: 'short',
  });

interface Engagement {
  since: string | null;
  retention: { days: number; base: number; back: number }[];
  active: { day: number; week: number; month: number };
  plansToday: number;
  citizens: number;
  journey: { id: string; title: string; done: number }[];
}

/** Quantos cidadãos voltam e onde param nos primeiros passos (doc 34). */
function EngagementCard({ e }: { e: Engagement }) {
  return (
    <Card title="Cidadãos que voltam">
      <div className="stats">
        <Stat
          icon={<Users />}
          label="Ativos hoje"
          value={e.active.day}
          text="Pessoas que abriram o app hoje."
        />
        <Stat icon={<CalendarDays />} label="Ativos em 7 dias" value={e.active.week} />
        <Stat icon={<CalendarRange />} label="Ativos em 30 dias" value={e.active.month} />
        <Stat
          icon={<Gift />}
          label="Planos do dia fechados hoje"
          value={e.plansToday}
          text="Quem completou as áreas e recebeu o acelerador."
        />
      </div>
      <div style={{ display: 'grid', gap: 10, marginTop: 14 }}>
        {e.retention.map((r) => (
          <ProgressBar
            key={r.days}
            value={r.back}
            max={Math.max(1, r.base)}
            label={`Voltaram ${r.days} dia${r.days === 1 ? '' : 's'} depois`}
            right={r.base ? `${Math.round((r.back / r.base) * 100)}% de ${r.base}` : 'Sem dados ainda'}
          />
        ))}
      </div>
      <div className="lbl" style={{ margin: '16px 0 8px' }}>
        Primeiros passos, de {e.citizens} cidadãos
      </div>
      <div style={{ display: 'grid', gap: 10 }}>
        {e.journey.map((j) => (
          <ProgressBar
            key={j.id}
            value={j.done}
            max={Math.max(1, e.citizens)}
            label={j.title}
            right={String(j.done)}
          />
        ))}
      </div>
    </Card>
  );
}

/** Painel de economia (admin): quanto o Tesouro emitiu por dia e por fonte, e quanto o teto diário segurou. */
export function Economy() {
  const [data, setData] = useState<EconomyReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<EconomyReport>('/admin/economy?days=14')
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, []);

  const [eng, setEng] = useState<Engagement | null>(null);
  useEffect(() => {
    api<Engagement>('/admin/engagement')
      .then(setEng)
      .catch(() => {});
  }, []);

  return (
    <>
      <TopBar title="Economia" back />
      <main className="page">
        {error ? <Card>{error}</Card> : null}
        {!data && !error ? <Spinner /> : null}
        {data ? (
          <>
            <div className="between">
              <div>
                <div className="sm">Tesouro Nacional</div>
                <div className="big" style={{ fontSize: 'clamp(28px, 10vw, 40px)' }}>
                  {money(data.treasuryBalanceCents)}
                </div>
                <div className="sm">De {money(data.issuedCents)} emitidos pelo BCD</div>
              </div>
              <Thumb id="tesouro" size={64} />
            </div>
            <Stability />
            {eng ? <EngagementCard e={eng} /> : null}
            <div className="sec">População virtual</div>
            <Card className="list">
              <div className="it">
                <div className="grow sm">Habitantes</div>
                <span className="num">{data.population.total.toLocaleString('pt-BR')}</span>
              </div>
              <div className="it">
                <div className="grow sm">Em idade ativa (mão de obra)</div>
                <span className="num">{data.population.active.toLocaleString('pt-BR')}</span>
              </div>
              <div className="it">
                <div className="grow sm">Empregados (funcionários das empresas)</div>
                <span className="num">{data.population.employed.toLocaleString('pt-BR')}</span>
              </div>
              <div className="it">
                <div className="grow sm">Sem emprego</div>
                <span className="num">{data.population.unemployed.toLocaleString('pt-BR')}</span>
              </div>
            </Card>
            <div className="sec">Saídas e entradas do Tesouro por dia (14 dias)</div>
            {data.days.length === 0 ? (
              <div className="empty">Sem movimento no período.</div>
            ) : (
              data.days.map((d) => {
                const rewards = Object.entries(d.rewardsBySource);
                const held = rewards.reduce((a, [, r]) => a + r.requested - r.granted, 0);
                return (
                  <Card key={d.day} className="list">
                    <div className="it">
                      <div className="grow h">{dayLabel(d.day)}</div>
                      <span className="num">{money(sum(d.treasuryOutByReason))}</span>
                    </div>
                    {Object.entries(d.treasuryOutByReason).map(([r, v]) => (
                      <div className="it" key={r}>
                        <div className="grow sm">{REASON[r] ?? r}</div>
                        <span className="sm num">{money(v)}</span>
                      </div>
                    ))}
                    {rewards.map(([s, r]) => (
                      <div className="it" key={s} style={{ paddingLeft: 16 }}>
                        <div className="grow sm">
                          {'↳ '}
                          {SOURCE[s] ?? s}, {r.count} {r.count === 1 ? 'partida' : 'partidas'}
                        </div>
                        <span className="sm num">{money(r.granted)}</span>
                      </div>
                    ))}
                    {held > 0 ? (
                      <div className="it">
                        <div className="grow sm">Segurado pelo teto diário</div>
                        <Pill tone="muted">{money(held)}</Pill>
                      </div>
                    ) : null}
                    {Object.keys(d.treasuryInByReason ?? {}).length ? (
                      <>
                        <div className="it">
                          <div className="grow sm h">Entrou no Tesouro</div>
                          <span className="num">{money(sum(d.treasuryInByReason))}</span>
                        </div>
                        {Object.entries(d.treasuryInByReason).map(([r, v]) => (
                          <div className="it" key={`in-${r}`}>
                            <div className="grow sm">{REASON[r] ?? r}</div>
                            <span className="sm num">{money(v)}</span>
                          </div>
                        ))}
                      </>
                    ) : null}
                  </Card>
                );
              })
            )}
          </>
        ) : null}
      </main>
    </>
  );
}

export const BAND_TONE: Record<InflationBand, 'ok' | 'info' | 'warn' | 'danger'> = {
  deflacao: 'info',
  estavel: 'ok',
  atencao: 'warn',
  instabilidade: 'danger',
  crise: 'danger',
};

interface Panel {
  series: {
    day: string;
    circulationCents: number;
    gdpCents: number;
    basketCents: number;
    inflationBps: number | null;
    band: InflationBand;
    companiesActive: number;
    treasuryCents: number;
  }[];
  events: {
    id: string;
    kindLabel: string;
    product: ProductId;
    effectBps: number;
    startsAt: string;
    endsAt: string;
    note: string;
    active: boolean;
  }[];
}

/** Estabilidade (SNEE): série diária, faixa atual e eventos econômicos (doc 16, F5-11). */
function Stability() {
  const toast = useToast();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [kind, setKind] = useState<EconEventKind>('superproducao_agricola');
  const [product, setProduct] = useState<ProductId>('trigo');
  const [pct, setPct] = useState('-30');
  const [days, setDays] = useState('5');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    api<Panel>('/admin/snee?days=14').then(setPanel);
  }, []);
  useEffect(load, [load]);
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast(ok, 'ok');
      load();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
    } finally {
      setBusy(false);
    }
  };
  const last = panel?.series.at(-1);
  const bps = Math.round(Number(pct.replace(',', '.')) * 100);

  return (
    <>
      <div className="sec">Estabilidade econômica</div>
      {!panel ? (
        <Spinner />
      ) : (
        <>
          <Card className="list">
            <div className="it">
              <div className="grow sm">Faixa atual</div>
              {last ? (
                <Pill tone={BAND_TONE[last.band]}>{BAND_LABEL[last.band]}</Pill>
              ) : (
                <span className="sm">sem retrato</span>
              )}
            </div>
            {panel.series
              .slice()
              .reverse()
              .map((r) => (
                <div className="it" key={r.day}>
                  <div className="grow">
                    <div className="sm h">{dayLabel(r.day)}</div>
                    <div className="sm">
                      Circulação {money(r.circulationCents)}, PIB {money(r.gdpCents)}, empresas ativas:{' '}
                      {r.companiesActive}
                    </div>
                  </div>
                  <span className="num">
                    {r.inflationBps === null
                      ? '–'
                      : `${(r.inflationBps / 100).toFixed(2).replace('.', ',')}%`}
                  </span>
                </div>
              ))}
          </Card>
          <Card title="Eventos econômicos" className="list">
            {panel.events.length === 0 ? <div className="empty">Nenhum evento.</div> : null}
            {panel.events.map((e) => (
              <div className="it" key={e.id}>
                <div className="grow">
                  <div className="h">
                    {e.kindLabel}, {PRODUCTS[e.product].name}
                  </div>
                  <div className="sm">
                    {e.effectBps > 0 ? '+' : ''}
                    {e.effectBps / 100}% no preço, até {new Date(e.endsAt).toLocaleDateString('pt-BR')}
                  </div>
                </div>
                {e.active ? (
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      run(() => api(`/admin/snee/events/${e.id}/end`, { method: 'POST' }), 'Evento encerrado')
                    }
                  >
                    Encerrar
                  </Button>
                ) : (
                  <Pill tone="muted">Encerrado</Pill>
                )}
              </div>
            ))}
          </Card>
          <Card title="Novo evento">
            <Field label="Tipo">
              <select
                className="input"
                value={kind}
                onChange={(e) => setKind(e.target.value as EconEventKind)}
              >
                {Object.entries(ECON_EVENT_KINDS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Produto">
              <select
                className="input"
                value={product}
                onChange={(e) => setProduct(e.target.value as ProductId)}
              >
                {PRODUCT_IDS.map((p) => (
                  <option key={p} value={p}>
                    {PRODUCTS[p].name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Efeito no preço (%)">
              <input
                className="input"
                inputMode="decimal"
                value={pct}
                onChange={(e) => setPct(e.target.value)}
              />
            </Field>
            <Field label="Duração (dias)">
              <input
                className="input"
                inputMode="numeric"
                value={days}
                onChange={(e) => setDays(e.target.value)}
              />
            </Field>
            <Button
              block
              disabled={busy || !Number.isInteger(bps) || bps === 0 || !(Number(days) >= 1)}
              onClick={() =>
                run(
                  () =>
                    api('/admin/snee/events', {
                      method: 'POST',
                      body: { kind, product, effectBps: bps, days: Number(days) },
                    }),
                  'Evento criado',
                )
              }
            >
              Criar evento
            </Button>
            <p className="sm">
              O evento muda o preço de referência do Mercado Nacional enquanto durar e expira sozinho. Não há
              reajuste definitivo, confisco nem punição (doc 01 §17.4).
            </p>
          </Card>
        </>
      )}
    </>
  );
}
