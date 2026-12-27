import { PRODUCTS, SALE_MILESTONES, salesToGo } from '@nd/shared';
import {
  Award,
  ChevronDown,
  ChevronRight,
  Coins,
  Flag,
  Landmark,
  Package,
  PartyPopper,
  Store,
  Trophy,
  UserRound,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '../api';
import { ago, money, unitPrice } from '../format';
import { buzz, play } from '../sound';
import { Button, Card, ProgressBar, Sheet } from '../ui';
import { celebrate } from '../ui/celebrate';
import { Count } from '../ui/Finale';
import { type Sale, type SalesData } from './sales-rules';

/**
 * Recibo da venda (doc 14, seção 12): quanto entrou, para onde foi o resto e o que fazer agora.
 * Os números são do servidor; a tela só soma vendas de uma mesma ordem.
 */

const store = {
  get(key: string) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, v: string) {
    try {
      localStorage.setItem(key, v);
    } catch {
      /* sem armazenamento: a explicação pode aparecer de novo */
    }
  },
};
/** Acima disto, contar as vendas que faltam desanima mais do que ajuda. */
const BUYER: Record<Sale['buyer'], { name: string; to: string }> = {
  mercado: { name: 'Mercado Nacional', to: 'o Mercado Nacional' },
  cidadao: { name: 'Outro cidadão', to: 'outro cidadão' },
  navio: { name: 'Navio de fora', to: 'um navio' },
  aviao: { name: 'Avião de fora', to: 'um avião' },
  obra: { name: 'Obra do bairro', to: 'a obra do bairro' },
};
const NEAR = 30;
const EXPLAINED = 'nd.sale.explained';
const seenKey = (companyId: string) => `nd.sale.seen.${companyId}`;

/** Vendas da empresa e as que aconteceram com a pessoa fora (ordens atendidas por outros cidadãos). */
export function useSales(companyId: string) {
  const [data, setData] = useState<SalesData | null>(null);
  const [failed, setFailed] = useState(false);
  const [away, setAway] = useState<Sale[]>([]);
  const started = useRef(false);
  const load = useCallback(async () => {
    try {
      const d = await api<SalesData>(`/companies/${companyId}/sales`);
      const last = store.get(seenKey(companyId));
      if (!started.current && last)
        setAway(d.sales.filter((s) => s.buyer === 'cidadao' && Date.parse(s.at) > Number(last)));
      started.current = true;
      store.set(seenKey(companyId), String(d.sales[0] ? Date.parse(d.sales[0].at) : 1));
      setData(d);
      setFailed(false);
      return d;
    } catch {
      setFailed(true);
      return null;
    }
  }, [companyId]);
  useEffect(() => void load(), [load]);
  return { data, failed, away, clearAway: () => setAway([]), load };
}

const amountOf = (s: Sale) => `${s.qty.toLocaleString('pt-BR')} ${PRODUCTS[s.product].unit}`;
const nameOf = (s: Sale) => PRODUCTS[s.product].name.toLowerCase();

export interface SaleContext {
  icPct: string;
  ilePct: string;
  demandLeft: number;
  /** Folha: parte da margem que vai para a equipe, quando há equipe ativa. */
  staff: number;
  payrollPct: string;
  /** Próximo nível e o caixa livre antes e depois da venda. */
  goal: { name: string; costCents: number; freeCents: number; beforeCents: number } | null;
  next: { label: string; run: () => void } | null;
}

export function SaleSheet({
  sale,
  fresh,
  ctx,
  onClose,
}: {
  sale: Sale | null;
  /** Acabou de acontecer: conta o dinheiro e toca. Aberto pela lista, só mostra. */
  fresh: boolean;
  ctx: SaleContext;
  onClose: () => void;
}) {
  return (
    <Sheet open={!!sale} onClose={onClose} title={fresh ? 'Venda feita' : 'Recibo da venda'} tall>
      {sale ? <Receipt key={sale.id} s={sale} fresh={fresh} ctx={ctx} onClose={onClose} /> : null}
    </Sheet>
  );
}

