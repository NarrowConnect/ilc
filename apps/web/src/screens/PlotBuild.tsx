import {
  ACCELERATOR_LABEL,
  formatDuration,
  PRODUCTS,
  type AcceleratorKind,
  type BuildLevel,
  type ProductId,
} from '@nd/shared';
import { Clock, Coins, Gauge, Hammer, Layers, Package, ShoppingBasket } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { money } from '../format';
import { Button, Card, ProgressBar, Spinner, useToast } from '../ui';
import { navigate } from '../router';
import { Thumb } from '../ui/Art';
import { ConfirmButton, Stat, useExplain } from '../ui/Hint';

export interface BuildView {
  id: string;
  toLevel: number;
  levelName: string;
  costCents: number;
  baseSeconds: number;
  reducedSeconds: number;
  parcelsUsed: number;
  parcelsRoom: number;
  status: 'em_obra' | 'concluida';
  startedAt: string;
  finishAt: string;
}
interface PlotState {
  plotId: string;
  cnp: string;
  level: number;
  levelName: string | null;
  placed: boolean;
  current: BuildView | null;
  next: BuildLevel | null;
  materialsOwned: Record<ProductId, number>;
}
interface BuildsData {
  levels: BuildLevel[];
  plots: PlotState[];
  accelerators: Record<AcceleratorKind, number>;
}

/** Aceleradores que servem para obra: os de construção e os universais. */
const FOR_BUILD: AcceleratorKind[] = ['construcao', 'universal'];

/** Hora atual que anda a cada segundo, para o relógio da obra. */
function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

/**
 * Obra no terreno do cidadão (aba Informações do "Meu terreno").
 * O servidor cobra, marca o prazo e aplica os aceleradores; a tela só mostra e pede.
 */
