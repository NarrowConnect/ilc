import {
  BAND_LABEL,
  ECON_EVENT_KINDS,
  PRODUCT_IDS,
  PRODUCTS,
  type EconEventKind,
  type InflationBand,
  type ProductId,
} from '@nd/shared';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type EconomyReport } from '../api';
import { money } from '../format';
import { TopBar } from '../shell';
import { Button, Card, Field, Pill, Spinner, useToast } from '../ui';

const REASON: Record<string, string> = {
  citizen_opening: 'Aberturas de conta',
  prbc_guaranteed: 'Renda garantida',
  prbc_complementary: 'Renda complementar',
  reward: 'Recompensas',
  salary: 'Salários (renda da população)',
  adjustment: 'Ajustes',
  transfer: 'Transferências',
  tax: 'Tributos (IC e ILE)',
  issuance: 'Emissão do BCD',
  construction: 'Obras no terreno',
  lot_purchase: 'Venda de lotes',
  copa_prize: 'Prêmios da Copa de Inteligência',
  company_upgrade: 'Níveis de empresas',
  market_sale: 'Compras do Mercado Nacional',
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
};
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
const dayLabel = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    weekday: 'short',
  });

/** Painel de economia (admin): quanto o Tesouro emitiu por dia e por fonte, e quanto o teto diário segurou. */
export function Economy() {
  const [data, setData] = useState<EconomyReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<EconomyReport>('/admin/economy?days=14')
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, []);

  return (
    <>
      <TopBar title="Economia" subtitle="Painel do Tesouro" back />
      <main className="page">
        {error ? <Card>{error}</Card> : null}
        {!data && !error ? <Spinner /> : null}
        {data ? (
          <>
            <div className="grid2">
              <Card>
                <div className="lbl">Saldo do Tesouro</div>
                <div className="h num" style={{ marginTop: 6, fontSize: 20 }}>
                  {money(data.treasuryBalanceCents)}
                </div>
              </Card>
              <Card>
                <div className="lbl">Emitido pelo BCD</div>
                <div className="h num" style={{ marginTop: 6, fontSize: 20 }}>
                  {money(data.issuedCents)}
                </div>
              </Card>
            </div>
            <Stability />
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
              <Card>
                <div className="empty">Sem movimento no período.</div>
              </Card>
            ) : (
              data.days.map((d) => {
                const rewards = Object.entries(d.rewardsBySource);
                const held = rewards.reduce((a, [, r]) => a + r.requested - r.granted, 0);
                return (
                  <Card key={d.day} className="list">
                    <div className="it">
                      <div className="grow h" style={{ fontSize: 15 }}>
                        {dayLabel(d.day)}
                      </div>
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
                          {SOURCE[s] ?? s} · {r.count} {r.count === 1 ? 'partida' : 'partidas'}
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
                      Circulação {money(r.circulationCents)} · PIB {money(r.gdpCents)} · {r.companiesActive}{' '}
                      empresas
                    </div>
                  </div>
                  <span className="num">
                    {r.inflationBps === null
                      ? '—'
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
                  <div className="h" style={{ fontSize: 15 }}>
                    {e.kindLabel} · {PRODUCTS[e.product].name}
                  </div>
                  <div className="sm">
                    {e.effectBps > 0 ? '+' : ''}
                    {e.effectBps / 100}% no preço · até {new Date(e.endsAt).toLocaleDateString('pt-BR')}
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
