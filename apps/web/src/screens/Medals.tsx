import { ACHIEVEMENT_AREAS, type AchievementView } from '@nd/shared';
import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { navigate } from '../router';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { ProgressBar, Spinner } from '../ui';
import { Act } from '../ui/Hint';
import { MedalTile } from './MedalTile';

/** Medalhas da pessoa (doc 34, etapa 5): o que conquistou, o que falta e mostrar no Feed. */
export function Medals() {
  const { me } = useSession();
  const [items, setItems] = useState<AchievementView[] | null>(null);
  useEffect(() => {
    api<{ items: AchievementView[] }>('/medals')
      .then((r) => setItems(r.items))
      .catch(() => {});
  }, []);
  const visible = !!me?.profile?.privacy.showMerits;
  const earned = items?.filter((m) => m.earned).length ?? 0;
  return (
    <>
      <TopBar
        title="Medalhas"
        back
        right={
          <Act
            className="iconbtn"
            info={{
              icon: visible ? <Eye /> : <EyeOff />,
              title: visible ? 'Visíveis no seu perfil' : 'Só você vê',
              text: visible
                ? 'Outros cidadãos veem as medalhas que você conquistou no seu perfil público.'
                : 'Para mostrar no seu perfil público, ligue “Condecorações e títulos” em Perfil.',
              action: { label: 'Abrir Perfil', run: () => navigate('/perfil') },
            }}
          >
            {visible ? <Eye size={22} /> : <EyeOff size={22} />}
          </Act>
        }
      />
      <main className="page">
        {!items ? (
          <Spinner />
        ) : (
          <>
            <ProgressBar
              value={earned}
              max={Math.max(1, items.length)}
              label="Conquistadas"
              right={`${earned} de ${items.length}`}
            />
            {ACHIEVEMENT_AREAS.map((a) => (
              <section key={a.id}>
                <div className="between" style={{ marginBottom: 14 }}>
                  <h2 style={{ fontSize: 18 }}>{a.name}</h2>
                  <span className="sm">
                    {items.filter((m) => m.area === a.id && m.earned).length} de{' '}
                    {items.filter((m) => m.area === a.id).length}
                  </span>
                </div>
                <div className="medal-grid">
                  {items
                    .filter((m) => m.area === a.id)
                    .map((m) => (
                      <MedalTile key={m.id} m={m} />
                    ))}
                </div>
              </section>
            ))}
          </>
        )}
      </main>
    </>
  );
}
