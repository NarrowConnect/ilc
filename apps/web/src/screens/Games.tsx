import { BookOpen, Building2, ChevronRight, Gamepad2, Landmark, Settings2, Trophy } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { api } from '../api';
import { money } from '../format';
import { navigate } from '../router';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Button, Card, Pill, Spinner } from '../ui';
import { MinigamePage, rewardSummary, type MinigameInfo } from './Minigame';
import './Minigame.css';

const BUILDING: Record<string, { name: string; icon: ReactNode }> = {
  escola: { name: 'Escola', icon: <BookOpen size={20} /> },
  ministerio: { name: 'Ministério', icon: <Building2 size={20} /> },
  museu: { name: 'Museu', icon: <Landmark size={20} /> },
};

/** Atalho para os mini jogos dos prédios do Mundo (os mesmos que abrem pelo popup do prédio). */
export function Games() {
  const { me } = useSession();
  const isAdmin = me?.user.roles.includes('admin') ?? false;
  const [games, setGames] = useState<MinigameInfo[] | null>(null);
  const [playing, setPlaying] = useState<MinigameInfo | null>(null);
  const [today, setToday] = useState<{ earnedCents: number; capCents: number } | null>(null);

  const load = () => {
    api<{ items: MinigameInfo[] }>('/minigames')
      .then((r) => setGames(r.items))
      .catch(() => setGames([]));
    api<{ earnedCents: number; capCents: number }>('/rewards/today')
      .then(setToday)
      .catch(() => setToday(null));
  };
  useEffect(load, []);

  return (
    <>
      <TopBar
        title="Jogos"
        subtitle="Mini jogos dos prédios do Mundo"
        right={
          isAdmin ? (
            <button
              className="iconbtn"
              aria-label="Conteúdo dos mini jogos"
              onClick={() => navigate('/admin/jogos')}
            >
              <Settings2 size={18} />
            </button>
          ) : undefined
        }
      />
      <main className="page">
        {today ? (
          <Card className="list">
            <div className="it">
              <div className="grow sm">Recompensas hoje</div>
              <span className="num">
                {money(today.earnedCents)} de {money(today.capCents)}
              </span>
            </div>
          </Card>
        ) : null}
        <Card className="list">
          <button className="it" style={{ width: '100%' }} onClick={() => navigate('/copa')}>
            <div className="ico g">
              <Trophy size={20} />
            </div>
            <div className="grow" style={{ textAlign: 'left' }}>
              <div className="h" style={{ fontSize: 16 }}>
                Copa Nacional de Inteligência
              </div>
              <div className="sm">Competição periódica, com pódio e Hall</div>
            </div>
            <ChevronRight size={18} color="var(--muted)" />
          </button>
        </Card>
        {!games ? <Spinner /> : null}
        {games?.map((g) => (
          <Card key={g.id}>
            <div className="row">
              <div className="ico g">{BUILDING[g.building]?.icon ?? <Gamepad2 size={20} />}</div>
              <div className="grow">
                <div className="h" style={{ fontSize: 16 }}>
                  {g.title}
                </div>
                <div className="sm">No prédio: {BUILDING[g.building]?.name ?? g.building}</div>
                <div className="sm">{rewardSummary(g)}</div>
              </div>
              {g.ready ? null : <Pill tone="muted">Sem conteúdo</Pill>}
            </div>
            <div className="mg-decide" style={{ marginTop: 12 }}>
              <Button variant="secondary" onClick={() => navigate('/mundo')}>
                Ver no Mundo
              </Button>
              <Button disabled={!g.ready} onClick={() => setPlaying(g)}>
                Jogar
              </Button>
            </div>
          </Card>
        ))}
      </main>
      {playing ? (
        <MinigamePage
          game={playing}
          onClose={() => {
            setPlaying(null);
            load();
          }}
        />
      ) : null}
    </>
  );
}
