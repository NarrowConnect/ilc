import { useEffect, useState } from 'react';
import { api, type EconomyReport } from '../api';
import { money } from '../format';
import { TopBar } from '../shell';
import { Card, Pill, Spinner } from '../ui';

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
  company_upgrade: 'Níveis de empresas',
  market_sale: 'Compras do Mercado Nacional',
  market_purchase: 'Insumos vendidos pelo Mercado',
};
const SOURCE: Record<string, string> = {
  minigame: 'Mini jogos',
  quiz: 'Quiz Constitucional',
  quiz_diario: 'Quiz Diário',
  mission: 'Missões',
  contract: 'Contratos',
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
