import {
  countryById,
  IMPORTS,
  makerOf,
  PRODUCTS,
  TRAIN_KEEP_OPTIONS,
  type CountryId,
  type ImportId,
  type ProductId,
  type TrainResult,
} from '@nd/shared';
import {
  Anchor,
  Clock,
  Coins,
  Gift,
  Hammer,
  MapPin,
  Ship as ShipIcon,
  TrainFront,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { money, unitPrice, whenAhead } from '../format';
import { navigate } from '../router';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { play } from '../sound';
import { Button, Card, Field, LoadFail, Pill, ProgressBar, Sheet, Spinner, Tabs, useToast } from '../ui';
import { ConfirmButton } from '../ui/Hint';
import { kindThumbs } from '../world/thumbs';
import { bestLoad, freeStock, hourText, tripText } from './port-rules';
import { giftNet } from './town-rules';
import './Town.css';
import './Port.css';

interface Ship {
  id: string;
  country: CountryId;
  product: ProductId;
  qty: number;
  loaded: number;
  unitCents: number;
  marketUnitCents: number;
  leavesAt: string;
  mine: number;
  left: number;
  share: number;
}
interface Firm {
  id: string;
  name: string;
  stock: Record<ProductId, number>;
  makes: ProductId[];
  reserved: Partial<Record<ProductId, number>>;
  train: { hours: number[]; keepQty: number };
  trips: {
    day: string;
    hour: number;
    result: TrainResult;
    product: ProductId | null;
    qty: number;
    netCents: number;
  }[];
}
type WorkStatus = 'verba' | 'em_obra' | 'concluida' | null;
interface Data {
  open: boolean;
  port: WorkStatus;
  station: WorkStatus;
  ships: Ship[];
  next: { id: string; country: CountryId; product: ProductId; days: number; unitCents: number }[];
  waiting: 'fundo' | 'dia' | 'chegando' | null;
  limitCents: number;
  dayLeftCents: number;
  fundCents: number;
  premiumPct: number;
  icBps: number;
  companies: Firm[];
  train: { hours: number[]; maxQty: number; next: { hour: number; tomorrow: boolean }; day: string };
  imports: { id: ImportId; priceCents: number; owned: boolean; plotId: string | null }[];
  plots: { id: string; cnp: string; purpose: string; company: string | null }[];
  walletCents: number;
}

type Tab = 'porto' | 'trem' | 'enfeites';
const tabFromHash = (): Tab =>
  location.hash === '#trem' ? 'trem' : location.hash === '#enfeites' ? 'enfeites' : 'porto';
const num = (n: number) => n.toLocaleString('pt-BR');
const load_ = (p: ProductId, n: number) =>
  `${num(n)} ${PRODUCTS[p].unit} de ${PRODUCTS[p].name.toLowerCase()}`;
const land = (c: CountryId) => countryById(c)!.of;
const per = (p: ProductId) => PRODUCTS[p].unit.replace('.', '');

/** Porto (doc 53, etapa 6): navios que compram dos jogadores, o trem que leva a carga e os enfeites de fora. */
export default function Port() {
  const { me } = useSession();
  const isAdmin = me?.user.roles.includes('admin') ?? false;
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>(tabFromHash);
  useEffect(() => {
    const on = (e: PopStateEvent) => !e.isTrusted && setTab(tabFromHash());
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await api<Data>('/port'));
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);

  return (
    <>
      <TopBar title="Porto" subtitle="Vendas para outros países" back />
      <main className="page">
        {failed && !data ? (
          <LoadFail retry={() => void load()} />
        ) : !data ? (
          <Spinner retry={() => void load()} />
        ) : (
          <>
            {data.port === 'concluida' ? (
              <Tabs
                tabs={[
                  { id: 'porto', label: 'Navios' },
                  { id: 'trem', label: 'Trem' },
                  { id: 'enfeites', label: 'Enfeites' },
                ]}
                value={tab}
                onChange={setTab}
              />
            ) : null}
            {tab === 'trem' ? (
              <Train data={data} reload={load} />
            ) : data.port !== 'concluida' ? (
              <NotBuilt status={data.port} name="porto" research="Portos modernos" />
            ) : !data.open ? (
              <Card>
                <h2 className="title">O porto está pronto</h2>
                <p className="muted" style={{ marginBottom: 0 }}>
                  Os primeiros navios chegam assim que o comércio com outros países for aberto.
                </p>
              </Card>
            ) : tab === 'porto' ? (
              <Dock data={data} reload={load} />
            ) : (
              <Imports data={data} reload={load} />
            )}
            {isAdmin && tab === 'porto' ? <Admin data={data} reload={load} /> : null}
          </>
        )}
      </main>
    </>
  );
}

function NotBuilt({ status, name, research }: { status: WorkStatus; name: string; research: string }) {
  const building = status === 'em_obra' || status === 'verba';
  const the = name === 'porto' ? 'O porto' : 'A estação';
  return (
    <Card>
      <h2 className="title">{building ? `${the} está em obra` : `${the} ainda não existe`}</h2>
      <p className="muted">
        {building
          ? 'Os cidadãos estão construindo juntos. Material e dias de trabalho fazem a obra andar.'
          : `Quando a pesquisa ${research} ficar pronta, esta obra entra na votação do bairro.`}
      </p>
      <Button block onClick={() => navigate(building ? '/bairro#obra' : '/bairro')}>
        <Hammer size={20} /> {building ? 'Ajudar na obra' : 'Ver as obras do bairro'}
      </Button>
    </Card>
  );
}

// ───────────── Navios ─────────────

const WAIT = {
  fundo:
    'O porto espera juntar dinheiro para a próxima carga. Cada enfeite de fora que alguém compra ajuda a encher esse caixa.',
  dia: 'O porto já comprou tudo o que podia hoje. O próximo navio encosta depois da meia-noite.',
  chegando: 'O próximo navio encosta em poucos minutos.',
};

function Dock({ data, reload }: { data: Data; reload: () => Promise<void> }) {
  const [open, setOpen] = useState<Ship | null>(null);
  const first = data.ships[0];
  const scene = first
    ? `cena:navio:${first.country}:${Math.round((first.loaded / first.qty) * 4) / 4}`
    : 'cena:porto';
  const makers = [...data.ships, ...data.next].map((s) => makerOf(s.product)!);
  const key = [scene, ...makers].join(',');
  const pics = useMemo(() => kindThumbs(key.split(',')), [key]);
  return (
    <>
      <div className="port-pic">
        {pics[scene] ? <img src={pics[scene]} alt="" /> : null}
        <span className="pill-over">
          <ShipIcon size={18} />
          {first ? `Navio ${land(first.country)} no cais` : 'Cais livre'}
        </span>
      </div>
      {data.ships.map((s) => {
        const full = s.loaded >= s.qty;
        return (
          <Card key={s.id}>
            <div className="port-row">
              <Pic src={pics[makerOf(s.product)!]} />
              <div className="grow">
                <div className="h">{load_(s.product, s.qty)}</div>
                <div className="sm">
                  O navio paga {unitPrice(s.unitCents)} por {per(s.product)}
                </div>
                <div className="sm port-when">
                  <Clock size={15} /> Parte {whenAhead(s.leavesAt)}
                </div>
              </div>
            </div>
            <div style={{ margin: '14px 0' }}>
              <ProgressBar
                value={s.loaded}
                max={s.qty}
                label="Carga do navio"
                right={`${num(s.loaded)} de ${num(s.qty)}`}
              />
            </div>
            {full ? (
              <p className="sm" style={{ margin: 0 }}>
                Navio cheio. Ele parte em poucos minutos.
              </p>
            ) : s.left <= 0 ? (
              <p className="sm" style={{ margin: 0 }}>
                Você embarcou {load_(s.product, s.mine)}, a sua parte neste navio. O resto é dos outros
                cidadãos.
              </p>
            ) : (
              <Button block onClick={() => setOpen(s)}>
                Carregar o navio
              </Button>
            )}
          </Card>
        );
      })}
      {data.waiting ? (
        <Card>
          <h2 className="title">Nenhum navio no cais</h2>
          <p className="muted" style={{ marginBottom: 0 }}>
            {WAIT[data.waiting]}
          </p>
        </Card>
      ) : null}
      {data.next.length ? (
        <section className="stack">
          <h3 className="sec">Próximos navios</h3>
          {data.next.map((s) => (
            <div className="port-row" key={s.id}>
              <Pic src={pics[makerOf(s.product)!]} />
              <div className="grow">
                <div className="h">{PRODUCTS[s.product].name}</div>
                <div className="sm">
                  Navio {land(s.country)}, perto de {unitPrice(s.unitCents)} por {per(s.product)}
                </div>
              </div>
              <span className="sm port-stay">Fica {s.days === 1 ? '1 dia' : `${s.days} dias`}</span>
            </div>
          ))}
        </section>
      ) : null}
      <div className="port-row">
        <span className="oc-ic">
          <Anchor size={22} />
        </span>
        <div className="grow">
          <div className="h">
            {data.dayLeftCents > 0
              ? `Hoje o porto ainda pode encomendar ${money(data.dayLeftCents)}`
              : 'As encomendas de hoje já saíram'}
          </div>
          <div className="sm">Limite do dia: {money(data.limitCents)}</div>
        </div>
      </div>
      {open ? <LoadSheet ship={open} data={data} close={() => setOpen(null)} reload={reload} /> : null}
    </>
  );
}

const Pic = ({ src }: { src?: string }) =>
  src ? <img className="town-mini port-mini" src={src} alt="" /> : null;

function LoadSheet({
  ship: s,
  data,
  close,
  reload,
}: {
  ship: Ship;
  data: Data;
  close: () => void;
  reload: () => Promise<void>;
}) {
  const toast = useToast();
  const best = bestLoad(data.companies, s.product);
  const [firmId, setFirmId] = useState(best?.id ?? null);
  const [typed, setTyped] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A mesma chave até dar certo: tentar de novo não embarca duas vezes.
  const key = useRef<string>(crypto.randomUUID());
  const firm = data.companies.find((c) => c.id === firmId) ?? best;
  const have = firm?.stock[s.product] ?? 0;
  const free = firm ? freeStock(firm, s.product) : 0;
  const max = Math.min(have, s.left);
  const qty = typed === null ? Math.min(free, max) : Number(typed);
  const ok = qty > 0 && qty <= max;
  const port = giftNet(s.unitCents, ok ? qty : 0, data.icBps);
  const nation = giftNet(s.marketUnitCents, ok ? qty : 0, data.icBps);
  const send = async () => {
    setBusy(true);
    try {
      const r = await api<{ netCents: number }>(`/port/ships/${s.id}/load`, {
        body: { companyId: firm!.id, qty, key: key.current },
      });
      toast(`Embarcado. ${firm!.name} recebeu ${money(r.netCents)}`, 'ok');
      play('moeda');
      close();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível embarcar', 'danger');
    } finally {
      setBusy(false);
      void reload();
    }
  };
  if (!firm || !have)
    return (
      <Sheet open onClose={close} title="Carregar o navio">
        <p className="muted">
          Este navio compra {PRODUCTS[s.product].name.toLowerCase()}, e nenhuma empresa sua tem esse produto
          no depósito. Comprar de um cidadão e embarcar também vale.
        </p>
        <Button block onClick={() => navigate('/mundo')}>
          Ir ao Mundo
        </Button>
      </Sheet>
    );
  const firms = data.companies.filter((c) => c.stock[s.product] > 0);
  return (
    <Sheet open onClose={close} title="Carregar o navio" tall>
      <div className="stack port-load">
        <p className="muted" style={{ margin: 0 }}>
          O navio {land(s.country)} compra {PRODUCTS[s.product].name.toLowerCase()} e parte{' '}
          {whenAhead(s.leavesAt)}.
        </p>
        {firms.length > 1 ? (
          <Field label="Empresa">
            <select
              className="input"
              value={firm.id}
              onChange={(e) => {
                setFirmId(e.target.value);
                setTyped(null);
              }}
            >
              {firms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <Field label={`Quantidade, até ${num(max)} ${PRODUCTS[s.product].unit}`}>
          <input
            className="input"
            inputMode="numeric"
            value={typed ?? String(qty)}
            onChange={(e) => setTyped(e.target.value.replace(/\D/g, ''))}
          />
        </Field>
        <p className="sm" style={{ margin: 0 }}>
          Cada pessoa embarca até {num(s.share)} neste navio, para caber todo mundo.
          {s.mine ? ` Você já embarcou ${num(s.mine)}.` : ''}
          {free < have
            ? ` ${num(have - free)} no depósito estão guardados para a próxima etapa; para vender assim mesmo, aumente a quantidade.`
            : ''}
        </p>
        <section>
          <h3 className="sec">Quanto a empresa recebe</h3>
          <div className="between port-sum">
            <span>No porto</span>
            <b className="gold">{money(port)}</b>
          </div>
          <div className="between port-sum">
            <span>No Mercado Nacional seriam</span>
            <b>{money(nation)}</b>
          </div>
          <div className="between port-sum">
            <span>A mais</span>
            <b>{money(port - nation)}</b>
          </div>
          <p className="sm">
            Valores já sem o imposto da venda. O pagamento sai na hora. Se o navio partir com espaço sobrando,
            ninguém perde nada.
          </p>
        </section>
      </div>
      <div className="sheet-foot">
        <Button block disabled={busy || !ok} onClick={() => send()}>
          {ok
            ? `Embarcar ${load_(s.product, qty)}`
            : qty > max
              ? `Cabem até ${num(max)}`
              : 'Informe a quantidade'}
        </Button>
      </div>
    </Sheet>
  );
}

// ───────────── Trem ─────────────

function Train({ data, reload }: { data: Data; reload: () => Promise<void> }) {
  const [firmId, setFirmId] = useState<string | null>(null);
  const pics = useMemo(() => kindThumbs(['cena:trem']), []);
  if (data.station !== 'concluida')
    return <NotBuilt status={data.station} name="estação" research="Ferrovias modernas" />;
  const firm = data.companies.find((c) => c.id === firmId) ?? data.companies[0];
  const { next } = data.train;
  return (
    <>
      <div className="port-pic">
        {pics['cena:trem'] ? <img src={pics['cena:trem']} alt="" /> : null}
        <span className="pill-over">
          <TrainFront size={18} /> Próximo trem {next.tomorrow ? 'amanhã' : 'hoje'} às {next.hour}h
        </span>
      </div>
      {!firm ? (
        <Card>
          <h2 className="title">O trem busca a carga nas empresas</h2>
          <p className="muted">Abra uma empresa num lote livre para marcar as viagens.</p>
          <Button block onClick={() => navigate('/mundo')}>
            Ir ao Mundo
          </Button>
        </Card>
      ) : (
        <>
          {data.companies.length > 1 ? (
            <Field label="Empresa">
              <select className="input" value={firm.id} onChange={(e) => setFirmId(e.target.value)}>
                {data.companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          <Trips key={firm.id} firm={firm} data={data} reload={reload} />
        </>
      )}
    </>
  );
}

function Trips({ firm, data, reload }: { firm: Firm; data: Data; reload: () => Promise<void> }) {
  const toast = useToast();
  const [hours, setHours] = useState(firm.train.hours);
  const [keep, setKeep] = useState(firm.train.keepQty);
  const [busy, setBusy] = useState(false);
  const same =
    keep === firm.train.keepQty && [...hours].sort().join() === [...firm.train.hours].sort().join();
  const save = async () => {
    setBusy(true);
    try {
      await api('/port/train', { body: { companyId: firm.id, hours, keepQty: keep } });
      toast(hours.length ? 'Viagens marcadas' : 'O trem não passa mais nesta empresa', 'ok');
      await reload();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível salvar', 'danger');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <section>
        <h3 className="sec">Viagens do dia</h3>
        <div className="list">
          {data.train.hours.map((h) => {
            const on = hours.includes(h);
            const trip = firm.trips.find((t) => t.day === data.train.day && t.hour === h);
            return (
              <div className="it" key={h}>
                <TrainFront size={22} color="var(--muted)" />
                <div className="grow">
                  <div className="h">{h}h</div>
                  <div className="sm">
                    {trip ? tripText(trip) : on ? hourText(h, data.train.next) : 'Sem viagem'}
                  </div>
                </div>
                <button
                  className={`port-mark ${on ? 'on' : ''}`}
                  aria-pressed={on}
                  aria-label={`Viagem das ${h}h`}
                  onClick={() => setHours(on ? hours.filter((x) => x !== h) : [...hours, h])}
                >
                  {on ? 'Marcada' : 'Marcar'}
                </button>
              </div>
            );
          })}
        </div>
      </section>
      <section className="stack">
        <h3 className="sec">Guardar sempre no depósito</h3>
        <Tabs
          tabs={TRAIN_KEEP_OPTIONS.map((n) => ({ id: String(n), label: n ? `${n} de cada` : 'Nada' }))}
          value={String(keep)}
          onChange={(v) => setKeep(Number(v))}
        />
        <p className="sm" style={{ margin: 0 }}>
          O trem leva até {num(data.train.maxQty)} unidades por viagem do que esta empresa faz, mesmo com o
          jogo fechado. Só leva o que um navio no cais compra, e nunca o que está guardado para a próxima
          etapa.
        </p>
      </section>
      <Button block disabled={busy || same} onClick={() => save()}>
        Salvar viagens
      </Button>
    </>
  );
}

// ───────────── Enfeites ─────────────

function Imports({ data, reload }: { data: Data; reload: () => Promise<void> }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const pics = useMemo(() => kindThumbs(IMPORTS.map((i) => `enfeite:${i.id}`)), []);
  const act = async (path: string, body: unknown, ok: string, sound?: 'moeda') => {
    setBusy(true);
    try {
      await api(path, { body });
      toast(ok, 'ok');
      if (sound) play(sound);
      await reload();
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
      void reload();
      return false;
    } finally {
      setBusy(false);
    }
  };
  const plotName = (p: Data['plots'][number]) => p.company ?? `Terreno ${p.cnp}`;
  const list = [...data.imports].sort((a, b) => a.priceCents - b.priceCents);
  return (
    <>
      <p className="muted" style={{ margin: 0 }}>
        Enfeites que chegam de navio. Aparecem no seu terreno para todo mundo ver, e o dinheiro volta para o
        porto comprar mais dos cidadãos.
      </p>
      <div className="stack" style={{ gap: 18 }}>
        {list.map((i) => {
          const def = IMPORTS.find((x) => x.id === i.id)!;
          return (
            <section key={i.id} className="port-item">
              <div className="port-row">
                <Pic src={pics[`enfeite:${i.id}`]} />
                <div className="grow">
                  <div className="h">{def.name}</div>
                  <div className="sm">
                    {def.about} Vem {land(def.country)}.
                  </div>
                </div>
              </div>
              {!i.owned ? (
                <ConfirmButton
                  variant="secondary"
                  disabled={busy}
                  info={{
                    icon: <Gift />,
                    title: `Comprar ${def.name.toLowerCase()}`,
                    text: 'O enfeite é seu para sempre. Você escolhe em qual terreno ele fica e pode mudar quando quiser.',
                    rows: [
                      { icon: <Coins />, label: 'Preço', value: money(i.priceCents) },
                      { icon: <Wallet />, label: 'Na sua carteira', value: money(data.walletCents) },
                    ],
                    blocked:
                      data.walletCents < i.priceCents
                        ? `Faltam ${money(i.priceCents - data.walletCents)} na sua carteira.`
                        : null,
                    action: {
                      label: 'Comprar',
                      run: () =>
                        act(`/port/imports/${i.id}/buy`, {}, `${def.name}: agora escolha o lugar`, 'moeda'),
                    },
                  }}
                >
                  Comprar por {money(i.priceCents)}
                </ConfirmButton>
              ) : data.plots.length ? (
                <Field label="Onde fica">
                  <select
                    className="input"
                    disabled={busy}
                    value={i.plotId ?? ''}
                    onChange={(e) =>
                      void act(
                        `/port/imports/${i.id}/place`,
                        { plotId: e.target.value || null },
                        e.target.value ? 'Enfeite no lugar' : 'Enfeite guardado',
                      )
                    }
                  >
                    <option value="">Guardado</option>
                    {data.plots.map((p) => (
                      <option key={p.id} value={p.id}>
                        {plotName(p)}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : (
                <p className="sm" style={{ margin: 0 }}>
                  Já é seu. Escolha um terreno no Mundo para mostrar o enfeite.
                </p>
              )}
            </section>
          );
        })}
      </div>
      <p className="sm" style={{ margin: 0 }}>
        Cada terreno mostra um enfeite por vez.
      </p>
      <Button block variant="secondary" onClick={() => navigate('/mundo')}>
        <MapPin size={18} /> Ver no mapa
      </Button>
    </>
  );
}

// ───────────── Administrar ─────────────

function Admin({ data, reload }: { data: Data; reload: () => Promise<void> }) {
  const toast = useToast();
  const set = async (value: number, ok: string) => {
    try {
      await api('/admin/settings/trade.open', { method: 'PATCH', body: { value } });
      toast(ok, 'ok');
      await reload();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível salvar', 'danger');
    }
  };
  return (
    <section className="stack">
      <h3 className="sec">Administrar</h3>
      <div className="between">
        <span className="sm">Dinheiro do porto para comprar</span>
        <b>{money(data.fundCents)}</b>
      </div>
      <div className="between">
        <span className="sm">Comércio com outros países</span>
        <Pill tone={data.open ? 'ok' : 'muted'}>{data.open ? 'Aberto' : 'Fechado'}</Pill>
      </div>
      <ConfirmButton
        variant="secondary"
        info={{
          icon: <ShipIcon />,
          title: data.open ? 'Fechar o comércio' : 'Abrir o comércio',
          text: data.open
            ? 'Nenhum navio novo encosta e ninguém embarca até abrir de novo. O que já foi vendido continua valendo.'
            : 'A Reserva põe o dinheiro inicial do porto, uma vez só, quando o prédio do porto estiver pronto. Os valores ficam em Configuração.',
          action: {
            label: data.open ? 'Fechar' : 'Abrir',
            danger: data.open,
            run: () => set(data.open ? 0 : 1, data.open ? 'Comércio fechado' : 'Comércio aberto'),
          },
        }}
      >
        {data.open ? 'Fechar o comércio' : 'Abrir o comércio'}
      </ConfirmButton>
    </section>
  );
}
