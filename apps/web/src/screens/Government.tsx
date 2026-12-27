import { BAND_LABEL, MINISTRIES, type InflationBand } from '@nd/shared';
import { Activity, ArrowDownToLine, ArrowUpFromLine, Check, Coins, Landmark, Receipt, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { money, when } from '../format';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { useAmbient } from '../sound';
import { Constitution } from './Constitution';
import { Events } from './Events';
import { Participation } from './Participation';
import { Research } from './Research';
import { Card, Field, Pill, Spinner, Tabs, useToast } from '../ui';
import { Thumb } from '../ui/Art';
import { HymnButton } from '../ui/HymnButton';
import { Act, ConfirmButton, useExplain } from '../ui/Hint';

interface Portal {
  treasuryCents: number;
  reserveCents: number;
  npcFundCents: number;
  allocatedCents: number;
  spentCents: number;
  ministries: {
    id: string;
    name: string;
    allocatedCents: number;
    spentCents: number;
    balanceCents: number;
    pending: number;
  }[];
  expenses: {
    id: string;
    ministryName: string;
    category: string;
    description: string;
    amountCents: number;
    supplier: string;
    cne: string;
    paidAt: string;
  }[];
}
interface Pending {
  id: string;
  ministryName: string;
  amountCents: number;
  category: string;
  description: string;
  supplier: string;
  cne: string;
  requestedBy: string;
  createdAt: string;
}

const toCents = (t: string) => Math.round(Number(t.replace(/\./g, '').replace(',', '.')) * 100);

type Tab = 'portal' | 'eventos' | 'despesas' | 'ciencia' | 'votacao' | 'constituicao' | 'admin';
const tabFromHash = (): Tab | null =>
  (['votacao', 'eventos', 'ciencia', 'constituicao'] as const).find((t) => location.hash === `#${t}`) ?? null;

/** Governo: Portal da Transparência (todos) e orçamento (administradores). Doc 16, F5-10. */
export function Government() {
  const { me } = useSession();
  const isAdmin = !!me?.user.roles.includes('admin');
  useAmbient('hinoBaixo');
  const [tab, setTab] = useState<Tab>(() => tabFromHash() ?? 'portal');
  // Um aviso ou atalho pode pedir outra aba com esta tela já aberta.
  useEffect(() => {
    // Só os do navigate(): fechar uma janela também gera popstate, e não pode trocar a aba.
    const on = (e: PopStateEvent) => !e.isTrusted && setTab((t) => tabFromHash() ?? t);
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  const [portal, setPortal] = useState<Portal | null>(null);
  const [eco, setEco] = useState<{ band: InflationBand | null; inflationBps: number | null } | null>(null);
  const load = useCallback(() => {
    api<Portal>('/budget').then(setPortal);
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    api<{ band: InflationBand | null; inflationBps: number | null }>('/economy/status')
      .then(setEco)
      .catch(() => undefined);
  }, []);

  return (
    <>
      <TopBar title="Governo" right={<HymnButton />} />
      <main className="page">
        {!portal ? (
          <Spinner />
        ) : (
          <>
            <Tabs
              tabs={[
                { id: 'portal', label: 'Orçamento' },
                { id: 'constituicao', label: 'Constituição' },
                { id: 'eventos', label: 'Eventos' },
                { id: 'ciencia', label: 'Ciência' },
                { id: 'votacao', label: 'Votação' },
                { id: 'despesas', label: 'Despesas' },
                ...(isAdmin ? [{ id: 'admin' as const, label: 'Administrar' }] : []),
              ]}
              value={tab}
              onChange={setTab}
            />
            {tab === 'portal' && <Budget portal={portal} eco={eco} />}
            {tab === 'despesas' && (
              <Card className="list">
                {portal.expenses.length === 0 ? (
                  <div className="empty">Nenhuma despesa paga ainda.</div>
                ) : (
                  portal.expenses.map((e) => (
                    <div className="it" key={e.id}>
                      <Receipt size={22} color="var(--muted)" />
                      <div className="grow">
                        <div className="h">{e.description}</div>
                        <div className="sm">
                          {e.ministryName}, {e.supplier}. {when(e.paidAt)}
                        </div>
                      </div>
                      <span className="neg">{money(e.amountCents)}</span>
                    </div>
                  ))
                )}
              </Card>
            )}
            {tab === 'constituicao' && <Constitution />}
            {tab === 'eventos' && <Events isAdmin={isAdmin} />}
            {tab === 'ciencia' && <Research isAdmin={isAdmin} />}
            {tab === 'votacao' && <Participation isAdmin={isAdmin} />}
            {tab === 'admin' && isAdmin && <Admin onChange={load} />}
          </>
        )}
      </main>
    </>
  );
}

/** Tesouro e repartição entre os ministérios como uma barra só. */
function Budget({
  portal,
  eco,
}: {
  portal: Portal;
  eco: { band: InflationBand | null; inflationBps: number | null } | null;
}) {
  const explain = useExplain();
  // Se nada foi repartido ainda, a lista aparece sem a barra.
  const rows = [...portal.ministries].sort((a, b) => b.allocatedCents - a.allocatedCents);
  const total = portal.allocatedCents;
  const tone = (i: number) =>
    i === 0 ? 'var(--gold)' : `hsl(217 ${46 - i * 2}% ${Math.max(24, 74 - i * 6)}%)`;
  return (
    <>
      <div className="between" style={{ alignItems: 'flex-start' }}>
        <div>
          <div className="sm">Tesouro Nacional</div>
          <div className="big" style={{ fontSize: 'clamp(28px, 10vw, 40px)' }}>
            {money(portal.treasuryCents)}
          </div>
        </div>
        <Thumb id="tesouro" size={64} />
      </div>
      {eco?.band ? (
        <div className="row h" style={{ gap: 10 }}>
          <Activity
            size={20}
            color={
              eco.band === 'estavel'
                ? 'var(--ok)'
                : eco.band === 'deflacao'
                  ? 'var(--info)'
                  : eco.band === 'atencao'
                    ? 'var(--warn)'
                    : 'var(--danger)'
            }
          />
          Economia: {BAND_LABEL[eco.band].toLowerCase()}
          {eco.inflationBps !== null
            ? `, inflação de ${(eco.inflationBps / 100).toFixed(2).replace('.', ',')}%`
            : ''}
        </div>
      ) : null}
      {total > 0 ? (
        <div className="stack">
          <h2 style={{ fontSize: 18 }}>Para onde vai cada {money(10000).replace(',00', '')}</h2>
          <div
            className="split"
            role="img"
            aria-label={rows
              .map((m) => `${m.name}: ${Math.round((m.allocatedCents / total) * 100)}%`)
              .join(', ')}
          >
            {rows
              .filter((m) => m.allocatedCents > 0)
              .map((m, i) => (
                <i key={m.id} style={{ flexGrow: m.allocatedCents, background: tone(i) }} />
              ))}
          </div>
        </div>
      ) : null}
      <div className="list">
        {rows.map((m, i) => (
          <button
            className="it slim"
            key={m.id}
            onClick={() =>
              explain({
                icon: <Landmark />,
                title: m.name,
                rows: [
                  { icon: <ArrowDownToLine />, label: 'Recebeu', value: money(m.allocatedCents) },
                  { icon: <ArrowUpFromLine />, label: 'Gastou', value: money(m.spentCents) },
                  { icon: <Coins />, label: 'Ainda tem', value: money(m.balanceCents) },
                ],
                text: m.pending ? `${m.pending} despesa(s) esperando aprovação.` : undefined,
              })
            }
          >
            <i className="swatch" style={{ background: m.allocatedCents > 0 ? tone(i) : 'var(--line)' }} />
            <span className="grow h">{m.name}</span>
            <span className="neg">{money(m.allocatedCents)}</span>
          </button>
        ))}
      </div>
      <p className="sm" style={{ margin: 0 }}>
        A Reserva do Banco Central guarda {money(portal.reserveCents)} e o fundo do Mercado Nacional tem{' '}
        {money(portal.npcFundCents)} para comprar dos produtores.
      </p>
      <p className="sm" style={{ margin: 0 }}>
        Os ministérios já receberam {money(portal.allocatedCents)} e gastaram {money(portal.spentCents)}.
      </p>
    </>
  );
}

function Admin({ onChange }: { onChange: () => void }) {
  const toast = useToast();
  const { me } = useSession();
  const [pending, setPending] = useState<Pending[] | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [min, setMin] = useState<string>(MINISTRIES[0].id);
  const [cne, setCne] = useState('');
  const [value, setValue] = useState('');
  const [category, setCategory] = useState('');
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(() => {
    api<{ items: Pending[] }>('/admin/budget/pending').then((r) => setPending(r.items));
  }, []);
  useEffect(refresh, [refresh]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast(ok, 'ok');
      refresh();
      onChange();
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
      return false;
    } finally {
      setBusy(false);
    }
  };
  const total = toCents(amount);

  return (
    <>
      <Card title="Distribuir o orçamento">
        <p className="sm">
          Reparte parte do saldo do Tesouro pelas dotações de cada ministério (Configuração). Não há emissão
          para cobrir déficit.
        </p>
        <Field label="Valor (Đ)">
          <input
            className="input"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field label="Observação">
          <input className="input" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <ConfirmButton
          disabled={busy}
          info={{
            icon: <Landmark />,
            title: 'Distribuir o orçamento',
            text: 'O valor sai do Tesouro e é repartido entre todos os ministérios. Fica registrado no Portal da Transparência.',
            rows: [{ icon: <Coins />, label: 'Valor', value: total > 0 ? money(total) : '–' }],
            blocked: total > 0 ? null : 'Informe o valor.',
            action: {
              label: 'Distribuir',
              run: async () => {
                const ok = await run(
                  () =>
                    api('/admin/budget/distribute', {
                      method: 'POST',
                      headers: { 'Idempotency-Key': crypto.randomUUID() },
                      body: { amountCents: total, note: note || undefined },
                    }),
                  'Orçamento distribuído',
                );
                if (ok) setAmount('');
                return ok;
              },
            },
          }}
        >
          Distribuir
        </ConfirmButton>
      </Card>

      <Card title="Nova despesa (contrato com empresa)">
        <Field label="Ministério">
          <select className="input" value={min} onChange={(e) => setMin(e.target.value)}>
            {MINISTRIES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Empresa contratada (CNE)">
          <input
            className="input"
            placeholder="CNE-000001"
            value={cne}
            onChange={(e) => setCne(e.target.value)}
          />
        </Field>
        <Field label="Valor (Đ)">
          <input
            className="input"
            inputMode="decimal"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </Field>
        <Field label="Categoria">
          <input
            className="input"
            maxLength={60}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </Field>
        <Field label="Descrição">
          <input className="input" maxLength={300} value={desc} onChange={(e) => setDesc(e.target.value)} />
        </Field>
        <ConfirmButton
          disabled={busy}
          info={{
            icon: <Receipt />,
            title: 'Registrar despesa',
            text: 'O valor sai do saldo do ministério e vai para o caixa da empresa. Se for grande, espera outro administrador aprovar.',
            rows: [
              { icon: <Landmark />, label: 'Ministério', value: MINISTRIES.find((m) => m.id === min)!.name },
              { icon: <Receipt />, label: 'Empresa', value: cne || '–' },
              { icon: <Coins />, label: 'Valor', value: toCents(value) > 0 ? money(toCents(value)) : '–' },
            ],
            blocked:
              !(toCents(value) > 0) || cne.length < 5 || category.length < 2 || desc.length < 3
                ? 'Preencha empresa, valor, categoria e descrição.'
                : null,
            action: {
              label: 'Registrar',
              run: () =>
                run(
                  () =>
                    api('/admin/budget/expenses', {
                      method: 'POST',
                      body: {
                        ministry: min,
                        supplierCne: cne,
                        amountCents: toCents(value),
                        category,
                        description: desc,
                      },
                    }),
                  'Despesa registrada',
                ),
            },
          }}
        >
          Registrar despesa
        </ConfirmButton>
        <p className="sm">Despesas grandes ficam pendentes até outro administrador aprovar.</p>
      </Card>

      <Card title="Aguardando aprovação" className="list">
        {pending === null ? (
          <Spinner />
        ) : pending.length === 0 ? (
          <div className="empty">Nada pendente.</div>
        ) : (
          pending.map((p) => (
            <div className="it" key={p.id}>
              <div className="grow">
                <div className="h">{p.description}</div>
                <div className="sm">
                  {p.ministryName}, {p.supplier} ({p.cne}), {money(p.amountCents)}
                </div>
                {p.requestedBy === me?.user.id ? (
                  <Pill tone="muted">Pedida por você: outro administrador decide</Pill>
                ) : null}
              </div>
              {p.requestedBy !== me?.user.id && (
                <div className="row" style={{ gap: 6 }}>
                  <Act
                    className="act quiet"
                    disabled={busy}
                    info={{
                      icon: <X />,
                      title: 'Rejeitar despesa',
                      text: `${p.description}. Nada é pago à empresa.`,
                      rows: [
                        { icon: <Receipt />, label: 'Empresa', value: p.supplier },
                        { icon: <Coins />, label: 'Valor', value: money(p.amountCents) },
                      ],
                      action: {
                        label: 'Rejeitar',
                        danger: true,
                        run: () =>
                          run(
                            () =>
                              api(`/admin/budget/expenses/${p.id}/decision`, {
                                method: 'POST',
                                body: { approve: false },
                              }),
                            'Despesa rejeitada',
                          ),
                      },
                    }}
                  />
                  <Act
                    className="act"
                    disabled={busy}
                    info={{
                      icon: <Check />,
                      title: 'Aprovar despesa',
                      text: `${p.description}. O valor é pago agora à empresa.`,
                      rows: [
                        { icon: <Receipt />, label: 'Empresa', value: p.supplier },
                        { icon: <Coins />, label: 'Valor', value: money(p.amountCents) },
                      ],
                      action: {
                        label: 'Aprovar',
                        run: () =>
                          run(
                            () =>
                              api(`/admin/budget/expenses/${p.id}/decision`, {
                                method: 'POST',
                                body: { approve: true },
                              }),
                            'Despesa aprovada e paga',
                          ),
                      },
                    }}
                  />
                </div>
              )}
            </div>
          ))
        )}
      </Card>
    </>
  );
}
