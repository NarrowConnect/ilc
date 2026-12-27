import { makerOf, PRODUCTS, type CountryId, type ProductId } from '@nd/shared';
import { Coins, Factory, Plane } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { money, unitPrice, whenAhead } from '../format';
import { navigate } from '../router';
import { TopBar } from '../shell';
import { play } from '../sound';
import { Button, Card, Field, LoadFail, Sheet, Spinner, useToast } from '../ui';
import { kindThumbs } from '../world/thumbs';
import {
  land,
  loadText,
  NextLevel,
  NotBuilt,
  num,
  per,
  Pic,
  type Firm,
  type Upgrade,
  type WorkStatus,
} from './port-parts';
import { bestLoad, flightState, freeStock } from './port-rules';
import { giftNet } from './town-rules';
import './Town.css';
import './Port.css';

interface Flight {
  id: string;
  country: CountryId;
  product: ProductId;
  qty: number;
  unitCents: number;
  marketUnitCents: number;
  leavesAt: string;
}
interface Data {
  open: boolean;
  airport: WorkStatus;
  level: number;
  upgrade: Upgrade;
  flights: Flight[];
  sentToday: number;
  perDay: number;
  waiting: 'noite' | 'fundo' | 'dia' | 'chegando' | null;
  fromHour: number;
  toHour: number;
  premiumPct: number;
  limitCents: number;
  icBps: number;
  companies: Firm[];
}

/** Aeroporto (doc 53, etapa 7): pedidos pequenos de outros países, com poucas horas para sair. */
export default function Airport() {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await api<Data>('/airport'));
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);
  return (
    <>
      <TopBar title="Aeroporto" subtitle="Pedidos com pressa" back />
      <main className="page">
        {failed && !data ? (
          <LoadFail retry={() => void load()} />
        ) : !data ? (
          <Spinner retry={() => void load()} />
        ) : data.airport !== 'concluida' ? (
          <NotBuilt status={data.airport} the="O aeroporto" research="Aviação civil" />
        ) : !data.open ? (
          <Card>
            <h2 className="title">O aeroporto está pronto</h2>
            <p className="muted" style={{ marginBottom: 0 }}>
              Os primeiros pedidos chegam assim que o comércio com outros países for aberto.
            </p>
          </Card>
        ) : (
          <Board data={data} reload={load} />
        )}
      </main>
    </>
  );
}

function Board({ data, reload }: { data: Data; reload: () => Promise<void> }) {
  const [open, setOpen] = useState<Flight | null>(null);
  const scene = `cena:aeroporto:${data.level}:${data.flights.map((f) => f.country).join('+')}`;
  const key = [scene, ...data.flights.map((f) => makerOf(f.product)!)].join(',');
  const pics = useMemo(() => kindThumbs(key.split(',')), [key]);
  const left = Math.max(0, data.perDay - data.sentToday);
  const WAIT = {
    noite: `Os pedidos chegam das ${data.fromHour}h às ${data.toHour}h.`,
    fundo:
      'O país espera juntar dinheiro para o próximo pedido. Cada enfeite de fora que alguém compra no porto ajuda.',
    dia: 'Os pedidos de hoje já saíram. Os próximos chegam amanhã cedo.',
    chegando: 'O próximo pedido chega em pouco tempo.',
  };
  return (
    <>
      <div className="port-pic">
        {pics[scene] ? <img src={pics[scene]} alt="" /> : null}
        <span className="pill-over">
          <Plane size={18} />
          {data.flights.length === 0
            ? 'Pátio livre'
            : data.flights.length === 1
              ? `Avião ${land(data.flights[0]!.country)} no pátio`
              : `${data.flights.length} aviões no pátio`}
        </span>
      </div>
      <div className="port-row">
        <span className="oc-ic">
          <Plane size={22} />
        </span>
        <div className="grow">
          <div className="h">
            {left === 0
              ? 'Você já mandou o que podia hoje'
              : left === 1
                ? 'Você pode mandar 1 pedido hoje'
                : `Você pode mandar ${left} pedidos hoje`}
          </div>
          <div className="sm">
            O avião leva pouco, sai logo e paga {data.premiumPct}% a mais que o Mercado Nacional.
          </div>
        </div>
      </div>
      {data.flights.length ? (
        <section className="stack">
          <h3 className="sec">Pedidos abertos</h3>
          {data.flights.map((f) => {
            const s = flightState(data.companies, f, left);
            return (
              <Card key={f.id}>
                <div className="port-row">
                  <Pic src={pics[makerOf(f.product)!]} />
                  <div className="grow">
                    <div className="h">{loadText(f.product, f.qty)}</div>
                    <div className="sm">Avião {land(f.country)}</div>
                    <div className="sm">
                      Paga {unitPrice(f.unitCents)} por {per(f.product)}
                    </div>
                    <div className="sm">Parte {whenAhead(f.leavesAt)}</div>
                  </div>
                </div>
                <div className="between port-sum">
                  <span>A empresa recebe</span>
                  <b className="gold">{money(giftNet(f.unitCents, f.qty, data.icBps))}</b>
                </div>
                {s.ok ? (
                  <Button block onClick={() => setOpen(f)}>
                    Mandar este pedido
                  </Button>
                ) : (
                  <p className="sm" style={{ margin: 0 }}>
                    {s.why}
                  </p>
                )}
              </Card>
            );
          })}
        </section>
      ) : null}
      {data.waiting ? (
        <Card>
          <h2 className="title">Nenhum pedido agora</h2>
          <p className="muted" style={{ marginBottom: 0 }}>
            {WAIT[data.waiting]}
          </p>
        </Card>
      ) : null}
      <p className="sm" style={{ margin: 0 }}>
        Cada pedido é de uma empresa só: vale para quem mandar primeiro. O dinheiro sai do mesmo limite de{' '}
        {money(data.limitCents)} por dia do porto.
      </p>
      <NextLevel upgrade={data.upgrade} />
      {data.companies.length === 0 ? (
        <Button block variant="secondary" onClick={() => navigate('/mundo')}>
          <Factory size={18} /> Abrir uma empresa
        </Button>
      ) : null}
      {open ? <SendSheet flight={open} data={data} close={() => setOpen(null)} reload={reload} /> : null}
    </>
  );
}

