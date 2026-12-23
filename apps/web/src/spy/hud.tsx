import {
  clueText,
  SEAT_COLORS,
  SPY_BELL,
  SPY_DOORS,
  SPY_HALLS,
  SPY_MAP_H,
  SPY_MAP_W,
  SPY_PANELS,
  spyRoomAt,
  SPY_ROOMS,
  spyTask,
  type SpyClue,
  type SpyPoint,
  type SpySabotage,
  type SpyPrizeNote,
  type SpyView,
} from '@nd/shared';
import { DoorClosed, Eye, Gavel, Lightbulb, Shield, Siren, Zap } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { money } from '../format';
import { Button, Sheet } from '../ui';
import type { RoomState } from './connection';
import { Seat } from './Meeting';
import { tap } from './tap';

/** Segundos que faltam, contados a partir de quando o servidor avisou. */
export function useLeft(left: number, at: number) {
  const calc = () => Math.max(0, Math.ceil((left - (performance.now() - at)) / 1000));
  const [s, setS] = useState(calc);
  useEffect(() => {
    setS(calc());
    const t = setInterval(() => setS(calc()), 250);
    return () => clearInterval(t);
  }, [left, at]);
  return s;
}
export function Clock({ left, at }: { left: number; at: number }) {
  const s = useLeft(left, at);
  return (
    <strong className={`mt-clock ${s <= 10 ? 'late' : ''}`} role="timer">
      {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}
    </strong>
  );
}

/** Botão redondo de ação. Com espera, mostra quantos segundos faltam. */
export function RoundAction({
  icon,
  label,
  wait = 0,
  at,
  tone,
  disabled,
  onPress,
}: {
  icon: ReactNode;
  label: string;
  wait?: number;
  at: number;
  tone?: 'main' | 'arrest';
  disabled?: boolean;
  onPress: () => void;
}) {
  const s = useLeft(wait, at);
  return (
    <button className={`ma ${tone ?? ''}`} disabled={disabled || s > 0} {...tap(onPress)}>
      <i>{s > 0 ? s : icon}</i>
      <span>{label}</span>
    </button>
  );
}

const WHY = {
  tarefas: 'Todas as tarefas foram feitas.',
  afastados: 'Todos os infiltrados foram afastados.',
  maioria: 'Os infiltrados tomaram o Arquivo.',
  tempo: 'O tempo acabou antes das tarefas.',
  alarme: 'Ninguém desligou o alarme a tempo.',
  abandono: 'Gente demais saiu da partida.',
} as const;
const NOTE: Record<SpyPrizeNote, string> = {
  teste: 'Partida com jogador de teste não dá prêmio.',
  poucos: 'Partida com menos de 5 pessoas não dá prêmio.',
  curta: 'A partida foi curta demais para dar prêmio.',
  parado: 'Você não participou da partida, então não há prêmio.',
  repetido: 'Você já jogou muitas vezes hoje com este grupo. Com gente nova, volta a valer.',
  limite: 'Você chegou ao limite de prêmio.',
  falha: 'Não foi possível registrar o prêmio agora.',
};

/** Papel, resultado da votação e fim: um cartão no meio da tela. */
export function StageCard({ room, view, onLobby }: { room: RoomState; view: SpyView; onLobby?: () => void }) {
  const spy = view.role === 'infiltrado';
  const name = (s: number) => room.players.find((p) => p.seat === s)?.nickname ?? `Pessoa ${s}`;
  if (view.stage === 'papel')
    return (
      <section className={`mc ${spy ? 'spy' : ''}`} role="status">
        {spy ? <Eye size={44} /> : <Shield size={44} />}
        <h2>{spy ? 'Você é infiltrado' : 'Você é guarda'}</h2>
        <p>
          {spy
            ? `Prenda os guardas sem ser visto${room.rules.sabotage ? ', sabote o prédio' : ''} e finja fazer tarefas.`
            : 'Faça suas tarefas e descubra quem é infiltrado.'}
        </p>
        {view.mates.length ? <p>Com você: {view.mates.map(name).join(' e ')}</p> : null}
      </section>
    );
  if (view.stage === 'resultado' && view.result) {
    const r = view.result;
    return (
      <section className="mc" role="status">
        <Gavel size={36} />
        <h2>
          {r.seat ? `${name(r.seat)} foi afastado da ronda` : r.tie ? 'Empate: ninguém sai' : 'Ninguém sai'}
        </h2>
        {r.seat ? <p>{r.wasSpy ? 'Era infiltrado.' : 'Não era infiltrado.'}</p> : null}
        <div className="mc-votes">
          {r.counts.map(([s, n]) => (
            <span key={s}>
              {s ? <Seat n={s} /> : 'Branco'} {n}
            </span>
          ))}
        </div>
      </section>
    );
  }
  if (view.stage === 'fim' && view.end) {
    const e = view.end;
    const p = view.prize;
    return (
      <section className={`mc ${e.winner === view.role ? 'won' : ''}`} role="status">
        <h2>{e.winner === view.role ? 'Seu lado venceu' : 'Seu lado perdeu'}</h2>
        <p>{WHY[e.why]}</p>
        <div className="mc-votes">
          <span>{e.spies.length > 1 ? 'Infiltrados' : 'Infiltrado'}</span>
          {e.spies.map((s) => (
            <span key={s.seat}>
              <Seat n={s.seat} /> {s.nickname}
            </span>
          ))}
        </div>
        {p && (p.accelerators || p.cents) ? (
          <div className="mc-prize">
            {p.accelerators ? (
              <span>
                <Zap size={20} /> {p.accelerators}{' '}
                {p.accelerators > 1 ? 'aceleradores universais' : 'acelerador universal'}
              </span>
            ) : null}
            {p.cents ? <span>{money(p.cents)}</span> : null}
          </div>
        ) : null}
        {!p ? (
          <p className="sm">Registrando o prêmio…</p>
        ) : p.note ? (
          <p className="sm">{NOTE[p.note]}</p>
        ) : null}
        {onLobby ? (
          <Button onClick={onLobby}>Voltar à sala de espera</Button>
        ) : (
          <p className="sm">Todos voltam à sala de espera em instantes.</p>
        )}
      </section>
    );
  }
  return null;
}

