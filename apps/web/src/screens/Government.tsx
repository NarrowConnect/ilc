import { BAND_LABEL, MINISTRIES, type InflationBand } from '@nd/shared';
import { ArrowDownToLine, ArrowUpFromLine, Check, Coins, Landmark, Receipt, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { money, when } from '../format';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Participation } from './Participation';
import { Research } from './Research';
import { Card, Field, Pill, Spinner, Tabs, useToast } from '../ui';
import { Act, ConfirmButton, Stat } from '../ui/Hint';

interface Portal {
  treasuryCents: number;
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

/** Governo: Portal da Transparência (todos) e orçamento (administradores). Doc 16, F5-10. */
export function Government() {
  const { me } = useSession();
  const isAdmin = !!me?.user.roles.includes('admin');
  const [tab, setTab] = useState<'portal' | 'despesas' | 'ciencia' | 'votacao' | 'admin'>(
    location.hash === '#votacao' ? 'votacao' : 'portal',
  );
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
      <TopBar title="Governo" subtitle="Orçamento e transparência" />
      <main className="page">
        {!portal ? (
          <Spinner />
        ) : (
          <>
            <Card>
              <div className="between">
                <div>
                  <div className="lbl">Tesouro Nacional</div>
                  <div className="num" style={{ fontSize: 26 }}>
                    {money(portal.treasuryCents)}
                  </div>
                </div>
                <Landmark size={28} color="var(--gold)" />
              </div>
              {eco?.band ? (
                <div style={{ marginTop: 8 }}>
                  <Pill
                    tone={
                      eco.band === 'estavel'
                        ? 'ok'
                        : eco.band === 'deflacao'
                          ? 'info'
                          : eco.band === 'atencao'
                            ? 'warn'
                            : 'danger'
                    }
                  >
                    Economia: {BAND_LABEL[eco.band]}
                    {eco.inflationBps !== null
                      ? ` (${(eco.inflationBps / 100).toFixed(2).replace('.', ',')}%)`
                      : ''}
                  </Pill>
                </div>
              ) : null}
              <div className="stats" style={{ marginTop: 12 }}>
                <Stat
                  icon={<ArrowDownToLine />}
                  label="Distribuído aos ministérios"
                  value={money(portal.allocatedCents)}
                  text="Parte do Tesouro repartida entre os ministérios, conforme a dotação de cada um."
                />
                <Stat
                  icon={<ArrowUpFromLine />}
                  label="Gasto pelos ministérios"
                  value={money(portal.spentCents)}
                  text="Contratos já pagos a empresas dos cidadãos. A lista completa está em Despesas."
                />
              </div>
            </Card>
            <Tabs
              tabs={[
                { id: 'portal', label: 'Ministérios' },
                { id: 'despesas', label: 'Despesas' },
                { id: 'ciencia', label: 'Ciência' },
                { id: 'votacao', label: 'Votação' },
                ...(isAdmin ? [{ id: 'admin' as const, label: 'Administração' }] : []),
              ]}
              value={tab}
              onChange={setTab}
            />
            {tab === 'portal' && (
              <Card className="list">
                {portal.ministries.map((m) => (
                  <div className="it" key={m.id}>
                    <div className="grow">
                      <div className="h" style={{ fontSize: 15 }}>
                        {m.name}
                      </div>
                      <div className="sm">
                        Recebeu {money(m.allocatedCents)} · gastou {money(m.spentCents)}
                        {m.pending ? ` · ${m.pending} aguardando aprovação` : ''}
                      </div>
                    </div>
                    <span className="num">{money(m.balanceCents)}</span>
                  </div>
                ))}
              </Card>
            )}
            {tab === 'despesas' && (
              <Card className="list">
                {portal.expenses.length === 0 ? (
                  <div className="empty">Nenhuma despesa paga ainda.</div>
                ) : (
                  portal.expenses.map((e) => (
                    <div className="it" key={e.id}>
                      <div className="ico r">
                        <Receipt size={20} />
                      </div>
                      <div className="grow">
                        <div className="h" style={{ fontSize: 15 }}>
                          {e.description}
                        </div>
                        <div className="sm">
                          {e.ministryName} · {e.category} · {e.supplier} ({e.cne}) · {when(e.paidAt)}
                        </div>
                      </div>
                      <span className="neg">{money(e.amountCents)}</span>
                    </div>
                  ))
                )}
              </Card>
            )}
            {tab === 'ciencia' && <Research isAdmin={isAdmin} />}
            {tab === 'votacao' && <Participation isAdmin={isAdmin} />}
            {tab === 'admin' && isAdmin && <Admin onChange={load} />}
          </>
        )}
      </main>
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
          Reparte parte do saldo do Tesouro pelas dotações de cada ministério (Perfil → Configuração). Não há
          emissão para cobrir déficit.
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
            rows: [{ icon: <Coins />, label: 'Valor', value: total > 0 ? money(total) : '—' }],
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
              { icon: <Receipt />, label: 'Empresa', value: cne || '—' },
              { icon: <Coins />, label: 'Valor', value: toCents(value) > 0 ? money(toCents(value)) : '—' },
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
                <div className="h" style={{ fontSize: 15 }}>
                  {p.description}
                </div>
                <div className="sm">
                  {p.ministryName} · {p.supplier} ({p.cne}) · {money(p.amountCents)}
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
