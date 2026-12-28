import { ACCELERATOR_KINDS, ACCELERATOR_LABEL, type AcceleratorKind } from '@nd/shared';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Award,
  Coins,
  Gauge,
  Hammer,
  HandCoins,
  Landmark,
  MapPin,
  Store,
  Trophy,
} from 'lucide-react';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { api, type StatementItem, type Wallet as WalletT } from '../api';
import { amount, dayText, money, when } from '../format';
import { TopBar } from '../shell';
import { Button, Card, Pill, Spinner, Tabs } from '../ui';
import { useExplain } from '../ui/Hint';

const REASON_ICON: Record<string, typeof Coins> = {
  citizen_opening: Coins,
  prbc_guaranteed: Landmark,
  prbc_complementary: HandCoins,
  career_salary: HandCoins,
  construction: Hammer,
  lot_purchase: MapPin,
  copa_prize: Trophy,
  company_capital: Store,
  company_withdrawal: Store,
};

interface IrData {
  period: { start: string; end: string };
  incomeCents: number;
  dueCents: number;
  statements: { start: string; end: string; incomeCents: number; dueCents: number; paidCents: number }[];
}

interface IpiData {
  bps: number;
  properties: {
    plotId: string;
    purpose: 'residencial' | 'empresa';
    baseCents: number;
    exempt: boolean;
    dueCents: number;
  }[];
  statements: {
    month: string;
    plotId: string;
    purpose: 'residencial' | 'empresa';
    baseCents: number;
    dueCents: number;
    paidCents: number;
    pendingCents: number;
  }[];
}

interface AccData {
  balance: Record<AcceleratorKind, number>;
  history: { id: number; kind: AcceleratorKind; units: number; description: string; createdAt: string }[];
}

const PLOT_STATUS: Record<string, string> = {
  reservado: 'Reservado',
  livre: 'Livre',
  construido: 'Construído',
};

const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const diff = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
};