export function PlotBuild({
  cnp,
  mapBuilding,
  mapLevel,
  onChanged,
}: {
  cnp: string;
  /** O que o mapa mostra agora: se o servidor disser outra coisa, o mapa recarrega. */
  mapBuilding: boolean;
  mapLevel: number;
  onChanged: () => void;
}) {
  const explain = useExplain();
  const toast = useToast();
  const [data, setData] = useState<BuildsData | null>(null);
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<AcceleratorKind>('construcao');
  const [units, setUnits] = useState(1);

  const load = useCallback(() => {
    api<BuildsData>('/builds')
      .then(setData)
      .catch(() => {});
  }, []);
  useEffect(load, [load]);

  const plot = data?.plots.find((p) => p.cnp === cnp) ?? null;
  const current = plot?.current ?? null;
  const now = useNow(!!current);
  const left = current ? Math.max(0, new Date(current.finishAt).getTime() - now) / 1000 : 0;

  // Terminou enquanto a tela estava aberta: o servidor conclui ao recarregar.
  useEffect(() => {
    if (current && left <= 0) {
      const t = setTimeout(() => {
        load();
        onChanged();
      }, 1500);
      return () => clearTimeout(t);
    }
  }, [current, left, load, onChanged]);

  // A obra pode ter terminado depois que o mapa carregou: alinha o mapa ao servidor.
  // Roda só quando chegam dados novos do servidor (no máximo um recarregamento por leitura).
  const mapRef = useRef({ mapBuilding, mapLevel, onChanged });
  mapRef.current = { mapBuilding, mapLevel, onChanged };
  useEffect(() => {
    const m = mapRef.current;
    if (plot && (!!plot.current !== m.mapBuilding || plot.level !== m.mapLevel)) m.onChanged();
  }, [plot]);

  // Escolhe sozinho um tipo de acelerador com saldo.
  useEffect(() => {
    if (!data) return;
    if ((data.accelerators[kind] ?? 0) === 0) {
      const has = FOR_BUILD.find((k) => (data.accelerators[k] ?? 0) > 0);
      if (has) setKind(has);
    }
  }, [data, kind]);

  if (!data) return <Spinner />;
  if (!plot) return null;

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast(ok, 'ok');
      load();
      onChanged();
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const materials = Object.entries(plot.next?.materials ?? {}).map(([p, need]) => ({
    id: p,
    name: PRODUCTS[p as ProductId].name,
    unit: PRODUCTS[p as ProductId].unit,
    need,
    have: plot.materialsOwned?.[p as ProductId] ?? 0,
  }));
  const short = materials.filter((m) => m.have < m.need);

  const balance = data.accelerators[kind] ?? 0;
  const maxUnits = current ? Math.min(current.parcelsRoom, balance) : 0;
  const preview = current ? Math.floor((current.baseSeconds * Math.min(units, maxUnits)) / 15) : 0;

  return (
    <>
      <div className="between" style={{ alignItems: 'flex-start' }}>
        <button
          className="plain"
          onClick={() =>
            explain({
              icon: <Layers />,
              title: 'Nível do terreno',
              text: 'Cada obra concluída sobe um nível e muda a casa que aparece no mapa. A casa não soma nos índices nem na produção.',
            })
          }
        >
          <h2 className="title">{plot.level ? plot.levelName : 'Terreno vazio'}</h2>
          <span className="sm">
            Nível {plot.level} de {data.levels.length}
          </span>
        </button>
        <Thumb id="casas" size={72} />
      </div>
      {current ? (
        <Card title={`Obra: ${current.levelName}`}>
          <ProgressBar
            value={Math.max(0, current.baseSeconds - left)}
            max={current.baseSeconds}
            label={left > 0 ? `Faltam ${formatDuration(left)}` : 'Concluindo…'}
            right={new Date(current.finishAt).toLocaleString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            })}
          />
          <div className="sm" style={{ marginTop: 8 }}>
            Duração original {formatDuration(current.baseSeconds)}
            {current.reducedSeconds ? `, aceleradores tiraram ${formatDuration(current.reducedSeconds)}` : ''}
          </div>
          {current.parcelsRoom > 0 && left > 0 ? (
            <div className="stack" style={{ marginTop: 12 }}>
              <div className="row">
                <Gauge size={16} color="var(--gold)" />
                <span className="sm">
                  Acelerar: cada parcela tira 1/15 da duração original. Esta obra aceita mais{' '}
                  {current.parcelsRoom}.
                </span>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <select
                  className="input"
                  aria-label="Tipo de acelerador"
                  value={kind}
                  onChange={(e) => setKind(e.target.value as AcceleratorKind)}
                  style={{ flex: 1, minWidth: 0 }}
                >
                  {FOR_BUILD.map((k) => (
                    <option key={k} value={k}>
                      {ACCELERATOR_LABEL[k]} ({data.accelerators[k] ?? 0})
                    </option>
                  ))}
                </select>
                <select
                  className="input"
                  aria-label="Parcelas"
                  value={Math.min(units, Math.max(1, maxUnits))}
                  onChange={(e) => setUnits(Number(e.target.value))}
                  disabled={maxUnits === 0}
                  style={{ width: 140, flex: 'none' }}
                >
                  {Array.from({ length: Math.max(1, maxUnits) }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n} parcela{n > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <Button
                block
                variant="secondary"
                disabled={busy || maxUnits === 0}
                onClick={() =>
                  run(
                    () =>
                      api(`/builds/${current.id}/accelerate`, {
                        body: { kind, units: Math.min(units, maxUnits) },
                      }),
                    'Obra acelerada',
                  )
                }
              >
                {maxUnits === 0 ? 'Sem aceleradores deste tipo' : `Usar e tirar ${formatDuration(preview)}`}
              </Button>
            </div>
          ) : null}
        </Card>
      ) : plot.next ? (
        <Card>
          <h2 style={{ fontSize: 20 }}>Construir: {plot.next.name}</h2>
          <p className="sm" style={{ margin: '4px 0 0' }}>
            Muda a casa que todos veem no mapa. Não soma bônus de produção.
          </p>
          <div className="stats" style={{ margin: '12px 0' }}>
            <Stat
              icon={<Coins />}
              label="Preço da obra"
              value={money(plot.next.costCents)}
              text="Sai da sua carteira e vai para o Tesouro."
            />
            <Stat
              icon={<Clock />}
              label="Tempo de obra"
              value={formatDuration(plot.next.seconds)}
              text="Tempo real. Aceleradores de construção ou universais encurtam a obra."
            />
            {materials.map((m) => (
              <Stat
                key={m.id}
                icon={<Package />}
                label={m.name}
                value={`${m.have.toLocaleString('pt-BR')}/${m.need.toLocaleString('pt-BR')} ${m.unit}`}
                tone={m.have < m.need ? 'danger' : 'ok'}
                text="O que você tem e o que a obra pede. Sai do estoque das suas empresas: produza ou compre no Mercado."
              />
            ))}
          </div>
          {materials.length ? (
            <p className="sm" style={{ margin: '0 0 12px' }}>
              Casa e empresa usam o mesmo estoque. O que está anunciado à venda não conta.
            </p>
          ) : null}
          <ConfirmButton
            disabled={busy}
            info={{
              icon: <Hammer />,
              title: `Construir: ${plot.next.name}`,
              text: 'O valor vai para o Tesouro e os materiais saem das suas empresas. A obra não pode ser cancelada.',
              rows: [
                { icon: <Coins />, label: 'Preço', value: money(plot.next.costCents) },
                { icon: <Clock />, label: 'Tempo', value: formatDuration(plot.next.seconds) },
                ...materials.map((m) => ({
                  icon: <Package />,
                  label: m.name,
                  value: `${m.need.toLocaleString('pt-BR')} ${m.unit}`,
                })),
              ],
              blocked: short.length
                ? `Falta ${short.map((m) => m.name.toLowerCase()).join(' e ')} no estoque das suas empresas.`
                : null,
              action: {
                label: 'Começar obra',
                run: () => run(() => api('/builds', { body: { plotId: plot.plotId } }), 'Obra iniciada'),
              },
            }}
          >
            {short.length ? 'Faltam materiais' : 'Começar obra'}
          </ConfirmButton>
          {short.length ? (
            <Button block variant="secondary" onClick={() => navigate(`/recursos#${short[0]!.id}`)}>
              <ShoppingBasket size={20} /> Comprar recursos do dia
            </Button>
          ) : null}
        </Card>
      ) : (
        <div className="sm">Seu terreno está no nível máximo por enquanto.</div>
      )}
    </>
  );
}
