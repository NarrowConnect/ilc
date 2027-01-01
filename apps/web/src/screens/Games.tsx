import { Lock, Settings2, Zap } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '../api';
import { money } from '../format';
import { navigate, takeHash } from '../router';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Button, Spinner } from '../ui';
import { useExplain } from '../ui/Hint';
import { Art, GameThumb } from '../ui/Art';
import { MINIGAME_ART, MinigamePage, rewardSummary, type MinigameInfo } from './Minigame';
import './Minigame.css';

/** Uma partida agora ainda rende Đ, acelerador ou XP. */
export const worthToday = (g: MinigameInfo) => g.ready && g.paidLeft !== 0 && g.ownCapLeftCents !== 0;

/** O prêmio da próxima partida, curto, por cima da miniatura. */
export function Prize({ g }: { g: MinigameInfo }) {
  if (g.xp !== undefined) return <>{g.xp} XP</>;
  if (g.rewardKind === 'aceleradores')
    return (
      <>
        <Zap size={13} /> {g.rounds}
      </>
    );
  const cents = g.rewardKind === 'democratas_por_acerto' ? g.perHitCents * g.rounds : g.baseRewardCents;
  return <>Đ {(cents / 100).toLocaleString('pt-BR')}</>;
}

function Tile({
  id,
  title,
  about,
  note,
  badge,
  dim,
  disabled,
  onClick,
}: {
  id: string;
  title: string;
  about: string;
  note?: string;
  badge?: ReactNode;
  dim?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={`game-tile ${dim ? 'dim' : ''}`}
      aria-label={`${title}. ${about}`}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="game-pic">
        <GameThumb id={id} />
        {badge ? <span className="game-badge num">{badge}</span> : null}
      </span>
      <span className="h">{title}</span>
      {note ? <span className="sm">{note}</span> : null}
    </button>
  );
}

function Group({ title, children }: { title: string; children: ReactNode[] }) {
  if (!children.length) return null;
  return (
    <section className="game-group">
      <h2 className="sec">{title}</h2>
      <div className="game-grid">{children}</div>
    </section>
  );
}

/** Atalho para os mini jogos dos prédios do Mundo (os mesmos que abrem pelo popup do prédio). */
export function Games() {
  const { me } = useSession();
  const isAdmin = me?.user.roles.includes('admin') ?? false;
  const explain = useExplain();
  const [games, setGames] = useState<MinigameInfo[] | null>(null);
  const [playing, setPlaying] = useState<MinigameInfo | null>(null);
  const [today, setToday] = useState<{ earnedCents: number; capCents: number } | null>(null);

  // Atalho de outras telas: /jogos#campo já abre o jogo. Vale uma vez só, senão fechar o jogo o reabre.
  const asked = useRef('');

  const load = () => {
    asked.current ||= takeHash();
    api<{ items: MinigameInfo[] }>('/minigames')
      .then((r) => {
        setGames(r.items);
        const g = r.items.find((x) => x.id === asked.current);
        asked.current = '';
        if (g?.ready && !g.locked) setPlaying((p) => p ?? g);
      })
      .catch(() => {});
    api<{ earnedCents: number; capCents: number }>('/rewards/today')
      .then(setToday)
      .catch(() => setToday(null));
  };
  useEffect(load, []);

  const all = games ?? [];
  // Cada jogo aparece uma vez só, no grupo que diz por que abrir agora.
  const pays = all.filter((g) => !g.locked && worthToday(g));
  const [first, ...worth] = pays;
  const train = all.filter((g) => !g.locked && !worthToday(g));
  const shut = all.filter((g) => g.locked).sort((a, b) => a.career!.name.localeCompare(b.career!.name));
  const tile = (g: MinigameInfo) => (
    <Tile
      key={g.id}
      id={g.id}
      title={g.title}
      about={g.ready ? rewardSummary(g) : 'Sem conteúdo'}
      note={g.locked ? g.career!.name : g.level ? `${g.phases ? 'Fase' : 'Nível'} ${g.level}` : undefined}
      badge={g.locked ? <Lock size={14} /> : worthToday(g) ? <Prize g={g} /> : undefined}
      dim={g.locked}
      disabled={!g.ready}
      onClick={() =>
        g.locked
          ? explain({
              icon: <Lock />,
              title: g.title,
              text: `Este jogo é da carreira ${g.career!.name}. Entre nela com uma prova curta para jogar. Você continua nas carreiras que já tem.`,
              action: { label: 'Ver carreiras', run: () => navigate('/carreiras') },
            })
          : setPlaying(g)
      }
    />
  );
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
            <Art id={MINIGAME_ART[first.id]} height={150} />
            <div className="between">
              <div>
                <h2 style={{ fontSize: 20 }}>{first.title}</h2>
                <div className="sm">{rewardSummary(first)}</div>
              </div>
              <Button onClick={() => setPlaying(first)}>Jogar</Button>
            </div>
          </section>
        ) : null}
        <Group title="Valem prêmio hoje">{worth.map(tile)}</Group>
        {games ? (
          <Group title="Em grupo">
            <Tile
              id="infiltrados"
              title="Infiltrados"
              about="Partida em grupo"
              note="5 a 10 pessoas"
              onClick={() => navigate('/infiltrados')}
            />
            <Tile
              id="copa"
              title="Copa de Inteligência"
              about="Prova nacional, com pódio"
              note="Prova nacional"
              onClick={() => navigate('/copa')}
            />
          </Group>
        ) : null}
        <Group title="Para treinar">{train.map(tile)}</Group>
        <Group title="De outras carreiras">{shut.map(tile)}</Group>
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
