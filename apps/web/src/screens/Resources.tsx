import { PRODUCTS, type ProductId } from '@nd/shared';
import { Coins, Factory, PackagePlus, ShoppingBasket } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { money, unitPrice } from '../format';
import { navigate } from '../router';
import { TopBar } from '../shell';
import { play } from '../sound';
import { Button, Card, Field, LoadFail, Pill, Spinner, useToast } from '../ui';
import { ConfirmButton } from '../ui/Hint';
import { affordable, nationSells, supplyTotal } from './market-price';
import './Town.css';

interface Firm {
  id: string;
  name: string;
  status: string;
  stock: Record<ProductId, number>;
  balanceCents: number;
  taxReserveCents: number;
  committedCents: number;
}
interface Offer {
  product: ProductId;
  referenceCents: number;
  supplyPriceCents: number;
  quota: number;
  quotaLeft: number;
}
interface Data {
  companies: Firm[];
  market: Offer[];
  config: { supplyCutPct: number };
}
const num = (n: number) => n.toLocaleString('pt-BR');
/** `/recursos#tabua` já abre no produto que faltava. */
const fromHash = () => location.hash.slice(1) as ProductId;

/** Recursos do dia (doc 14, seção 17): uma cota pequena e garantida para cada cidadão, todo dia. */
export default function Resources() {
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState<ProductId | null>(null);
  const [firmId, setFirmId] = useState<string | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await api<Data>('/companies'));
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

  const body = () => {
    if (!data) return failed ? <LoadFail retry={() => void load()} /> : <Spinner retry={() => void load()} />;
    const firms = data.companies.filter((c) => c.status !== 'encerrada');
    if (!firms.length)
      return (
        <Card>
          <h2 className="title">Abra uma empresa para comprar</h2>
          <p className="muted">
            Os recursos ficam no depósito de uma empresa sua. Depois eles servem para produzir, construir a
            sua casa e ajudar nas obras do bairro. No Mundo, toque num lote livre e escolha Abrir empresa.
          </p>
          <Button block onClick={() => navigate('/mundo')}>
            <Factory size={20} /> Ir ao Mundo
          </Button>
        </Card>
      );
    const offers = data.market.filter((m) => m.quota > 0);
    const wanted = pick ?? fromHash();
    const m =
      offers.find((o) => o.product === wanted) ?? offers.find((o) => o.quotaLeft > 0) ?? offers[0] ?? null;
    if (!m) return <p className="muted">O Mercado Nacional não tem recursos do dia agora.</p>;
    const cut = data.config.supplyCutPct;
    const firm = firms.find((f) => f.id === firmId) ?? firms[0]!;
    const free = Math.max(0, firm.balanceCents - firm.taxReserveCents - firm.committedCents);
    const p = PRODUCTS[m.product];
    const most = affordable(m.quotaLeft, m, cut, free);
    const qty = Number(typed ?? (most || Math.min(1, m.quotaLeft)));
    const total = supplyTotal(qty, m, cut);
    const buy = async () => {
      setBusy(true);
      try {
        await api(`/companies/${firm.id}/market`, { body: { side: 'compra', product: m.product, qty } });
        toast(`${num(qty)} ${p.unit} de ${p.name.toLowerCase()} no depósito`, 'ok');
        play('moeda');
        setTyped(null);
        await load();
        return true;
      } catch (e) {
        toast(e instanceof ApiError ? e.message : 'Não foi possível comprar', 'danger');
        void load();
        return false;
      } finally {
        setBusy(false);
      }
    };
    return (
      <>
        <p className="muted" style={{ margin: 0 }}>
          Todo dia você pode comprar um pouco de cada recurso. A cota volta à meia-noite. Outros cidadãos
          podem vender mais barato.
        </p>
        <div role="radiogroup" aria-label="Recurso" className="stack" style={{ gap: 8 }}>
          {offers.map((o) => (
            <button
              key={o.product}
              role="radio"
              aria-checked={o.product === m.product}
              className="town-opt res-opt"
              onClick={() => {
                setPick(o.product);
                setTyped(null);
              }}
            >
              <span className="grow">
                <span className="h">{PRODUCTS[o.product].name}</span>
                <span className="sm" style={{ display: 'block' }}>
                  {unitPrice(nationSells(o, cut))} por {PRODUCTS[o.product].unit.replace('.', '')}. Você tem{' '}
                  {num(firm.stock[o.product] ?? 0)}.
                </span>
              </span>
              {o.quotaLeft > 0 ? (
                <Pill tone="muted">
                  {num(o.quotaLeft)} {PRODUCTS[o.product].unit}
                </Pill>
              ) : (
                <span className="sm">Volta amanhã</span>
              )}
            </button>
          ))}
        </div>
        {firms.length > 1 ? (
          <Field label="Empresa que compra">
            <select
              className="input"
              value={firm.id}
              onChange={(e) => {
                setFirmId(e.target.value);
                setTyped(null);
              }}
            >
              {firms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        {m.quotaLeft > 0 ? (
          <>
            <Field label={`Quantidade de ${p.name.toLowerCase()}, até ${num(m.quotaLeft)}`}>
              <input
                className="input"
                inputMode="numeric"
                value={typed ?? String(qty)}
                onChange={(e) => setTyped(e.target.value.replace(/\D/g, ''))}
              />
            </Field>
            <ConfirmButton
              disabled={busy || qty < 1 || qty > m.quotaLeft}
              info={{
                icon: <ShoppingBasket />,
                title: `Comprar ${num(qty)} ${p.unit} de ${p.name.toLowerCase()}`,
                rows: [
                  { icon: <Coins />, label: 'Sai do caixa', value: money(total) },
                  { icon: <PackagePlus />, label: 'Vai para o depósito', value: firm.name },
                ],
                blocked:
                  total > free
                    ? `O caixa livre de ${firm.name} é ${money(free)}. Coloque dinheiro na aba Dinheiro da empresa.`
                    : null,
                action: { label: 'Comprar', run: buy },
              }}
            >
              {qty > m.quotaLeft
                ? `Hoje restam ${num(m.quotaLeft)} ${p.unit}`
                : qty > 0
                  ? `Comprar por ${money(total)}`
                  : 'Informe a quantidade'}
            </ConfirmButton>
          </>
        ) : null}
      </>
    );
  };
  return (
    <>
      <TopBar title="Recursos do dia" subtitle="Mercado Nacional" back />
      <main className="page">{body()}</main>
    </>
  );
}