function Receipt({
  s,
  fresh,
  ctx,
  onClose,
}: {
  s: Sale;
  fresh: boolean;
  ctx: SaleContext;
  onClose: () => void;
}) {
  // Na primeira venda depois da atualização, a explicação já vem aberta.
  const [first] = useState(() => !store.get(EXPLAINED));
  const [open, setOpen] = useState(first);
  useEffect(() => store.set(EXPLAINED, '1'), []);
  const party = s.first || s.milestoneCents ? 'grande' : s.record ? 'pequeno' : null;
  useEffect(() => {
    if (!fresh) return;
    play('moeda');
    buzz(18);
    if (!party) return;
    const t = setTimeout(() => {
      celebrate(party);
      if (party === 'grande') play('conquista');
      buzz([20, 60, 40]);
    }, 750);
    return () => clearTimeout(t);
  }, [fresh, party]);

  const gain = s.inputCents === null ? s.netCents : s.netCents - s.inputCents;
  const showInput = s.inputCents !== null && gain >= 0;
  const parts = [
    {
      id: 'voce',
      label: showInput ? 'Seu ganho' : 'Fica com a empresa',
      cents: showInput ? gain : s.netCents,
    },
    ...(showInput ? [{ id: 'insumo', label: 'Repõe o insumo (estimativa)', cents: s.inputCents! }] : []),
    { id: 'imposto', label: `Imposto da venda (${ctx.icPct})`, cents: s.taxCents },
  ];
  // O que a referência entre cidadãos daria a mais, já sem o imposto.
  const extra = s.referenceCents
    ? Math.floor((s.referenceCents - s.unitCents) * s.qty * (s.netCents / s.grossCents))
    : 0;
  const goal = ctx.goal;
  const missing = goal ? goal.costCents - goal.freeCents : 0;
  const left = salesToGo(missing, s.netCents);
  const unit = PRODUCTS[s.product].unit;

  return (
    <div className="sale">
      <div className="sale-top">
        <p className="sm">
          {amountOf(s)} de {nameOf(s)} para {BUYER[s.buyer].to}
        </p>
        <b className="big sale-sum">
          <Count to={s.netCents} show={(n) => `+${money(n)}`} skip={!fresh} />
        </b>
        <p className="sm">no caixa da empresa</p>
        {s.first || s.milestoneCents || s.record ? (
          <div className="finale-tags" style={fresh ? { animationDelay: '750ms' } : { animation: 'none' }}>
            {s.first ? (
              <span>
                <PartyPopper size={17} /> Primeira venda
              </span>
            ) : null}
            {s.milestoneCents ? (
              <span>
                <Award size={17} /> {money(s.milestoneCents)} em vendas
              </span>
            ) : null}
            {s.record ? (
              <span>
                <Trophy size={17} /> Sua maior venda
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      <section>
        <h3 className="h">Para onde foram os {money(s.grossCents)}</h3>
        <div className="sale-bar" aria-hidden="true">
          {parts.map((p) =>
            p.cents > 0 ? <i key={p.id} className={p.id} style={{ flexGrow: p.cents }} /> : null,
          )}
        </div>
        <dl className="sale-parts">
          {parts.map((p) => (
            <div key={p.id}>
              <dt>
                <i className={p.id} aria-hidden="true" />
                {p.label}
              </dt>
              <dd>{money(p.cents)}</dd>
            </div>
          ))}
        </dl>
        {s.inputCents !== null && gain < 0 ? (
          <p className="sm sale-warn">
            O insumo desta venda custou cerca de {money(s.inputCents)}: você gastou {money(-gain)} a mais do
            que recebeu. Tente comprar o insumo de outro cidadão, que costuma sair mais barato.
          </p>
        ) : null}
      </section>

      {goal ? (
        <section>
          <ProgressBar
            label={goal.name}
            right={missing > 0 ? `faltam ${money(missing)}` : 'já dá para subir'}
            value={Math.max(0, Math.min(goal.freeCents, goal.costCents))}
            max={goal.costCents}
            {...(fresh ? { from: Math.max(0, Math.min(goal.beforeCents, goal.costCents)) } : {})}
          />
          <p className="sm" style={{ margin: '6px 0 0' }}>
            {missing <= 0
              ? 'O caixa livre já paga o próximo nível. Suba na aba Produção.'
              : left === 1
                ? 'Mais uma venda como esta e a empresa pode subir de nível.'
                : left && left <= NEAR
                  ? `Cerca de ${left} vendas como esta, guardando tudo.`
                  : 'Cada venda aproxima a empresa do próximo nível.'}
          </p>
        </section>
      ) : null}

      <section>
        <button className="plain sale-why" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span className="h">Por que recebi esse valor?</span>
          <ChevronDown size={20} />
        </button>
        {open ? (
          <ul className="sale-steps">
            <Step icon={s.buyer === 'mercado' ? <Users /> : <UserRound />} title="Quem comprou">
              {s.buyer === 'mercado'
                ? ctx.demandLeft > 0
                  ? `A população do país, pelo Mercado Nacional. Ela compra uma quantidade por dia; hoje ainda cabem ${ctx.demandLeft.toLocaleString('pt-BR')} ${unit}.`
                  : 'A população do país, pelo Mercado Nacional. Ela já comprou tudo o que precisava hoje e volta amanhã.'
                : s.buyer === 'obra'
                  ? 'O governo, para uma obra do bairro. A verba é do Ministério da Infraestrutura.'
                  : s.buyer === 'navio'
                    ? 'Um navio de outro país, no porto.'
                    : s.buyer === 'aviao'
                      ? 'Um avião de outro país, no aeroporto.'
                      : 'Um cidadão, pela sua ordem no Mercado entre jogadores.'}
            </Step>
            <Step icon={<Coins />} title={`${unitPrice(s.unitCents)} por ${unit}`}>
              {s.buyer === 'cidadao'
                ? 'O preço foi combinado entre as duas ordens.'
                : s.buyer === 'obra'
                  ? 'É o preço de compra do Mercado Nacional no dia em que a obra abriu.'
                  : s.buyer === 'navio'
                    ? 'É o preço que o navio trouxe ao encostar, acima do que o Mercado Nacional paga.'
                    : s.buyer === 'aviao'
                      ? 'É o preço do pedido com pressa, acima do que o Mercado Nacional paga.'
                      : extra > 0
                        ? `Entre cidadãos, o valor de referência é ${unitPrice(s.referenceCents!)}. O Mercado paga menos porque compra na hora. A outro cidadão, esta venda poderia render cerca de ${money(extra)} a mais, se alguém quiser comprar.`
                        : 'O Mercado paga um pouco menos que os cidadãos porque compra na hora, sem espera.'}
            </Step>
            <Step icon={<Landmark />} title={`${money(s.taxCents)} de imposto`}>
              Sai sozinho da venda e vai para o Tesouro, que paga as contas do país.
            </Step>
            {s.inputCents !== null ? (
              <Step icon={<Package />} title={`Cerca de ${money(s.inputCents)} de insumo`}>
                É quanto custa produzir isto de novo, pelas suas compras mais recentes.
              </Step>
            ) : null}
            {ctx.staff > 0 ? (
              <Step icon={<Users />} title="A equipe recebe depois">
                Os salários saem no fechamento do dia: {ctx.payrollPct}% do lucro novo.
              </Step>
            ) : null}
            <Step icon={<Store />} title="Uma parte fica guardada">
              O imposto sobre o lucro ({ctx.ilePct}) é reservado no caixa e pago no fim do período.
            </Step>
          </ul>
        ) : null}
      </section>

      <div className="sheet-foot">
        {ctx.next && fresh ? (
          <Button
            block
            onClick={() => {
              onClose();
              ctx.next!.run();
            }}
          >
            {ctx.next.label}
          </Button>
        ) : null}
        <Button block variant="ghost" onClick={onClose}>
          Fechar
        </Button>
      </div>
    </div>
  );
}

function Step({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <li>
      {icon}
      <div>
        <b>{title}</b>
        <p>{children}</p>
      </div>
    </li>
  );
}

/** As últimas vendas na aba Mercado: cada uma abre o próprio recibo. */
export function SalesCard({
  data,
  failed,
  retry,
  away,
  onOpen,
  onAway,
}: {
  data: SalesData | null;
  failed: boolean;
  retry: () => void;
  away: Sale[];
  onOpen: (s: Sale) => void;
  onAway: () => void;
}) {
  const [all, setAll] = useState(false);
  if (!data)
    return failed ? (
      <Card title="Suas vendas">
        <p className="sm">Não foi possível carregar as vendas.</p>
        <Button variant="secondary" onClick={retry}>
          Tentar de novo
        </Button>
      </Card>
    ) : null;
  const next = SALE_MILESTONES.find((m) => m > data.netCents);
  const total = away.reduce((t, s) => t + s.netCents, 0);
  return (
    <Card title="Suas vendas">
      {away.length ? (
        <button className="sale-away" onClick={onAway}>
          <UserRound size={22} />
          <span>
            <b>+{money(total)}</b> enquanto você estava fora
          </span>
          <ChevronRight size={18} />
        </button>
      ) : null}
      {data.count ? (
        <>
          {next ? (
            <ProgressBar
              label={
                <>
                  <Flag size={14} /> Marco de {money(next)}
                </>
              }
              right={money(data.netCents)}
              value={data.netCents}
              max={next}
            />
          ) : null}
          <p className="sm" style={{ margin: '10px 0 0' }}>
            Toque numa venda para ver quanto entrou e por quê.
          </p>
          <div className="sale-list">
            {data.sales.slice(0, all ? undefined : 3).map((s) => (
              <button key={s.id} onClick={() => onOpen(s)}>
                <span>
                  <b>
                    {amountOf(s)} de {nameOf(s)}
                  </b>
                  <small>
                    {BUYER[s.buyer].name}, {ago(s.at)}
                  </small>
                </span>
                {s.record || s.first || s.milestoneCents ? <Trophy size={16} aria-label="Conquista" /> : null}
                <b className="pos">+{money(s.netCents)}</b>
                <ChevronRight size={18} />
              </button>
            ))}
          </div>
          {data.sales.length > 3 ? (
            <Button block variant="ghost" onClick={() => setAll((a) => !a)}>
              {all ? 'Mostrar menos' : 'Ver mais vendas'}
            </Button>
          ) : null}
        </>
      ) : (
        <p className="sm">A primeira venda aparece aqui, com a conta explicada.</p>
      )}
    </Card>
  );
}
