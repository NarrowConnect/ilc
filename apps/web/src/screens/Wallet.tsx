import { ACCELERATOR_KINDS, ACCELERATOR_LABEL, type AcceleratorKind } from '@nd/shared';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Award,
  Coins,
  FileText,
  Gauge,
  Hammer,
  HandCoins,
  Landmark,
  MapPin,
  Receipt,
  Store,
  Trophy,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, type StatementItem, type Wallet as WalletT } from '../api';
import { amount, money, when } from '../format';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Button, Card, Pill, Spinner, Tabs } from '../ui';
import { Stat } from '../ui/Hint';

const REASON_ICON: Record<string, typeof Coins> = {
  citizen_opening: Coins,
  prbc_guaranteed: Landmark,
  prbc_complementary: HandCoins,
  construction: Hammer,
  lot_purchase: MapPin,
  copa_prize: Trophy,
  company_capital: Store,
  company_withdrawal: Store,
};

interface IpiData {
  bps: number;
  properties: {
    plotId: string;
    purpose: 'residencial' | 'empresa';
    baseCents: number;
    exempt: boolean;
    monthlyDueCents: number;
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

export function Wallet() {
  const { me } = useSession();
  const [tab, setTab] = useState<'extrato' | 'aceleradores' | 'certificados' | 'patrimonio'>('extrato');
  const [acc, setAcc] = useState<AccData | null>(null);
  const [ipi, setIpi] = useState<IpiData | null>(null);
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
      <TopBar
        title="Carteira"
        subtitle={`Conta cidadã · ${me?.profile?.citizenNo ?? ''}`}
        right={
          <span className="iconbtn" aria-hidden>
            <FileText size={18} />
          </span>
        }
      />
      <main className="page">
        <Card className="card-gold">
          <div className="lbl">Saldo disponível</div>
          <div className="big num" style={{ marginTop: 6 }}>
            {wallet ? money(wallet.balanceCents) : '—'}
          </div>
          <div className="stats" style={{ marginTop: 12 }}>
            <Stat
              icon={<ArrowDownToLine />}
              label="Entrou neste mês"
              value={money(monthIn)}
              tone="ok"
              text="Renda, prêmios e retiradas das suas empresas."
            />
            <Stat
              icon={<ArrowUpFromLine />}
              label="Saiu neste mês"
              value={money(monthOut)}
              tone="danger"
              text="Obras, lotes, aportes e impostos. O detalhe está no extrato."
            />
          </div>
        </Card>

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
                {items.map((i) => {
                  const Icon = REASON_ICON[i.reason] ?? Coins;
                  return (
                    <div className="it" key={i.id}>
                      <div className={`ico ${i.direction === 'in' ? 'g' : 'r'}`}>
                        <Icon size={20} />
                      </div>
                      <div className="grow">
                        <div className="h" style={{ fontSize: 15 }}>
                          {i.description}
                        </div>
                        <div className="sm">
                          {when(i.createdAt)} · {i.counterparty}
                        </div>
                      </div>
                      <span className={i.direction === 'in' ? 'pos' : 'neg'}>
                        {amount(i.amountCents, i.direction)}
                      </span>
                    </div>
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
                    <div className="ico g">
                      <Gauge size={20} />
                    </div>
                    <div className="grow">
                      <div className="h" style={{ fontSize: 15 }}>
                        {ACCELERATOR_LABEL[k]}
                      </div>
                      <div className="sm">
                        {k === 'universal'
                          ? 'Vale em obras, produção e pesquisa'
                          : k === 'construcao'
                            ? 'Vale em obras no terreno'
                            : 'Para atividades que ainda vão chegar'}
                      </div>
                    </div>
                    <span className="num">{acc.balance[k] ?? 0}</span>
                  </div>
                ))}
              </Card>
              <p className="sm">
                Cada parcela tira 1/15 da duração original de uma atividade (no máximo 5 parcelas, ou 1/3, por
                obra). Não são moeda e não valem em combate. Ganhe parcelas universais no Quiz Constitucional
                da Escola.
              </p>
              <Card title="Movimentos" className="list">
                {acc.history.length === 0 ? (
                  <div className="empty">Nenhum acelerador ainda.</div>
                ) : (
                  acc.history.map((h) => (
                    <div className="it" key={h.id}>
                      <div className="grow">
                        <div className="h" style={{ fontSize: 15 }}>
                          {h.description}
                        </div>
                        <div className="sm">
                          {when(h.createdAt)} · {ACCELERATOR_LABEL[h.kind]}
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
                  <div className="ico g">
                    <Award size={20} />
                  </div>
                  <div className="grow">
                    <div className="h" style={{ fontSize: 15 }}>
                      {a.title}
                    </div>
                    <div className="sm">{a.certificate}</div>
                  </div>
                  <span className="pos">+{a.pmc} PMC</span>
                </div>
              ))
            ) : (
              <div className="empty">
                <Award size={28} color="var(--gold)" />
                <p>Nenhum certificado ainda. Eles vêm de méritos aprovados na Homologação.</p>
              </div>
            )}
          </Card>
        )}

        {tab === 'patrimonio' && (
          <Card className="list">
            {wallet?.plots.length ? (
              wallet.plots.map((p) => (
                <div className="it" key={p.cnp}>
                  <div className="ico b">
                    <MapPin size={20} />
                  </div>
                  <div className="grow">
                    <div className="h" style={{ fontSize: 15 }}>
                      Terreno {p.cnp}
                    </div>
                    <div className="sm">
                      {p.x === null
                        ? 'Cadastro Nacional de Propriedade · escolha o lote no Mundo'
                        : `Cadastro Nacional de Propriedade · Lote ${p.x},${p.y} no Mundo`}
                    </div>
                  </div>
                  <Pill tone="info">{p.status}</Pill>
                </div>
              ))
            ) : (
              <div className="empty">Nenhum bem registrado.</div>
            )}
          </Card>
        )}

        {tab === 'patrimonio' && ipi && ipi.properties.length > 0 && (
          <Card title={`IPI · ${ipi.bps / 100}% ao mês`} className="list">
            {ipi.properties.map((p) => (
              <div className="it" key={p.plotId}>
                <div className="grow">
                  <div className="h" style={{ fontSize: 15 }}>
                    {p.purpose === 'empresa' ? 'Lote de empresa' : 'Residência'}
                  </div>
                  <div className="sm">Valor de referência {money(p.baseCents)}</div>
                </div>
                {p.exempt ? (
                  <Pill tone="ok">Isenta (1ª residência)</Pill>
                ) : (
                  <span className="neg">{money(p.monthlyDueCents)}/mês</span>
                )}
              </div>
            ))}
            {ipi.statements.map((r) => (
              <div className="it" key={`${r.plotId}:${r.month}`}>
                <div className="grow">
                  <div className="h" style={{ fontSize: 15 }}>
                    Comprovante {r.month}
                  </div>
                  <div className="sm">
                    {r.purpose === 'empresa' ? 'Lote de empresa' : 'Residência'} · base {money(r.baseCents)}
                    {r.pendingCents > 0 ? ` · pendente ${money(r.pendingCents)} (sem confisco)` : ''}
                  </div>
                </div>
                <span className="neg">{money(r.paidCents)}</span>
              </div>
            ))}
          </Card>
        )}

        <div className="stats">
          <Stat
            icon={<Receipt />}
            label="Conformidade fiscal (ICF)"
            value={me?.indicators.icf.score ?? '—'}
            text="Mede se os impostos das suas empresas estão em dia. Aparece quando há atividade fiscal."
          />
        </div>
      </main>
    </>
  );
}
