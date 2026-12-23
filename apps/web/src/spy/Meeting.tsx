import {
  phraseNeeds,
  phraseText,
  SEAT_COLORS,
  SPY_PHRASES,
  SPY_ROOMS,
  type SpyAction,
  type SpyTalk,
  type SpyView,
} from '@nd/shared';
import { ArrowLeft, Check, MessageCircle } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../ui';
import type { RoomState } from './connection';
import { Clock } from './hud';

export function Seat({ n }: { n: number }) {
  return (
    <span className="spy-seat" style={{ background: SEAT_COLORS[n - 1] }}>
      {n}
    </span>
  );
}

/** A assembleia: à esquerda em quem votar, à direita o que se diz. Só frases prontas. */
export function Meeting({
  room,
  view,
  at,
  talks,
  act,
  right,
}: {
  room: RoomState;
  view: SpyView;
  at: number;
  talks: SpyTalk[];
  act: (a: SpyAction) => void;
  /** Sair e painel de teste. */
  right: ReactNode;
}) {
  const name = (s: number) => room.players.find((p) => p.seat === s)?.nickname ?? `Pessoa ${s}`;
  const [choice, setChoice] = useState<number | null>(null);
  const [talking, setTalking] = useState(false);
  const [phrase, setPhrase] = useState<{ p: number; seat?: number } | null>(null);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    log.current?.scrollTo({ top: 1e6 });
  }, [talks.length, talking]);
  const m = view.meeting!;
  const active = view.state === 'ativo';
  const voted = m.mine !== null;
  const need = phrase && phraseNeeds(phrase.p);

  const say = (p: number, seat?: number, place?: string) => {
    act({ t: 'fala', p, ...(seat ? { seat } : {}), ...(place ? { place } : {}) });
    setPhrase(null);
    setTalking(false);
  };
  const choose = (p: number) => {
    const n = phraseNeeds(p);
    if (n.person || n.place) setPhrase({ p });
    else say(p);
  };
  return (
    <section className="mt" aria-label="Assembleia">
      <header>
        <h2 className="title">
          {m.found ? `${name(m.by)} encontrou ${name(m.found)} sob custódia` : `${name(m.by)} tocou o sino`}
        </h2>
        <Clock left={view.left} at={at} />
        {right}
      </header>
      <div className="mt-people">
        {room.players.map((p) => {
          const out = view.out.includes(p.seat);
          return (
            <button
              key={p.seat}
              className={`mt-one ${choice === p.seat ? 'on' : ''}`}
              disabled={out || voted || !active}
              aria-pressed={choice === p.seat}
              onClick={() => setChoice(choice === p.seat ? null : p.seat)}
            >
              <Seat n={p.seat} />
              <span className="grow">
                {p.nickname}
                {p.seat === room.you ? ' (você)' : ''}
                {view.mates.includes(p.seat) ? <small>Infiltrado</small> : null}
              </span>
              {out ? (
                <small>Fora</small>
              ) : m.voted.includes(p.seat) ? (
                <Check size={18} color="var(--ok)" aria-label="Já votou" />
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="mt-talk">
        {!talking ? (
          <div className="mt-log" ref={log} role="log">
            {talks.length ? (
              talks.map((t, i) => (
                <p key={i}>
                  <Seat n={t.from} />
                  <span>{phraseText(t.p, t.seat ? name(t.seat) : undefined, t.place)}</span>
                </p>
              ))
            ) : (
              <p className="sm">Ninguém falou ainda.</p>
            )}
          </div>
        ) : (
          <div className="mt-pick">
            {phrase === null
              ? SPY_PHRASES.map((_, i) => (
                  <button key={i} onClick={() => choose(i)}>
                    {phraseText(i)}
                  </button>
                ))
              : need!.person && !phrase.seat
                ? room.players.map((p) => (
                    <button
                      key={p.seat}
                      onClick={() =>
                        need!.place ? setPhrase({ ...phrase, seat: p.seat }) : say(phrase.p, p.seat)
                      }
                    >
                      <Seat n={p.seat} /> {p.nickname}
                    </button>
                  ))
                : SPY_ROOMS.map((r) => (
                    <button key={r.id} onClick={() => say(phrase.p, phrase.seat, r.id)}>
                      {r.name}
                    </button>
                  ))}
          </div>
        )}
        <Button
          variant="secondary"
          onClick={() => {
            if (phrase) setPhrase(null);
            else setTalking(!talking);
          }}
        >
          {talking ? (
            <>
              <ArrowLeft size={18} /> Voltar
            </>
          ) : (
            <>
              <MessageCircle size={18} /> Falar
            </>
          )}
        </Button>
      </div>
      <footer>
        {!active ? (
          <p className="sm">Você está fora e não vota. Só quem está fora lê o que você diz.</p>
        ) : voted ? (
          <p className="sm" role="status">
            {m.mine ? `Seu voto: ${name(m.mine)}.` : 'Você votou em branco.'} Esperando os outros.
          </p>
        ) : (
          <>
            <Button variant="secondary" onClick={() => act({ t: 'voto', seat: 0 })}>
              Votar em branco
            </Button>
            <Button disabled={!choice} onClick={() => choice && act({ t: 'voto', seat: choice })}>
              {choice ? `Afastar ${name(choice)}` : 'Escolha alguém'}
            </Button>
          </>
        )}
      </footer>
    </section>
  );
}