/** Planta do Arquivo com a pessoa e as tarefas dela. */
export function MapSheet({
  open,
  onClose,
  me,
  seat,
  tasks,
  panels,
  clues,
  name,
}: {
  open: boolean;
  onClose: () => void;
  me: SpyPoint;
  seat: number;
  tasks: SpyView['tasks'];
  /** Consertos que faltam. */
  panels: string[];
  clues: SpyClue[];
  name: (seat: number) => string;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Mapa e tarefas">
      <div className="mm">
        <svg viewBox={`0 0 ${SPY_MAP_W} ${SPY_MAP_H}`} role="img" aria-label="Planta do Arquivo">
          {[...SPY_HALLS, ...SPY_DOORS].map((r, i) => (
            <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill="#4a5266" />
          ))}
          {SPY_ROOMS.map((r) => (
            <g key={r.id}>
              <rect x={r.x} y={r.y} width={r.w} height={r.h} fill={r.floor} />
              <text x={r.x + r.w / 2} y={r.y + 1.3}>
                {r.name}
              </text>
            </g>
          ))}
          <circle cx={SPY_BELL.x} cy={SPY_BELL.y} r={0.5} fill="#f2f4f7" />
          {tasks
            .filter((t) => !t.done)
            .map((t) => (
              <circle
                key={t.id}
                cx={spyTask(t.id)!.x}
                cy={spyTask(t.id)!.y}
                r={0.75}
                fill="#e5bc4b"
                stroke="#0b1018"
                strokeWidth={0.2}
              />
            ))}
          {panels.map((id) => {
            const p = spyTask(id)!;
            return (
              <circle key={id} cx={p.x} cy={p.y} r={1} fill="#ff5a5f" stroke="#fff" strokeWidth={0.25} />
            );
          })}
          <circle cx={me.x} cy={me.y} r={0.8} fill={SEAT_COLORS[seat - 1]} stroke="#fff" strokeWidth={0.3} />
        </svg>
        <div>
          <ul>
            {panels.map((id) => {
              const p = SPY_PANELS.find((x) => x.id === id)!;
              return (
                <li key={id} className="fix">
                  {p.name} ({spyRoomAt(p.x, p.y)?.name})
                </li>
              );
            })}
            {[...tasks]
              .sort((a, b) => +a.done - +b.done)
              .map((t) => (
                <li key={t.id} className={t.done ? 'done' : ''}>
                  {spyTask(t.id)!.name}
                </li>
              ))}
          </ul>
          {clues.length ? (
            <>
              <h3>Dossiê</h3>
              <ul>
                {clues.map((c, i) => (
                  <li key={i}>{clueText(c, name)}</li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </div>
    </Sheet>
  );
}

const SABOTAGE = [
  {
    kind: 'luzes',
    icon: <Lightbulb size={26} />,
    name: 'Apagar as luzes',
    text: 'Os guardas enxergam pouco até alguém acender no Depósito.',
  },
  {
    kind: 'portas',
    icon: <DoorClosed size={26} />,
    name: 'Trancar uma sala',
    text: 'As portas da sala fecham por 10 segundos.',
  },
  {
    kind: 'alarme',
    icon: <Siren size={26} />,
    name: 'Disparar o alarme',
    text: 'Vocês vencem em 45 segundos, se ninguém desligar os dois painéis.',
  },
] as const;

/** O que o infiltrado pode sabotar. */
export function SabotageSheet({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (kind: SpySabotage, room?: string) => void;
}) {
  const [doors, setDoors] = useState(false);
  useEffect(() => {
    if (open) setDoors(false);
  }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title={doors ? 'Trancar qual sala?' : 'Sabotar'}>
      {doors ? (
        <div className="sb-rooms">
          {SPY_ROOMS.map((r) => (
            <button key={r.id} {...tap(() => onPick('portas', r.id))}>
              {r.name}
            </button>
          ))}
        </div>
      ) : (
        <div className="sb">
          {SABOTAGE.map((s) => (
            <button key={s.kind} {...tap(() => (s.kind === 'portas' ? setDoors(true) : onPick(s.kind)))}>
              {s.icon}
              <strong>{s.name}</strong>
              <span className="sm">{s.text}</span>
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}

/** Aviso de sabotagem. Porta trancada não se anuncia: quem chega nela descobre. */
export function SabotageNote({ view, at }: { view: SpyView; at: number }) {
  const s = view.sabotage;
  if (!s || (s.kind === 'portas' && view.role === 'guarda')) return null;
  const spy = view.role === 'infiltrado';
  return (
    <div className={`match-alert ${s.kind}`} role="alert">
      {s.kind === 'alarme' ? (
        <Siren size={18} />
      ) : s.kind === 'luzes' ? (
        <Lightbulb size={18} />
      ) : (
        <DoorClosed size={18} />
      )}
      {s.kind === 'alarme'
        ? spy
          ? 'Alarme tocando'
          : `Desliguem o alarme: ${s.panels.length > 1 ? 'faltam 2 painéis' : 'falta 1 painel'}`
        : s.kind === 'luzes'
          ? spy
            ? 'Luzes apagadas'
            : 'Luzes apagadas. Acenda no Depósito'
          : 'Portas trancadas'}
      <Clock left={s.left} at={at} />
    </div>
  );
}
