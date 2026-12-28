import { arcade } from '@nd/shared';
import { Lock, Move, Play, Plus, RotateCcw, Shuffle, Sparkles, Star } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { api, ApiError } from '../api';
import { goalArt, goalName, hammerArt, HELP_NAMES } from '../arcade/feira-art';
import { money } from '../format';
import { Button, LoadFail, Sheet, Spinner } from '../ui';
import type { Finale } from '../ui/finale-rules';
import { ConfirmButton, useExplain } from '../ui/Hint';
import { Round } from '../ui/Round';
import './FeiraMap.css';

const { FEIRA_HELPS, FEIRA_PHASES, FEIRA_PLACES } = arcade;
const LAST = FEIRA_PHASES.length;
const PER_PLACE = LAST / FEIRA_PLACES.length;
const STEP = 86;
/** O caminho serpenteia: posição de cada fase, de 0 a 100 na largura. */
const SWAY = [50, 72, 82, 70, 48, 27, 17, 29];
const xOf = (n: number) => SWAY[(n - 1) % SWAY.length]!;

export interface FeiraMapInfo {
  open: number;
  round: number;
  phases: { phase: number; stars: number; points: number }[];
  helps: arcade.FeiraHelps;
  finished: boolean;
}
interface Rank {
  position: number;
  userId: string;
  nickname: string;
  hasAvatar: boolean;
  me: boolean;
}

/** O que cada obstáculo faz, contado na primeira fase em que ele aparece. */
const NEWS: Partial<Record<arcade.FeiraGoal['kind'] | 'net', string>> = {
  dust: 'Junte produtos em cima da poeira para limpar o chão. A clara tem duas camadas.',
  crate: 'Junte produtos ao lado do caixote para quebrar. Cada cinta de metal pede uma batida a mais.',
  parcel: 'Leve a encomenda até a última casa da coluna, juntando os produtos embaixo dela.',
  ants: 'Junte produtos ao lado das formigas. Se nenhuma sair na jogada, elas tomam mais uma casa.',
  net: 'Produto na rede não anda. Junte outros iguais a ele para soltar.',
};
const obstacles = (n: number) => {
  const map = FEIRA_PHASES[n - 1]!.map.join('');
  return (
    [
      ['dust', /[dD]/],
      ['crate', /[123]/],
      ['parcel', /e/],
      ['ants', /f/],
      ['net', /n/],
    ] as const
  ).flatMap(([k, r]) => (r.test(map) ? [k] : []));
};

export function Stars({ n, size = 15 }: { n: number; size?: number }) {
  return (
    <span className="fm-stars" role="img" aria-label={`${n} de 3 estrelas`}>
      {[1, 2, 3].map((k) => (
        <Star key={k} size={size} className={k <= n ? 'on' : ''} />
      ))}
    </span>
  );
}

/** Posição entre a pessoa e quem ela segue. */
export function FeiraRanking({ phase }: { phase: number }) {
  const [items, setItems] = useState<Rank[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    api<{ items: Rank[] }>(`/feira/phases/${phase}/ranking`)
      .then((r) => setItems(r.items))
      .catch(() => setFailed(true));
  }, [phase]);
  useEffect(load, [load]);
  if (failed) return <LoadFail retry={load} />;
  if (!items) return <Spinner quiet />;
  if (!items.length)
    return <p className="sm">Vença esta fase para ver sua posição entre as pessoas que você segue.</p>;
  return (
    <ol className="fm-rank" aria-label="Posição entre quem você segue">
      {items.slice(0, 20).map((r) => (
        <li key={r.userId} className={r.me ? 'me' : ''}>
          <b>{r.position}º</b>
          <Round p={r} size={34} />
          <span>{r.me ? 'Você' : r.nickname}</span>
        </li>
      ))}
      {items.length === 1 && items[0]!.me ? (
        <li className="sm">Quem você segue e vencer esta fase aparece aqui.</li>
      ) : null}
    </ol>
  );
}

