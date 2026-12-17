import { Award, Coins, FileText, HandCoins, Landmark, MapPin, Receipt } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, type StatementItem, type Wallet as WalletT } from '../api';
import { amount, money, when } from '../format';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Button, Card, Pill, Spinner, Tabs } from '../ui';

const REASON_ICON: Record<string, typeof Coins> = {
  citizen_opening: Coins,
  prbc_guaranteed: Landmark,
  prbc_complementary: HandCoins,
};

export function Wallet() {
  const { me } = useSession();
  const [tab, setTab] = useState<'extrato' | 'certificados' | 'patrimonio'>('extrato');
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
    api<WalletT>('/wallet')
      .then(setWallet)
      .catch(() => {});
    void load();
  }, [load]);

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
          <div className="grid3" style={{ marginTop: 12 }}>
            <div>
              <div className="lbl" style={{ fontSize: 10 }}>
                Receitas · mês
              </div>
              <div className="pos">{money(monthIn)}</div>
            </div>
            <div>
              <div className="lbl" style={{ fontSize: 10 }}>
                Despesas · mês
              </div>
              <div className="neg">{money(monthOut)}</div>
            </div>
            <div>
              <div className="lbl" style={{ fontSize: 10 }}>
                Impostos · mês
              </div>
              <div className="neg">{money(0)}</div>
            </div>
          </div>
        </Card>

        <Tabs
          tabs={[
            { id: 'extrato', label: 'Extrato' },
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

        {tab === 'certificados' && (
          <Card>
            <div className="empty">
              <Award size={28} color="var(--gold)" />
              <p>
                Seus certificados e condecorações aparecem aqui quando forem homologados pelo Sistema de
                Mérito.
              </p>
            </div>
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

        <Card>
          <div className="between">
            <div className="row">
              <Receipt size={18} color="var(--ok)" />
              <span className="h" style={{ fontSize: 15 }}>
                Conformidade fiscal (ICF)
              </span>
            </div>
            <Pill tone="muted">Provisório</Pill>
          </div>
          <div className="sm" style={{ marginTop: 4 }}>
            O ICF passa a ser calculado quando houver atividade fiscal. Impostos pessoais são descontados
            automaticamente.
          </div>
        </Card>
      </main>
    </>
  );
}
