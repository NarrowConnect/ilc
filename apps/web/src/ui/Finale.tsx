import { Star, Trophy, TrendingUp } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { buzz, play } from '../sound';
import { celebrate } from './celebrate';
import type { Finale } from './finale-rules';

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Número que sobe até o valor. Leitor de tela ouve só o valor final. */
export function Count({
  to,
  from = 0,
  show,
  ms = 700,
  skip,
}: {
  to: number;
  from?: number;
  show: (n: number) => string;
  ms?: number;
  skip?: boolean | undefined;
}) {
  const [n, setN] = useState(() => (calm() ? to : from));
  useEffect(() => {
    if (skip || calm()) return setN(to);
    const t0 = performance.now();
    let raf = requestAnimationFrame(function step(t) {
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      setN(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [to, from, ms, skip]);
  return (
    <>
      <span aria-hidden="true">{show(n)}</span>
      <span className="sr-only">{show(to)}</span>
    </>
  );
}

/** Quando cada parte entra, em ms. A última é a mais forte. */
export const BEAT = { star: 450, step: 240, prize: 1250, party: 1450 };

/**
 * Fim de uma partida: nota subindo, estrelas uma a uma, prêmio e, se houver motivo, festa.
 * Um toque em qualquer lugar mostra tudo de uma vez, e os botões valem desde o início.
 */
export function FinaleView({
  f,
  art,
  score,
  detail,
  prize,
  quiet,
  levelUpText = 'Próximo nível aberto',
}: {
  f: Finale;
  art?: ReactNode;
  score: (skip: boolean) => ReactNode;
  detail?: ReactNode;
  prize?: ((skip: boolean) => ReactNode) | null;
  /** O jogo já tocou o próprio fim. */
  quiet?: boolean;
  levelUpText?: string;
}) {
  const [skip, setSkip] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const has = !!prize;
  useEffect(() => {
    if (skip) return;
    const at = (ms: number, run: () => void) => setTimeout(run, ms);
    const t = Array.from({ length: f.stars }, (_, i) =>
      at(BEAT.star + i * BEAT.step, () => {
        play((['estrela1', 'estrela2', 'estrela3'] as const)[i]!);
        buzz(12 + i * 6);
      }),
    );
    if (!f.stars && !quiet) t.push(at(0, () => play('perdeu')));
    if (has) t.push(at(BEAT.prize, () => play('moeda')));
    if (f.party)
      t.push(
        at(BEAT.party, () => {
          celebrate(f.party!);
          if (f.party === 'grande') play('conquista');
          buzz([20, 60, 40]);
        }),
      );
    return () => t.forEach(clearTimeout);
  }, [f.stars, f.party, has, quiet, skip]);
  useEffect(() => {
    box.current?.scrollIntoView?.({ block: 'nearest' });
  }, []);
  return (
    <div
      ref={box}
      className={`finale ${skip ? 'now' : ''} ${f.stars ? '' : 'lost'}`}
      onPointerDown={() => setSkip(true)}
    >
      {art ? <div className="finale-art">{art}</div> : null}
      <div className="finale-stars" role="img" aria-label={`${f.stars} de 3 estrelas`}>
        {[0, 1, 2].map((i) => (
          <span key={i} className={i < f.stars ? 'on' : ''}>
            <Star size={i === 1 ? 58 : 44} strokeWidth={1.6} />
            {i < f.stars ? (
              <Star
                className="lit"
                size={i === 1 ? 58 : 44}
                fill="currentColor"
                strokeWidth={1.6}
                style={{ animationDelay: `${BEAT.star + i * BEAT.step}ms` }}
              />
            ) : null}
          </span>
        ))}
      </div>
      <h2 className="title">{f.title}</h2>
      <div className="mg-score">{score(skip)}</div>
      {detail ? <div className="muted">{detail}</div> : null}
      {f.record || f.levelUp ? (
        <div className="finale-tags" style={{ animationDelay: `${BEAT.prize}ms` }}>
          {f.levelUp ? (
            <span>
              <TrendingUp size={17} /> {levelUpText}
            </span>
          ) : null}
          {f.record ? (
            <span>
              <Trophy size={17} /> Seu novo recorde
            </span>
          ) : null}
        </div>
      ) : null}
      {prize ? (
        <div className="finale-prize" style={{ animationDelay: `${BEAT.prize}ms` }}>
          {prize(skip)}
        </div>
      ) : null}
      {f.next ? <p className="finale-next">{f.next}</p> : null}
    </div>
  );
}
