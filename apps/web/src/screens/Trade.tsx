import {
  matchPreview,
  PRODUCT_IDS,
  PRODUCTS,
  suggestedPrice,
  taxOn,
  type OfferLevel,
  type ProductId,
} from '@nd/shared';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  ChevronRight,
  Clock,
  Coins,
  Minus,
  Plus,
  Receipt,
  Store,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { ago, money, unitPrice } from '../format';
import { Button, Card, ProgressBar, Spinner, useToast } from '../ui';
import { Act, ConfirmButton } from '../ui/Hint';

/**
 * Negociar com cidadãos (doc 14, seção 7). A pessoa toca numa oferta ou escolhe quantidade e preço, e vê
 * antes o que acontece na hora e o que fica esperando. O servidor é quem casa as ofertas.
 */

export interface OrderView {
  id: string;
  side: 'venda' | 'compra';
  product: ProductId;
  qty: number;
  qtyLeft: number;
  limitPriceCents: number;
  expiresAt: string | null;
}
interface BookData {
  product: ProductId;
  referenceCents: number;
  minCents: number;
  maxCents: number;
  asks: OfferLevel[];
  bids: OfferLevel[];
  last: { priceCents: number; qty: number; at: string }[];
}
export type Offers = Partial<
  Record<ProductId, Partial<Record<'ask' | 'bid', { priceCents: number; qty: number }>>>
>;
/** Abre a negociação já preenchida, a partir de outro ponto da tela. */
export interface TradeStart {
  product: ProductId;
  side: 'venda' | 'compra';
  /** Muda a cada toque, para repetir o mesmo pedido. */
  key: number;
}

/** De quanto em quanto tempo as ofertas se atualizam com a tela aberta. */
const REFRESH_MS = 20_000;
const SHOWN = 4;

const lower = (p: ProductId) => PRODUCTS[p].name.toLowerCase();
const count = (n: number) => n.toLocaleString('pt-BR');
const amount = (p: ProductId, n: number) => `${count(n)} ${PRODUCTS[p].unit}`;
const nb = (s: string) => s.replace(/ /g, '\u00a0');