export function Wallet() {
  const explain = useExplain();
  const [tab, setTab] = useState<'extrato' | 'aceleradores' | 'certificados' | 'patrimonio'>('extrato');
  const [acc, setAcc] = useState<AccData | null>(null);
  const [ipi, setIpi] = useState<IpiData | null>(null);
  const [ir, setIr] = useState<IrData | null>(null);
  const [merit, setMerit] = useState<{
    awards: { id: number; certificate: string; title: string; pmc: number }[];
  } | null>(null);
  const [wallet, setWallet] = useState<WalletT | null>(null);
  const [items, setItems] = useState<StatementItem[] | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (c?: number) => {
    setLoading(true);
    try {
      const r = await api<{ items: StatementItem[]; nextCursor: number | null }>(
        `/wallet/statement${c ? `?cursor=${c}` : ''}`,
      );
      setItems((prev) => (c && prev ? [...prev, ...r.items] : r.items));
      setCursor(r.nextCursor);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    api<IrData>('/wallet/income-tax')
      .then(setIr)
      .catch(() => undefined);
    api<IpiData>('/wallet/property-tax')
      .then(setIpi)
      .catch(() => undefined);
    api<WalletT>('/wallet')
      .then(setWallet)
      .catch(() => {});
    void load();
  }, [load]);

  useEffect(() => {
    if (tab !== 'aceleradores' || acc) return;
    api<AccData>('/accelerators')
      .then(setAcc)
      .catch(() => setAcc({ balance: {} as AccData['balance'], history: [] }));
  }, [tab, acc]);

  useEffect(() => {
    if (tab !== 'certificados' || merit) return;
    api<{ awards: { id: number; certificate: string; title: string; pmc: number }[] }>('/merit')
      .then(setMerit)
      .catch(() => setMerit({ awards: [] }));
  }, [tab, merit]);

  const monthIn = wallet?.monthInCents ?? 0;
  const monthOut = wallet?.monthOutCents ?? 0;

  return (
    <>
      <TopBar title="Carteira" back />
      <main className="page">
        <div>
          <div className="big">{wallet ? money(wallet.balanceCents) : '…'}</div>
          <div className="figures flow" style={{ marginTop: 14 }}>
            <button
              onClick={() =>
                explain({
                  icon: <ArrowDownLeft />,
                  title: 'Entrou neste mês',
                  text: 'Renda, prêmios e retiradas das suas empresas.',
                })
              }
            >
              <ArrowDownLeft size={20} color="var(--ok)" />
              <b>{money(monthIn)}</b>
              <span>entrou no mês</span>
            </button>
            <button
              onClick={() =>
                explain({
                  icon: <ArrowUpRight />,
                  title: 'Saiu neste mês',
                  text: 'Obras, lotes, aportes e impostos. O detalhe está no extrato.',
                })
              }
            >
              <ArrowUpRight size={20} color="var(--danger)" />
              <b>{money(monthOut)}</b>
              <span>saiu no mês</span>
            </button>
          </div>
        </div>

        <Tabs
          tabs={[
            { id: 'extrato', label: 'Extrato' },
            { id: 'aceleradores', label: 'Aceleradores' },
            { id: 'certificados', label: 'Certificados' },
            { id: 'patrimonio', label: 'Patrimônio' },
          ]}
          value={tab}
          onChange={setTab}
        />

        {tab === 'extrato' && (
          <Card className="list">
            {items === null ? (
              <Spinner />
            ) : items.length === 0 ? (
              <div className="empty">Nenhum lançamento ainda.</div>
            ) : (
              <>
                {items.map((i, n) => {
                  const Icon = REASON_ICON[i.reason] ?? Coins;
                  const d = dayLabel(i.createdAt);
                  return (
                    <Fragment key={i.id}>
                      {n === 0 || dayLabel(items[n - 1]!.createdAt) !== d ? (
                        <h2 className="day">{d}</h2>
                      ) : null}
                      <div className="it">
                        <Icon size={22} color="var(--muted)" />
                        <div className="grow">
                          <div className="h">{i.description}</div>
                          <div className="sm">
                            {new Date(i.createdAt).toLocaleTimeString('pt-BR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                            , {i.counterparty}
                          </div>
                        </div>
                        <span className={i.direction === 'in' ? 'pos' : 'neg'}>
                          {amount(i.amountCents, i.direction)}
                        </span>
                      </div>
                    </Fragment>
                  );
                })}
                {cursor ? (
                  <div style={{ padding: '8px 0' }}>
                    <Button variant="ghost" block disabled={loading} onClick={() => load(cursor)}>
                      Carregar mais
                    </Button>
                  </div>
                ) : null}
              </>
            )}
          </Card>
        )}

        {tab === 'aceleradores' &&
          (acc === null ? (
            <Spinner />
          ) : (
            <>
              <Card className="list">
                {ACCELERATOR_KINDS.map((k) => (
                  <div className="it" key={k}>
                    <Gauge size={22} color="var(--muted)" />
                    <div className="grow">
                      <div className="h">{ACCELERATOR_LABEL[k]}</div>
                      <div className="sm">
                        {k === 'universal'
                          ? 'Vale em obras, produção e pesquisa'
                          : k === 'construcao'
                            ? 'Vale em obras no terreno'
                            : k === 'producao'
                              ? 'Vale nos ciclos das empresas'
                              : k === 'pesquisa'
                                ? 'Vale nas pesquisas nacionais'
                                : 'Ainda sem uso no jogo'}
                      </div>
                    </div>
                    <span className="num">{acc.balance[k] ?? 0}</span>
                  </div>
                ))}
              </Card>
              <p className="sm" style={{ margin: 0 }}>
                Cada um tira 1/15 da duração de uma atividade, até 5 por obra. Ganhe no Quiz Constitucional.
              </p>
              <Card title="Movimentos" className="list">
                {acc.history.length === 0 ? (
                  <div className="empty">Nenhum acelerador ainda.</div>
                ) : (
                  acc.history.map((h) => (
                    <div className="it" key={h.id}>
                      <div className="grow">
                        <div className="h">{h.description}</div>
                        <div className="sm">
                          {when(h.createdAt)}, {ACCELERATOR_LABEL[h.kind]}
                        </div>
                      </div>
                      <span className={h.units > 0 ? 'pos' : 'neg'}>
                        {h.units > 0 ? `+${h.units}` : `−${-h.units}`}
                      </span>
                    </div>
                  ))
                )}
              </Card>
            </>
          ))}

        {tab === 'certificados' && (
          <Card className="list">
            {merit === null ? (
              <Spinner />
            ) : merit.awards.length ? (
              merit.awards.map((a) => (
                <div className="it" key={a.id}>
                  <Award size={22} color="var(--muted)" />
                  <div className="grow">
                    <div className="h">{a.title}</div>
                    <div className="sm">{a.certificate}</div>
                  </div>
                  <span className="pos">+{a.pmc} PMC</span>
                </div>
              ))
            ) : (
              <div className="empty">
                Nenhum certificado ainda. Eles vêm de méritos aprovados na Homologação.
              </div>
            )}
          </Card>
        )}

        {tab === 'patrimonio' && (
          <Card className="list">
            {wallet?.plots.length ? (
              wallet.plots.map((p) => (
                <div className="it" key={p.cnp}>
                  <MapPin size={22} color="var(--muted)" />
                  <div className="grow">
                    <div className="h">Terreno {p.cnp}</div>
                    <div className="sm">
                      {p.x === null ? 'Escolha o lote no Mundo' : `Lote ${p.x},${p.y} no Mundo`}
                    </div>
                  </div>
                  <Pill tone="info">{PLOT_STATUS[p.status] ?? p.status}</Pill>
                </div>
              ))
            ) : (
              <div className="empty">Nenhum bem registrado.</div>
            )}
          </Card>
        )}

        {tab === 'patrimonio' && ir && (
          <Card title="Imposto sobre a Renda" className="list">
            <div className="it">
              <div className="grow">
                <div className="h">Renda profissional: {money(ir.incomeCents)}</div>
                <div className="sm">
                  Salário, missões, contratos e pesquisa. Período até {dayText(ir.period.end)}. Mini jogos,
                  quizzes e renda garantida não contam.
                </div>
              </div>
              {ir.dueCents > 0 ? (
                <span className="neg">{money(ir.dueCents)}</span>
              ) : (
                <Pill tone="ok">Isento</Pill>
              )}
            </div>
            {ir.statements.map((r) => (
              <div className="it" key={r.start}>
                <div className="grow">
                  <div className="h">Período de {dayText(r.start)}</div>
                  <div className="sm">Renda {money(r.incomeCents)}</div>
                </div>
                <span className="neg">{money(r.paidCents)}</span>
              </div>
            ))}
          </Card>
        )}

        {tab === 'patrimonio' && ipi && ipi.properties.length > 0 && (
          <Card
            title={`IPI, ${(ipi.bps / 100).toLocaleString('pt-BR')}% por período de 30 dias`}
            className="list"
          >
            {ipi.properties.map((p) => (
              <div className="it" key={p.plotId}>
                <div className="grow">
                  <div className="h">{p.purpose === 'empresa' ? 'Lote de empresa' : 'Residência'}</div>
                  <div className="sm">Valor de referência {money(p.baseCents)}</div>
                </div>
                {p.exempt ? (
                  <Pill tone="ok">Isenta (1ª residência)</Pill>
                ) : (
                  <span className="neg">{money(p.dueCents)}</span>
                )}
              </div>
            ))}
            {ipi.statements.map((r) => (
              <div className="it" key={`${r.plotId}:${r.month}`}>
                <div className="grow">
                  <div className="h">Período de {dayText(r.month)}</div>
                  <div className="sm">
                    {r.purpose === 'empresa' ? 'Lote de empresa' : 'Residência'}, base {money(r.baseCents)}
                    {r.pendingCents > 0 ? `, pendente ${money(r.pendingCents)} (sem confisco)` : ''}
                  </div>
                </div>
                <span className="neg">{money(r.paidCents)}</span>
              </div>
            ))}
          </Card>
        )}
      </main>
    </>
  );
}
