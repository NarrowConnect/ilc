import { companyGoals, goalText, nearestGoals, type AchievementView } from '@nd/shared';
import { Share2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useSession } from '../session';
import { buzz, play } from '../sound';
import { ProgressBar, Sheet, Spinner } from '../ui';
import { celebrate } from '../ui/celebrate';
import { ConfirmButton } from '../ui/Hint';
import { MedalIcon } from '../ui/MedalIcon';
import { newGoals } from './goals-rules';
import { MedalTile, useMedalInfo } from './MedalTile';

/**
 * Metas da empresa (doc 47, seção 3.1): as medalhas que vêm das empresas da pessoa. O servidor mede;
 * o aparelho só lembra quais já foram comemoradas.
 */
export interface Goals {
  items: AchievementView[] | null;
  /** Conquistadas desde a última vez que a janela foi aberta neste aparelho. */
  fresh: AchievementView[];
  load: () => void;
  /** Marca as conquistadas como vistas. */
  see: () => void;
}

/** `version` muda a cada recarga da empresa: uma venda ou um ciclo pode ter completado uma meta. */
export function useGoals(mine: boolean, version: unknown): Goals {
  const { me } = useSession();
  const key = `nd.goals.seen.${me?.user.id ?? ''}`;
  const [items, setItems] = useState<AchievementView[] | null>(null);
  const [fresh, setFresh] = useState<AchievementView[]>([]);
  const save = useCallback(
    (list: AchievementView[]) => {
      try {
        localStorage.setItem(key, JSON.stringify(list.filter((m) => m.earned).map((m) => m.id)));
      } catch {
        /* sem armazenamento: a comemoração só não aparece */
      }
    },
    [key],
  );
  const load = useCallback(() => {
    api<{ items: AchievementView[] }>('/medals')
      .then((r) => {
        const list = companyGoals(r.items);
        let seen: string | null = null;
        try {
          seen = localStorage.getItem(key);
        } catch {
          /* idem */
        }
        // Primeira visita: o que já estava conquistado não é novidade.
        if (seen === null) save(list);
        setItems(list);
        setFresh(newGoals(list, seen));
      })
      .catch(() => {});
  }, [key, save]);
  useEffect(() => {
    if (mine && version) load();
  }, [mine, version, load]);
  const see = useCallback(() => {
    if (items) save(items);
    setFresh([]);
  }, [items, save]);
  return { items, fresh, load, see };
}

export function GoalsSheet({ open, goals, onClose }: { open: boolean; goals: Goals; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Metas da empresa" tall>
      {goals.items ? <Body items={goals.items} goals={goals} /> : <Loading load={goals.load} />}
    </Sheet>
  );
}

function Loading({ load }: { load: () => void }) {
  // Se a primeira leitura falhou, abrir a janela tenta de novo.
  useEffect(load, [load]);
  return <Spinner retry={load} />;
}

function Body({ items, goals }: { items: AchievementView[]; goals: Goals }) {
  const info = useMedalInfo();
  // A novidade fica na tela até a janela fechar, mesmo já marcada como vista.
  const [won] = useState(goals.fresh);
  const { see } = goals;
  const party = won.length > 0;
  useEffect(() => {
    if (!party) return;
    see();
    const t = setTimeout(() => {
      celebrate('grande');
      play('conquista');
      buzz([20, 60, 40]);
    }, 250);
    return () => clearTimeout(t);
    // Uma vez por abertura da janela.
  }, []);
  const hero = won[0];
  const near = nearestGoals(items, 4);
  return (
    <div className="goals">
      {hero ? (
        <section className="goals-won">
          <span className="hint-ico won">
            <MedalIcon id={hero.icon} />
          </span>
          <h2>{hero.name}</h2>
          <p className="sm">
            {won.length > 1
              ? `Medalha nova, e mais ${won.length - 1} na lista abaixo.`
              : 'Você conquistou esta medalha.'}
          </p>
          <ConfirmButton info={{ ...info(hero), icon: <Share2 /> }}>Mostrar no Feed</ConfirmButton>
        </section>
      ) : null}
      {near.length ? (
        <section>
          <h3 className="h">Mais próximas</h3>
          {near.map((m) => (
            <div className="goals-row" key={m.id}>
              <span>
                <MedalIcon id={m.icon} />
              </span>
              <div className="grow">
                <ProgressBar label={<b>{m.name}</b>} right={goalText(m)} value={m.have} max={m.goal} />
              </div>
            </div>
          ))}
        </section>
      ) : null}
      <section>
        <h3 className="h">
          Todas, {items.filter((m) => m.earned).length} de {items.length}
        </h3>
        <div className="medal-grid">
          {items.map((m) => (
            <MedalTile key={m.id} m={m} />
          ))}
        </div>
      </section>
      <p className="sm">Só reconhecimento: não pagam Đ. Contam todas as suas empresas, até as encerradas.</p>
    </div>
  );
}