export function Trade({
  companyId,
  output,
  input,
  need,
  stock,
  freeCents,
  orders,
  expired,
  validDays,
  country,
  icBps,
  start,
  onDone,
  onSold,
}: {
  companyId: string;
  /** Produto que a empresa vende: o da última etapa. */
  output: ProductId;
  /** Insumo que ela compra. */
  input: ProductId | null;
  /** Insumo que falta para o próximo ciclo. */
  need: number;
  stock: Record<ProductId, number>;
  freeCents: number;
  orders: OrderView[];
  /** Vencidos há pouco: explicam por que o produto ou o dinheiro voltou. */
  expired: OrderView[];
  /** Prazos que o servidor aceita, em dias. */
  validDays: number[];
  /** Quanto o Mercado Nacional paga e cobra hoje; `null` quando ele não compra ou não vende. */
  country: (p: ProductId) => { paysCents: number | null; sellsCents: number | null };
  icBps: number;
  start: TradeStart | null;
  onDone: () => void;
  /** Parte do anúncio (ou todo ele) já encontrou comprador. */
  onSold: (qty: number) => Promise<void>;
}) {
  const toast = useToast();
  const box = useRef<HTMLDivElement>(null);
  const [product, setProduct] = useState<ProductId>(output);
  const [side, setSide] = useState<'venda' | 'compra'>('venda');
  const [others, setOthers] = useState(false);
  const [book, setBook] = useState<BookData | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  // Vazio = vale a sugestão da tela.
  const [typedQty, setTypedQty] = useState<string | null>(null);
  const [typedPrice, setTypedPrice] = useState<string | null>(null);
  // Começa no maior prazo, para nenhum anúncio ficar esquecido; `null` é sem prazo.
  const [days, setDays] = useState<number | null>(validDays.at(-1) ?? null);

  const load = useCallback(async () => {
    try {
      setBook(await api<BookData>(`/market/book/${product}`));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [product]);
  useEffect(() => {
    void load();
    const t = setInterval(() => {
      if (!document.hidden) void load();
    }, REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  const clear = () => {
    setTypedQty(null);
    setTypedPrice(null);
  };
  const choose = (p: ProductId, s: 'venda' | 'compra') => {
    setProduct(p);
    setSide(s);
    clear();
  };
  useEffect(() => {
    if (!start) return;
    choose(start.product, start.side);
    box.current?.scrollIntoView({ block: 'start' });
  }, [start?.key]);

  const mine = PRODUCT_IDS.filter((p) => p === output || p === input || stock[p] > 0 || p === product);
  const shown = others ? PRODUCT_IDS : mine;
  const selling = side === 'venda';
  // O livro de outro produto pode ainda estar na tela enquanto o novo carrega.
  const b = book?.product === product ? book : null;
  const wanted = b ? (selling ? b.bids : b.asks) : [];
  const rivals = (b ? (selling ? b.asks : b.bids) : []).filter((o) => o.qty > o.mine);
  const free = wanted.filter((o) => o.qty > o.mine);
  const best = free[0]?.priceCents ?? null;
  const suggested = b ? suggestedPrice(side, b, best) : 0;
  const price = typedPrice === null ? suggested : Math.round(Number(typedPrice.replace(',', '.')) * 100);
  const have = stock[product];
  const byDefault = selling ? (product === output ? have : 0) : product === input ? need : 0;
  const n = typedQty === null ? byDefault : Number(typedQty);
  const pre = matchPreview(side, wanted, n, price);
  const net = (cents: number) => (selling ? cents - taxOn(cents, icBps) : cents);
  const restCents = pre.restQty * price;
  const nation = country(product);
  const nationCents = selling ? nation.paysCents : nation.sellsCents;
  const worse = nationCents !== null && price > 0 && (selling ? price < nationCents : price > nationCents);
  const inBand = !!b && price >= b.minCents && price <= b.maxCents;

  const blocked = !b
    ? 'As ofertas ainda estão carregando.'
    : !Number.isInteger(n) || n <= 0
      ? 'Escolha a quantidade.'
      : !inBand
        ? `Hoje o preço precisa ficar entre ${money(b.minCents)} e ${money(b.maxCents)}.`
        : selling && n > have
          ? `Você tem só ${amount(product, have)} de ${lower(product)}.`
          : !selling && n * price > freeCents
            ? `O caixa livre é ${money(freeCents)}, e esta compra pode custar até ${money(n * price)}.`
            : null;

  const until = days === null ? '' : days === 1 ? ' por até 1 dia' : ` por até ${days} dias`;

  const send = async () => {
    setBusy(true);
    try {
      const r = await api<{ filledQty: number; totalCents: number; order: OrderView }>(
        `/companies/${companyId}/orders`,
        { body: { side, product, qty: n, limitPriceCents: price, validDays: days } },
      );
      clear();
      onDone();
      void load();
      const rest = r.order.qtyLeft
        ? `${amount(product, r.order.qtyLeft)} ${selling ? 'à venda' : 'à espera de vendedor'} por ${nb(money(price))}`
        : '';
      if (selling && r.filledQty > 0) {
        await onSold(r.filledQty);
        if (rest) toast(`O restante foi anunciado: ${rest}`, 'ok');
      } else if (r.filledQty > 0)
        toast(
          `Comprou ${amount(product, r.filledQty)} por ${money(r.totalCents)}${rest ? `. Restam ${rest}` : ''}`,
          'ok',
        );
      else toast(`Anúncio feito: ${rest}`, 'ok');
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível enviar', 'danger');
      void load();
      return false;
    } finally {
      setBusy(false);
    }
  };
  const cancel = async (o: OrderView) => {
    setBusy(true);
    try {
      await api(`/orders/${o.id}`, { method: 'DELETE' });
      toast('Anúncio cancelado', 'ok');
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível cancelar', 'danger');
      return false;
    } finally {
      setBusy(false);
      onDone();
      void load();
    }
  };

  /** Toque numa oferta: leva tudo até aquele preço, no limite do que a pessoa tem ou pode pagar. */
  const take = (o: OfferLevel) => {
    const upTo = free
      .filter((x) => (selling ? x.priceCents >= o.priceCents : x.priceCents <= o.priceCents))
      .reduce((t, x) => t + x.qty - x.mine, 0);
    const can = selling ? have : Math.floor(freeCents / o.priceCents);
    setTypedPrice(toField(o.priceCents));
    setTypedQty(String(Math.min(upTo, can)));
  };
  const step = (by: number) =>
    b && setTypedPrice(toField(Math.min(b.maxCents, Math.max(b.minCents, price + by))));

  return (
    <Card title="Negociar com cidadãos">
      <div ref={box} className="trade">
        <div className="trade-sides" role="group" aria-label="O que fazer">
          <button className="chip" aria-pressed={selling} onClick={() => choose(product, 'venda')}>
            <ArrowUpFromLine size={18} /> Vender
          </button>
          <button className="chip" aria-pressed={!selling} onClick={() => choose(product, 'compra')}>
            <ArrowDownToLine size={18} /> Comprar
          </button>
        </div>
        <div className="chips" role="group" aria-label="Produto">
          {shown.map((p) => (
            <button
              key={p}
              className={p === product ? 'on' : ''}
              aria-pressed={p === product}
              onClick={() => choose(p, side)}
            >
              {PRODUCTS[p].name}
            </button>
          ))}
          {others || mine.length === PRODUCT_IDS.length ? null : (
            <button onClick={() => setOthers(true)}>Outros</button>
          )}
        </div>

        {!b ? (
          failed ? (
            <div>
              <p className="sm">Não foi possível carregar as ofertas.</p>
              <Button variant="secondary" onClick={load}>
                Tentar de novo
              </Button>
            </div>
          ) : (
            <Spinner />
          )
        ) : (
          <>
            <section>
              <h4 className="h">{selling ? 'Quem quer comprar' : 'Quem está vendendo'}</h4>
              {free.length ? (
                <div className="trade-offers">
                  {free.slice(0, SHOWN).map((o, i) => (
                    <button key={o.priceCents} onClick={() => take(o)}>
                      <b className="num">{unitPrice(o.priceCents)}</b>
                      <span className="sm">
                        {amount(product, o.qty - o.mine)}
                        {i === 0 ? ', melhor preço' : ''}
                      </span>
                      <ChevronRight size={18} />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="sm">
                  {selling ? 'Ninguém está comprando' : 'Ninguém está vendendo'} {lower(product)} agora.
                  Anuncie o seu preço: a troca acontece sozinha quando alguém aceitar.
                </p>
              )}
              {rivals.length ? (
                <p className="sm">
                  {selling ? 'Já à venda' : 'Já procurando'}: {amount(product, sum(rivals))},{' '}
                  {selling ? 'a partir de' : 'até'} {nb(unitPrice(rivals[0]!.priceCents))}.
                </p>
              ) : null}
            </section>

            <div className="trade-form">
              <label className="field">
                <span className="field-label">Quantidade</span>
                <input
                  className="input"
                  inputMode="numeric"
                  placeholder="0"
                  value={typedQty ?? (byDefault ? String(byDefault) : '')}
                  onChange={(e) => setTypedQty(e.target.value.replace(/\D/g, ''))}
                />
              </label>
              <div className="field">
                <label className="field-label" htmlFor="trade-price">
                  Preço por {PRODUCTS[product].unit}
                </label>
                <div className="trade-price">
                  <button aria-label="Baixar um centavo" onClick={() => step(-1)}>
                    <Minus size={18} />
                  </button>
                  <input
                    id="trade-price"
                    className="input"
                    inputMode="decimal"
                    value={typedPrice ?? toField(suggested)}
                    onChange={(e) => setTypedPrice(e.target.value.replace(/[^\d.,]/g, ''))}
                  />
                  <button aria-label="Subir um centavo" onClick={() => step(1)}>
                    <Plus size={18} />
                  </button>
                </div>
              </div>
            </div>
            <p className="sm">
              {selling ? `Você tem ${amount(product, have)}. ` : `Caixa livre: ${nb(money(freeCents))}. `}
              Entre cidadãos, vale cerca de {nb(unitPrice(b.referenceCents))}.
            </p>
            {worse ? (
              <p className="sm trade-warn">
                <AlertTriangle size={18} />
                <span>
                  {selling
                    ? `O país paga mais, na hora: ${nb(unitPrice(nationCents))} por ${PRODUCTS[product].unit}.`
                    : `O país vende mais barato, na hora: ${nb(unitPrice(nationCents))} por ${PRODUCTS[product].unit}.`}
                </span>
              </p>
            ) : null}
            {!blocked ? (
              <ul className="trade-pre" aria-live="polite">
                {pre.nowQty ? (
                  <li>
                    <Coins size={18} />
                    <span>
                      {selling ? 'Vende' : 'Compra'} <b>{nb(amount(product, pre.nowQty))}</b> agora
                    </span>
                    <b className="num">
                      {selling ? '+' : '−'}
                      {money(net(pre.nowCents))}
                    </b>
                  </li>
                ) : null}
                {pre.restQty ? (
                  <li>
                    <Clock size={18} />
                    <span>
                      <b>{nb(amount(product, pre.restQty))}</b>{' '}
                      {selling ? 'esperando comprador' : 'esperando vendedor'}
                    </span>
                    <b className="num">
                      {selling ? '+' : '−'}
                      {money(net(restCents))}
                    </b>
                  </li>
                ) : null}
              </ul>
            ) : null}
            {!blocked && pre.restQty ? (
              <div className="trade-days" role="group" aria-label="Prazo do anúncio">
                <span className="field-label">Prazo do anúncio</span>
                <div className="chips">
                  {[...validDays, null].map((d) => (
                    <button
                      key={d ?? 'sem'}
                      className={d === days ? 'on' : ''}
                      aria-pressed={d === days}
                      onClick={() => setDays(d)}
                    >
                      {d === null ? 'Sem prazo' : d === 1 ? '1 dia' : `${d} dias`}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <ConfirmButton
              disabled={busy}
              info={{
                icon: selling ? <ArrowUpFromLine /> : <ArrowDownToLine />,
                title: `${selling ? 'Vender' : 'Comprar'} ${amount(product, n)} de ${lower(product)}`,
                text: !pre.restQty
                  ? undefined
                  : selling
                    ? `O que não vender agora fica reservado no anúncio${until}. Você pode cancelar quando quiser.`
                    : `O dinheiro do que não comprar agora fica reservado no caixa${until}. Você pode cancelar quando quiser.`,
                rows: [
                  ...(pre.nowQty
                    ? [
                        {
                          icon: <Coins />,
                          label: `Agora, ${amount(product, pre.nowQty)}`,
                          value: money(pre.nowCents),
                        },
                      ]
                    : []),
                  ...(pre.restQty
                    ? [
                        {
                          icon: <Clock />,
                          label: `À espera, ${amount(product, pre.restQty)} a ${money(price)}`,
                          value: money(restCents),
                        },
                      ]
                    : []),
                  ...(selling
                    ? [
                        {
                          icon: <Receipt />,
                          label: 'Imposto da venda',
                          value: `− ${money(taxOn(pre.nowCents, icBps) + taxOn(restCents, icBps))}`,
                        },
                        {
                          icon: <Store />,
                          label: pre.restQty ? 'No caixa, se vender tudo' : 'Entra no caixa',
                          value: money(net(pre.nowCents) + net(restCents)),
                        },
                      ]
                    : []),
                ],
                blocked,
                action: { label: pre.nowQty ? (selling ? 'Vender' : 'Comprar') : 'Anunciar', run: send },
              }}
            >
              {n <= 0
                ? 'Escolha a quantidade'
                : pre.nowQty
                  ? pre.restQty
                    ? `${selling ? 'Vender' : 'Comprar'} e anunciar`
                    : selling
                      ? `Vender e receber ${nb(money(net(pre.nowCents)))}`
                      : `Comprar por ${nb(money(pre.nowCents))}`
                  : `Anunciar a ${nb(money(price || 0))}`}
            </ConfirmButton>
          </>
        )}

        {orders.length ? (
          <section>
            <h4 className="h">Seus anúncios</h4>
            <div className="trade-mine">
              {orders.map((o) => {
                const done = o.qty - o.qtyLeft;
                return (
                  <div key={o.id}>
                    <ProgressBar
                      label={`${o.side === 'venda' ? 'Vendendo' : 'Comprando'} ${lower(o.product)} a ${nb(money(o.limitPriceCents))}`}
                      right={nb(`${count(done)} de ${count(o.qty)}`)}
                      value={done}
                      max={o.qty}
                    />
                    {o.expiresAt ? <small className="sm">{leftText(o.expiresAt)}</small> : null}
                    <Act
                      className="act quiet"
                      disabled={busy}
                      info={{
                        icon: <X />,
                        title: 'Cancelar anúncio',
                        text:
                          o.side === 'venda'
                            ? `${amount(o.product, o.qtyLeft)} voltam para o estoque. O que já vendeu continua vendido.`
                            : `${money(o.qtyLeft * o.limitPriceCents)} voltam para o caixa livre. O que já comprou é seu.`,
                        action: { label: 'Cancelar anúncio', danger: true, run: () => cancel(o) },
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {expired.length ? (
          <section>
            <h4 className="h">Anúncios que venceram</h4>
            {expired.map((o) => (
              <p className="sm" key={o.id}>
                {o.side === 'venda'
                  ? `${amount(o.product, o.qtyLeft)} de ${lower(o.product)} voltaram para o estoque.`
                  : `${nb(money(o.qtyLeft * o.limitPriceCents))} da compra de ${lower(o.product)} voltaram para o caixa livre.`}
              </p>
            ))}
          </section>
        ) : null}

        {b?.last.length ? (
          <section>
            <h4 className="h">Últimas trocas</h4>
            <ul className="trade-last">
              {b.last.slice(0, 3).map((t, i) => (
                <li key={`${t.at}${i}`}>
                  <span>{amount(product, t.qty)}</span>
                  <b className="num">{unitPrice(t.priceCents)}</b>
                  <span className="sm">{ago(t.at)}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </Card>
  );
}

const sum = (list: OfferLevel[]) => list.reduce((t, o) => t + o.qty - o.mine, 0);
/** Centavos no formato do campo: 1,30. */
const toField = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');
/** Quanto falta para o anúncio vencer: "vence em 2 d". */
function leftText(iso: string, now = Date.now()) {
  const min = Math.ceil((Date.parse(iso) - now) / 60_000);
  if (min <= 0) return 'encerrando';
  if (min < 60) return `vence em ${min} min`;
  const h = Math.ceil(min / 60);
  return h <= 48 ? `vence em ${h} h` : `vence em ${Math.ceil(h / 24)} dias`;
}
