import { FURNITURE, IMPORTS, type FurnitureId, type OrnamentId } from '@nd/shared';
import { Armchair, Factory, MapPin, Package, Ship } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../api';
import { navigate } from '../router';
import { TopBar } from '../shell';
import { play } from '../sound';
import { Button, Card, LoadFail, Spinner, useToast } from '../ui';
import { ConfirmButton } from '../ui/Hint';
import { kindThumbs } from '../world/thumbs';
import { num, Pic, PlaceField, type PlotSpot } from './port-parts';
import './Town.css';
import './Port.css';

interface Data {
  furniture: { id: FurnitureId; qty: number }[];
  mine: { id: OrnamentId; plotId: string | null }[];
  companies: { id: string; name: string; moveis: number }[];
  plots: PlotSpot[];
}

/** Enfeites do terreno (doc 53, etapa 8): os montados com móveis da empresa e os que vieram de navio. */
export default function Ornaments() {
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const pics = useMemo(() => kindThumbs([...FURNITURE, ...IMPORTS].map((i) => `enfeite:${i.id}`)), []);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await api<Data>('/ornaments'));
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => void load(), [load]);
  const act = async (path: string, body: unknown, ok: string, sound?: 'moeda') => {
    setBusy(true);
    try {
      await api(path, { body });
      toast(ok, 'ok');
      if (sound) play(sound);
      await load();
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
      void load();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const body = () => {
    if (!data) return failed ? <LoadFail retry={() => void load()} /> : <Spinner retry={() => void load()} />;
    const owned = (id: OrnamentId) => data.mine.find((m) => m.id === id);
    const place = (id: OrnamentId) => (
      <PlaceField
        plotId={owned(id)!.plotId}
        plots={data.plots}
        busy={busy}
        onPlace={(plotId) =>
          void act(`/ornaments/${id}/place`, { plotId }, plotId ? 'Enfeite no lugar' : 'Enfeite guardado')
        }
      />
    );
    // Os móveis saem da empresa que tem mais.
    const firm = [...data.companies].sort((a, b) => b.moveis - a.moveis)[0];
    const have = firm?.moveis ?? 0;
    const foreign = IMPORTS.filter((i) => owned(i.id));
    return (
      <>
        <p className="muted" style={{ margin: 0 }}>
          Monte enfeites com os móveis da sua empresa. Todo mundo vê no mapa, e cada terreno mostra um por
          vez.
        </p>
        {firm ? null : (
          <Card title="Você ainda não tem empresa">
            <p className="sm" style={{ margin: '0 0 12px' }}>
              Os móveis saem do estoque de uma empresa sua. A marcenaria faz.
            </p>
            <Button block onClick={() => navigate('/mundo')}>
              <Factory size={20} /> Ir ao Mundo
            </Button>
          </Card>
        )}
        <div className="stack" style={{ gap: 18 }}>
          {FURNITURE.map((f) => {
            const qty = data.furniture.find((x) => x.id === f.id)!.qty;
            return (
              <section key={f.id} className="port-item">
                <div className="port-row">
                  <Pic src={pics[`enfeite:${f.id}`]} />
                  <div className="grow">
                    <div className="h">{f.name}</div>
                    <div className="sm">{f.about}</div>
                  </div>
                </div>
                {owned(f.id) ? (
                  place(f.id)
                ) : firm ? (
                  <ConfirmButton
                    variant="secondary"
                    disabled={busy}
                    info={{
                      icon: <Armchair />,
                      title: `Montar ${f.name.toLowerCase()}`,
                      text: 'O enfeite é seu para sempre. Você escolhe em qual terreno ele fica e pode mudar quando quiser.',
                      rows: [
                        { icon: <Package />, label: 'Usa', value: `${num(qty)} móveis` },
                        { icon: <Factory />, label: firm.name, value: `${num(have)} no estoque` },
                      ],
                      blocked:
                        have < qty
                          ? `Faltam ${num(qty - have)} móveis. A marcenaria faz, e um pouco chega todo dia nos recursos.`
                          : null,
                      action: {
                        label: 'Montar',
                        run: () =>
                          act(
                            `/ornaments/${f.id}/make`,
                            { companyId: firm.id },
                            `${f.name}: agora escolha o lugar`,
                            'moeda',
                          ),
                      },
                    }}
                  >
                    Montar com {num(qty)} móveis
                  </ConfirmButton>
                ) : null}
              </section>
            );
          })}
        </div>
        {foreign.length ? (
          <>
            <h2 style={{ fontSize: 18, margin: 0 }}>Vieram de navio</h2>
            <div className="stack" style={{ gap: 18 }}>
              {foreign.map((i) => (
                <section key={i.id} className="port-item">
                  <div className="port-row">
                    <Pic src={pics[`enfeite:${i.id}`]} />
                    <div className="h grow">{i.name}</div>
                  </div>
                  {place(i.id)}
                </section>
              ))}
            </div>
          </>
        ) : null}
        <Button block variant="secondary" onClick={() => navigate('/porto#enfeites')}>
          <Ship size={18} /> Enfeites de fora, no porto
        </Button>
        <Button block variant="secondary" onClick={() => navigate('/mundo')}>
          <MapPin size={18} /> Ver no mapa
        </Button>
      </>
    );
  };
  return (
    <>
      <TopBar title="Enfeites" back />
      <main className="page">{body()}</main>
    </>
  );
}
