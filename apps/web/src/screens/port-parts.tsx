import { countryById, PRODUCTS, type CountryId, type ProductId, type TrainResult } from '@nd/shared';
import { ChevronsUp, FlaskConical, Hammer } from 'lucide-react';
import { navigate } from '../router';
import { Button, Card, Field } from '../ui';

/** O que o Porto e o Aeroporto mostram igual (doc 53, etapas 6 e 7). */

export interface Firm {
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
export type WorkStatus = 'verba' | 'em_obra' | 'concluida' | null;
/** Próximo nível do prédio; nulo no nível III e antes de ele existir. */
export type Upgrade = { name: string; brings: string; tech: string; status: WorkStatus } | null;

export const num = (n: number) => n.toLocaleString('pt-BR');
export const loadText = (p: ProductId, n: number) =>
  `${num(n)} ${PRODUCTS[p].unit} de ${PRODUCTS[p].name.toLowerCase()}`;
export const land = (c: CountryId) => countryById(c)!.of;
export const per = (p: ProductId) => PRODUCTS[p].unit.replace('.', '');

export const Pic = ({ src }: { src?: string }) =>
  src ? <img className="town-mini port-mini" src={src} alt="" /> : null;

export interface PlotSpot {
  id: string;
  cnp: string;
  company: string | null;
}
/** Em qual terreno o enfeite fica, ou guardado. */
export function PlaceField({
  plotId,
  plots,
  busy,
  onPlace,
}: {
  plotId: string | null;
  plots: PlotSpot[];
  busy: boolean;
  onPlace: (plotId: string | null) => void;
}) {
  if (!plots.length)
    return (
      <p className="sm" style={{ margin: 0 }}>
        Já é seu. Escolha um terreno no Mundo para mostrar o enfeite.
      </p>
    );
  return (
    <Field label="Onde fica">
      <select
        className="input"
        disabled={busy}
        value={plotId ?? ''}
        onChange={(e) => onPlace(e.target.value || null)}
      >
        <option value="">Guardado</option>
        {plots.map((p) => (
          <option key={p.id} value={p.id}>
            {p.company ?? `Terreno ${p.cnp}`}
          </option>
        ))}
      </select>
    </Field>
  );
}

const building = (s: WorkStatus) => s === 'em_obra' || s === 'verba';

export function NotBuilt({ status, the, research }: { status: WorkStatus; the: string; research: string }) {
  const on = building(status);
  return (
    <Card>
      <h2 className="title">{on ? `${the} está em obra` : `${the} ainda não existe`}</h2>
      <p className="muted">
        {on
          ? 'Os cidadãos estão construindo juntos. Material e dias de trabalho fazem a obra andar.'
          : `Quando a pesquisa ${research} ficar pronta, esta obra entra na votação do bairro.`}
      </p>
      <Button block onClick={() => navigate(on ? '/bairro#obra' : '/bairro')}>
        <Hammer size={20} /> {on ? 'Ajudar na obra' : 'Ver as obras do bairro'}
      </Button>
    </Card>
  );
}

/** O que falta para o prédio subir de nível: a pesquisa primeiro, a obra depois. */
export function NextLevel({ upgrade: u, techDone }: { upgrade: Upgrade; techDone?: boolean }) {
  if (!u) return null;
  const on = building(u.status);
  return (
    <button
      className="port-row port-next"
      onClick={() => navigate(on ? '/bairro#obra' : techDone ? '/bairro' : `/mundo#pesquisa/${u.tech}`)}
    >
      <span className="oc-ic">
        {on ? <Hammer size={22} /> : techDone ? <ChevronsUp size={22} /> : <FlaskConical size={22} />}
      </span>
      <span className="grow">
        <span className="h">{on ? `${u.name} em obra` : `Próximo nível: ${u.name}`}</span>
        <span className="sm">
          {u.brings}.{' '}
          {on
            ? 'Toque para ajudar.'
            : techDone
              ? 'Já pode entrar na votação do bairro.'
              : 'Falta terminar a pesquisa.'}
        </span>
      </span>
    </button>
  );
}