function SendSheet({
  flight: f,
  data,
  close,
  reload,
}: {
  flight: Flight;
  data: Data;
  close: () => void;
  reload: () => Promise<void>;
}) {
  const toast = useToast();
  const firms = data.companies.filter((c) => c.stock[f.product] >= f.qty);
  const [firmId, setFirmId] = useState(bestLoad(firms, f.product)?.id ?? null);
  const [busy, setBusy] = useState(false);
  // A mesma chave até dar certo: tentar de novo não manda duas vezes.
  const key = useRef<string>(crypto.randomUUID());
  const firm = firms.find((c) => c.id === firmId);
  const air = giftNet(f.unitCents, f.qty, data.icBps);
  const nation = giftNet(f.marketUnitCents, f.qty, data.icBps);
  const name = PRODUCTS[f.product].name.toLowerCase();
  if (!firm) return null;
  const kept = Math.max(0, f.qty - freeStock(firm, f.product));
  const send = async () => {
    setBusy(true);
    try {
      const r = await api<{ netCents: number }>(`/airport/flights/${f.id}/send`, {
        body: { companyId: firm.id, key: key.current },
      });
      toast(`O avião partiu. ${firm.name} recebeu ${money(r.netCents)}`, 'ok');
      play('moeda');
      close();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível mandar', 'danger');
    } finally {
      setBusy(false);
      void reload();
    }
  };
  return (
    <Sheet open onClose={close} title="Mandar de avião">
      <div className="stack port-load">
        <p className="muted" style={{ margin: 0 }}>
          O avião {land(f.country)} leva {loadText(f.product, f.qty)} e parte assim que você mandar.
        </p>
        {firms.length > 1 ? (
          <Field label="Empresa">
            <select className="input" value={firm.id} onChange={(e) => setFirmId(e.target.value)}>
              {firms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <section>
          <div className="between port-sum">
            <span>Pelo avião</span>
            <b className="gold">{money(air)}</b>
          </div>
          <div className="between port-sum">
            <span>No Mercado Nacional seriam</span>
            <b>{money(nation)}</b>
          </div>
          <p className="sm" style={{ marginBottom: 0 }}>
            Valores já sem o imposto da venda. {firm.name} fica com {num(firm.stock[f.product] - f.qty)}{' '}
            {PRODUCTS[f.product].unit} de {name} no depósito.
            {kept ? ` ${num(kept)} deste pedido estavam guardados para a próxima etapa.` : ''}
          </p>
        </section>
      </div>
      <div className="sheet-foot">
        <Button block disabled={busy} onClick={() => send()}>
          <Coins size={18} /> Mandar {loadText(f.product, f.qty)}
        </Button>
      </div>
    </Sheet>
  );
}