/** Mapa das 40 fases da Feira Nacional (doc 55). */
export function FeiraMap({
  map,
  pick,
  onPick,
  busy,
  error,
  prizeCents,
  paidLeft,
  onStart,
  onChange,
}: {
  map: FeiraMapInfo;
  pick: number | null;
  onPick: (n: number | null) => void;
  busy: boolean;
  error: string | null;
  prizeCents: number;
  paidLeft: number | null;
  onStart: (phase: number) => void;
  onChange: (m: FeiraMapInfo) => void;
}) {
  const explain = useExplain();
  const here = useRef<HTMLButtonElement>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    here.current?.scrollIntoView?.({ block: 'center' });
  }, [map.open, map.round]);
  const won = new Map(map.phases.map((p) => [p.phase, p]));
  const total = map.phases.reduce((a, p) => a + p.stars, 0);
  const y = (n: number) => (LAST - n) * STEP + STEP * 0.75;
  const path = FEIRA_PHASES.map((_, i) => {
    const n = i + 1;
    if (n === 1) return `M${xOf(1)} ${y(1)}`;
    const mid = (y(n) + y(n - 1)) / 2;
    return `C${xOf(n - 1)} ${mid} ${xOf(n)} ${mid} ${xOf(n)} ${y(n)}`;
  }).join('');
  const restart = async () => {
    setFailed(null);
    try {
      onChange(await api<FeiraMapInfo>('/feira/restart', { body: {} }));
    } catch (e) {
      setFailed(e instanceof ApiError ? e.message : 'Não foi possível recomeçar');
      throw e;
    }
  };
  const phase = pick ? FEIRA_PHASES[pick - 1]! : null;
  const best = pick ? won.get(pick) : undefined;

  return (
    <>
      <div className="fm-top">
        <div>
          <Star size={20} fill="currentColor" className="gold" />
          <b>
            {total} de {LAST * 3}
          </b>
        </div>
        {FEIRA_HELPS.map((h, k) => (
          <button
            key={h}
            aria-label={`${HELP_NAMES[h].name}: ${map.helps[k]}`}
            onClick={() =>
              explain({
                icon:
                  k === 0 ? <img src={hammerArt()} alt="" width={30} /> : k === 1 ? <Plus /> : <Shuffle />,
                title: HELP_NAMES[h].name,
                text: `${HELP_NAMES[h].text} Você tem ${map.helps[k]}. Ganhe mais ao fazer 3 estrelas numa fase pela primeira vez e ao vencer as fases 5, 10, 15 e assim por diante. Cada ajuda vale uma vez por partida.`,
              })
            }
          >
            {k === 0 ? (
              <img src={hammerArt()} alt="" />
            ) : k === 1 ? (
              <Plus size={20} />
            ) : (
              <Shuffle size={19} />
            )}
            <b>{map.helps[k]}</b>
          </button>
        ))}
      </div>
      {map.round > 1 ? <p className="sm fm-round">Volta {map.round} no mapa</p> : null}
      {map.finished ? (
        <ConfirmButton
          info={{
            icon: <RotateCcw size={18} />,
            title: 'Recomeçar o mapa?',
            text: 'Você volta para a fase 1 e as estrelas desta volta são zeradas. Suas ajudas ficam com você, e dá para ganhar outras de novo.',
            action: { label: 'Recomeçar', run: restart },
          }}
        >
          Recomeçar o mapa
        </ConfirmButton>
      ) : null}
      {failed ? <div className="mg-error">{failed}</div> : null}

      <div className="fm-map" style={{ height: LAST * STEP + 30 }}>
        {FEIRA_PLACES.map((name, k) => (
          <section
            key={name}
            className={`fm-place p${k}`}
            style={{ top: (FEIRA_PLACES.length - 1 - k) * PER_PLACE * STEP, height: PER_PLACE * STEP }}
          >
            <h2>{name}</h2>
          </section>
        ))}
        <svg viewBox={`0 0 100 ${LAST * STEP + 30}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={path} />
        </svg>
        {FEIRA_PHASES.map((p, i) => {
          const img = p.goals.map(goalArt).find(Boolean);
          const n = i + 1;
          // Perto da divisa fica o nome do lugar.
          return img && n % 2 === 0 && n % PER_PLACE !== 2 ? (
            <div
              key={n}
              className="fm-stall"
              aria-hidden="true"
              style={{ left: `${xOf(n) > 50 ? 20 : 80}%`, top: y(n) }}
            >
              <img src={img} alt="" />
            </div>
          ) : null;
        })}
        {FEIRA_PHASES.map((_, i) => {
          const n = i + 1;
          const w = won.get(n);
          const locked = n > map.open;
          const current = n === map.open && !w;
          return (
            <button
              key={n}
              ref={n === map.open ? here : undefined}
              className={`fm-node ${w ? 'won' : ''} ${current ? 'now' : ''} ${locked ? 'shut' : ''}`}
              style={{ left: `${xOf(n)}%`, top: y(n) } as CSSProperties}
              aria-label={
                locked ? `Fase ${n}, fechada` : `Fase ${n}${w ? `, ${w.stars} de 3 estrelas` : ', aberta'}`
              }
              onClick={() =>
                locked
                  ? explain({
                      icon: <Lock />,
                      title: `Fase ${n}`,
                      text: `Vença a fase ${n - 1} para abrir esta.`,
                    })
                  : onPick(n)
              }
            >
              {locked ? <Lock size={17} /> : n}
              {w ? <Stars n={w.stars} /> : null}
            </button>
          );
        })}
      </div>

      <Sheet open={!!phase} onClose={() => onPick(null)} title={pick ? `Fase ${pick}` : ''} tall>
        {phase && pick ? (
          <div className="fm-phase">
            <div className="between">
              <span className="fm-moves">
                <Move size={19} /> {phase.moves} jogadas
              </span>
              <Stars n={best?.stars ?? 0} size={26} />
            </div>
            <ul className="fm-goals">
              {phase.goals.map((g, i) => {
                const img = goalArt(g);
                return (
                  <li key={i}>
                    {img ? (
                      <img src={img} alt="" />
                    ) : g.kind === 'points' ? (
                      <Star size={34} fill="currentColor" className="gold" />
                    ) : (
                      <span className="fm-dust">
                        <Sparkles size={26} />
                      </span>
                    )}
                    <b>{g.n.toLocaleString('pt-BR')}</b>
                    <span>{goalName(g)}</span>
                  </li>
                );
              })}
            </ul>
            {obstacles(pick).map((k) => (
              <p key={k} className="fm-tip">
                {NEWS[k]}
              </p>
            ))}
            {best ? (
              <p className="muted">
                Seu recorde: {best.points.toLocaleString('pt-BR')} pontos.
                {best.stars < 3
                  ? ` ${best.stars + 1} estrelas com ${phase.stars[best.stars - 1]!.toLocaleString('pt-BR')}.`
                  : ''}
              </p>
            ) : null}
            <FeiraRanking key={pick} phase={pick} />
            {error ? <div className="mg-error">{error}</div> : null}
            <div className="sheet-foot">
              <p className="sm">
                {paidLeft === 0
                  ? 'As partidas com prêmio de hoje já valeram; agora é treino.'
                  : `Vencer vale até ${money(prizeCents)}.${paidLeft ? ` Partidas com prêmio hoje: ${paidLeft}.` : ''}`}
              </p>
              <Button block disabled={busy} onClick={() => onStart(pick)}>
                <Play size={18} /> {busy ? 'Preparando…' : 'Jogar'}
              </Button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}

/** Fim de uma partida da Feira: as estrelas vêm dos pontos, e vencer é sempre a nota cheia. */
export function feiraFinale(d: Record<string, number>, score: number, before: FeiraMapInfo | null): Finale {
  const stars = d.stars as Finale['stars'];
  const old = before?.phases.find((p) => p.phase === d.phase);
  const goal = FEIRA_PHASES[d.phase! - 1]!.stars[stars - 1];
  const record = stars > 0 && !!old && d.points! > old.points;
  const levelUp = stars > 0 && !old && d.phase! < LAST;
  return {
    stars,
    title: !stars
      ? score >= 40
        ? 'Foi por pouco'
        : 'Valeu o treino'
      : d.phase === LAST && !old
        ? 'Você venceu a Grande Feira!'
        : ['Conseguiu!', 'Muito bem!', 'Excelente!'][stars - 1]!,
    next:
      stars && goal
        ? `Faltam ${(goal - d.points!).toLocaleString('pt-BR')} pontos para ${stars + 1} estrelas`
        : null,
    record,
    levelUp,
    party: stars === 3 || (stars > 0 && d.phase === LAST) ? 'grande' : levelUp || record ? 'pequeno' : null,
  };
}

/** Ajudas que esta partida rendeu, em palavras. */
export function feiraGifts(d: Record<string, number>, before: FeiraMapInfo | null): string[] {
  if (!d.stars || !before) return [];
  const old = before.phases.find((p) => p.phase === d.phase)?.stars ?? 0;
  return arcade
    .feiraGift(d.phase!, old, d.stars)
    .flatMap((n, i) => (n ? [`+${n} ${HELP_NAMES[FEIRA_HELPS[i]!].name}`] : []));
}
