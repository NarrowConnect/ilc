/** @jsxImportSource react */
// Um jogo por vez, dentro do protótipo: melhorias-jogo.html#obras-4-12 (jogo, nível, semente).
import { arcade } from '@nd/shared';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { arcadeSummary } from '../../apps/web/src/arcade/info';
import ArcadePlay from '../../apps/web/src/arcade/Shell';
import { FinaleView } from '../../apps/web/src/ui/Finale';
import { finaleOf } from '../../apps/web/src/ui/finale-rules';
import '../../apps/web/src/tokens.css';
import '../../apps/web/src/ui/ui.css';
import { Despacho, Memoria, Quiz } from './melhorias-cartas';
import './melhorias.css';

// O histórico do navegador é da página de fora: aqui dentro o voltar não anda.
history.pushState = history.replaceState = () => {};
history.back = history.go = () => {};

const [id = 'obras', nivel = '1', semente = '7'] = location.hash.slice(1).split('-');
const tell = (what: string) => parent.postMessage({ jogo: what }, '*');
const EXTRA = { quiz: Quiz, despacho: Despacho, memoria: Memoria } as const;

function App() {
  const [level, setLevel] = useState(Number(nivel));
  const [seed, setSeed] = useState(Number(semente));
  const [end, setEnd] = useState<{ score: number; text: string } | null>(null);
  // Derrotas seguidas neste nível: na terceira, o jogo oferece o anterior.
  const [lost, setLost] = useState(0);
  const again = (l: number) => {
    if (l !== level || lost >= arcade.ARCADE_FALL) setLost(0);
    setEnd(null);
    setLevel(l);
    setSeed((s) => s + 1);
  };
  const finish = (e: { score: number; text: string }) => {
    setLost((n) => (e.score < 60 ? n + 1 : 0));
    setEnd(e);
  };
  if (end) {
    const f = finaleOf({
      score: end.score,
      passed: end.score >= 60,
      passScore: 60,
      previousBest: null,
      levelUpScore: level < 5 ? 80 : undefined,
    });
    return (
      <main className="fim">
        <FinaleView f={f} score={() => `${end.score}%`} detail={`Nível ${level}. ${end.text}`} />
        <div className="fim-b">
          {lost >= arcade.ARCADE_FALL && level > 1 ? (
            <>
              <p>O nível {level} está difícil? Treine um pouco no anterior.</p>
              <button className="ouro" onClick={() => again(level - 1)}>
                Jogar o nível {level - 1}
              </button>
            </>
          ) : level < 5 ? (
            <button className="ouro" onClick={() => again(level + 1)}>
              Jogar o nível {level + 1}
            </button>
          ) : null}
          <button onClick={() => again(level)}>Jogar de novo</button>
          <button onClick={() => tell('fechar')}>Voltar para a lista</button>
        </div>
      </main>
    );
  }
  const Extra = EXTRA[id as keyof typeof EXTRA];
  if (Extra)
    return (
      <Extra
        key={seed}
        level={level}
        seed={seed}
        onQuit={() => tell('fechar')}
        onEnd={(score, text) => finish({ score, text })}
      />
    );
  const g = arcade.arcadeGame(id)!;
  return (
    <Partida
      key={`${level}-${seed}`}
      g={g}
      level={level}
      seed={seed}
      onEnd={(score, text) => finish({ score, text })}
    />
  );
}

function Partida({
  g,
  level,
  seed,
  onEnd,
}: {
  g: NonNullable<ReturnType<typeof arcade.arcadeGame>>;
  level: number;
  seed: number;
  onEnd: (score: number, text: string) => void;
}) {
  const [{ pub, secret }] = useState(() => g.setup(arcade.seeded(seed), level as arcade.ArcadeLevel));
  return (
    <ArcadePlay
      id={g.id}
      level={level}
      board={pub}
      onQuit={() => tell('fechar')}
      onDone={(moves) => {
        const r = g.replay(pub, secret, moves as never);
        onEnd(r.score, arcadeSummary(g.id as arcade.ArcadeId, r.summary as Record<string, number>));
      }}
    />
  );
}
createRoot(document.getElementById('root')!).render(<App />);
