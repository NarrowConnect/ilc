import { ChevronRight, Lock, Settings2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { money } from '../format';
import { navigate } from '../router';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Button, Spinner } from '../ui';
import { Art, GameThumb } from '../ui/Art';
import { MINIGAME_ART, MinigamePage, rewardSummary, type MinigameInfo } from './Minigame';
import './Minigame.css';

/** Atalho para os mini jogos dos prédios do Mundo (os mesmos que abrem pelo popup do prédio). */
export function Games() {
  const { me } = useSession();
  const isAdmin = me?.user.roles.includes('admin') ?? false;
  const [games, setGames] = useState<MinigameInfo[] | null>(null);
  const [playing, setPlaying] = useState<MinigameInfo | null>(null);
  const [today, setToday] = useState<{ earnedCents: number; capCents: number } | null>(null);

  const load = () => {
    api<{ items: MinigameInfo[] }>('/minigames')
      .then((r) => {
        setGames(r.items);
        // Atalho de outras telas: /jogos#campo já abre o jogo.
        const g = r.items.find((x) => `#${x.id}` === location.hash);
        if (g?.ready && !g.locked) setPlaying((p) => p ?? g);
      })
      .catch(() => setGames([]));
    api<{ earnedCents: number; capCents: number }>('/rewards/today')
      .then(setToday)
      .catch(() => setToday(null));
  };
  useEffect(load, []);

  // Os de carreira que a pessoa pode jogar vêm antes; os fechados ficam no fim, com cadeado.
  const [first, ...open] = (games ?? []).filter((g) => !g.career);
  const mine = (games ?? []).filter((g) => g.career && !g.locked);
  const shut = (games ?? []).filter((g) => g.locked);
  const rest = [...mine, ...open, ...shut];
  return (
    <>
      <TopBar
        title="Jogos"
        right={
          isAdmin ? (
            <button
              className="iconbtn"
              aria-label="Conteúdo dos mini jogos"
              onClick={() => navigate('/admin/jogos')}
            >
              <Settings2 size={22} />
            </button>
          ) : undefined
        }
      />
      <main className="page">
        {today ? (
          <p className="sm num" style={{ margin: 0 }}>
            {money(today.earnedCents)} ganhos hoje, de até {money(today.capCents)}
          </p>
        ) : null}
        {!games ? <Spinner /> : null}
        {first ? (
          <section className="card">
            <Art id={MINIGAME_ART[first.id]} height={180} />
            <div className="between">
              <div>
                <h2 style={{ fontSize: 20 }}>{first.title}</h2>
                <div className="sm">{first.ready ? rewardSummary(first) : 'Sem conteúdo'}</div>
              </div>
              <Button disabled={!first.ready} onClick={() => setPlaying(first)}>
                Jogar
              </Button>
            </div>
          </section>
        ) : null}
        <div className="list">
          {rest.map((g) => (
            <button
              key={g.id}
              className="it"
              disabled={!g.ready}
              onClick={() => (g.locked ? navigate('/carreiras') : setPlaying(g))}
            >
              <GameThumb id={g.id} size={72} />
              <span className="grow">
                <span className="h">{g.title}</span>
                <span className="sm" style={{ display: 'block' }}>
                  {g.ready ? rewardSummary(g) : 'Sem conteúdo'}
                </span>
              </span>
              {g.locked ? (
                <Lock size={17} color="var(--muted)" />
              ) : (
                <ChevronRight size={18} color="var(--muted)" />
              )}
            </button>
          ))}
          <button className="it" onClick={() => navigate('/infiltrados')}>
            <GameThumb id="infiltrados" size={72} />
            <span className="grow">
              <span className="h">Infiltrados</span>
              <span className="sm" style={{ display: 'block' }}>
                Partida em grupo, de 5 a 10 pessoas
              </span>
            </span>
            <ChevronRight size={18} color="var(--muted)" />
          </button>
          <button className="it" onClick={() => navigate('/copa')}>
            <GameThumb id="copa" size={72} />
            <span className="grow">
              <span className="h">Copa de Inteligência</span>
              <span className="sm" style={{ display: 'block' }}>
                Prova nacional, com pódio
              </span>
            </span>
            <ChevronRight size={18} color="var(--muted)" />
          </button>
        </div>
      </main>
      {playing ? (
        <MinigamePage
          game={playing}
          onClose={() => {
            setPlaying(null);
            if (location.hash) navigate('/jogos');
            load();
          }}
        />
      ) : null}
    </>
  );
}
