/** @jsxImportSource react */
// Protótipo das melhorias dos jogos: a lista, um botão para jogar cada um e a avaliação do dono.
import { arcade } from '@nd/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../apps/web/src/tokens.css';
import { EXTRAS, MELHORIAS, type Melhoria } from './melhorias-textos';
import './melhorias.css';

declare const TELAS: Record<string, string>;
const GROUPS = ['Todos', 'Cidade', 'Carreiras', 'Perguntas e cartas'] as const;
const NIVEIS = [1, 2, 3, 4, 5];
const name = (id: string) => EXTRAS[id] ?? arcade.arcadeGame(id)!.title;
const lying = (id: string) => !EXTRAS[id] && !!arcade.arcadeGame(id)!.landscape;

type Nota = { voto?: 'sim' | 'mudar'; texto?: string };
const KEY = 'melhorias-dos-jogos';
const saved = (): Record<string, Nota> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Nota>;
  } catch {
    return {};
  }
};

function App() {
  const [group, setGroup] = useState<(typeof GROUPS)[number]>('Todos');
  const [notes, setNotes] = useState(saved);
  const [play, setPlay] = useState<{ id: string; level: number; seed: number } | null>(null);
  const [copied, setCopied] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const list = MELHORIAS.filter((m) => group === 'Todos' || m.grupo === group);
  const rated = MELHORIAS.filter((m) => notes[m.id]?.voto || notes[m.id]?.texto?.trim());
  const note = (id: string, n: Nota) => {
    const all = { ...notes, [id]: { ...notes[id], ...n } };
    setNotes(all);
    setCopied('');
    try {
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
      /* sem onde guardar: vale até fechar a página */
    }
  };
  const report = useMemo(
    () =>
      ['Minha avaliação dos jogos:']
        .concat(
          rated.map((m) => {
            const n = notes[m.id]!;
            const vote = n.voto === 'sim' ? 'aprovado' : n.voto === 'mudar' ? 'mudar' : 'comentário';
            return `${name(m.id)}: ${vote}${n.texto?.trim() ? `. ${n.texto.trim()}` : ''}`;
          }),
        )
        .join('\n'),
    [notes, rated],
  );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(report);
      setCopied('Copiado. Cole na conversa.');
    } catch {
      setCopied('Selecione o texto abaixo e copie.');
      setTimeout(() => box.current?.select(), 50);
    }
  };

  return (
    <>
      <header className="topo">
        <div>
          <h1>Protótipo dos jogos melhorados</h1>
          <p>
            São {MELHORIAS.length} melhorias para jogar e avaliar. Nada disso está no jogo oficial ainda. Aqui
            todos os níveis estão abertos e nada vale Đ.
          </p>
        </div>
        <ul>
          <li>
            <b>5 níveis</b> no lugar de 3, nos mini jogos
          </li>
          <li>
            <b>Escolha do nível</b> entre os que a pessoa já abriu
          </li>
          <li>
            <b>Uma regra nova</b> nos níveis 4 e 5
          </li>
        </ul>
      </header>
      <nav>
        {GROUPS.map((g) => (
          <button key={g} aria-pressed={g === group} onClick={() => setGroup(g)}>
            {g}
          </button>
        ))}
      </nav>
      <section className="lista">
        {list.map((m) => (
          <Cartao
            key={m.id}
            m={m}
            n={notes[m.id] ?? {}}
            onNote={(n) => note(m.id, n)}
            onPlay={(level) => setPlay({ id: m.id, level, seed: 1 + Math.floor(Math.random() * 9999) })}
          />
        ))}
      </section>
      <footer className="envio">
        <div>
          <b>
            {rated.length} de {MELHORIAS.length} avaliados
          </b>
          <span role="status">{copied || 'No fim, copie e cole na conversa.'}</span>
        </div>
        <button className="ouro" disabled={!rated.length} onClick={() => void copy()}>
          Copiar minha avaliação
        </button>
        {copied.startsWith('Selecione') ? (
          <textarea ref={box} id="avaliacao" readOnly rows={5} aria-label="Minha avaliação" value={report} />
        ) : null}
      </footer>
      {play ? <Partida {...play} onClose={() => setPlay(null)} /> : null}
    </>
  );
}

function Cartao({
  m,
  n,
  onNote,
  onPlay,
}: {
  m: Melhoria;
  n: Nota;
  onNote: (n: Nota) => void;
  onPlay: (l: number) => void;
}) {
  const flat = lying(m.id);
  const levels = m.id !== 'quiz';
  return (
    <article className={`cartao ${flat ? 'deitado' : ''}`}>
      <button className="tela" onClick={() => onPlay(m.dificil ? 4 : 1)} aria-label={`Jogar ${name(m.id)}`}>
        <img src={TELAS[m.id]} alt="" />
      </button>
      <div className="dados">
        <h2>{name(m.id)}</h2>
        {m.sempre ? <p>{m.sempre}</p> : null}
        {m.dificil ? (
          <p>
            <b>Níveis 4 e 5.</b> {m.dificil}
          </p>
        ) : null}
        {levels ? (
          <div className="niveis" role="group" aria-label={`Jogar ${name(m.id)} no nível`}>
            <span>Jogar no nível</span>
            {NIVEIS.map((l) => (
              <button key={l} aria-label={`Nível ${l}`} onClick={() => onPlay(l)}>
                {l}
              </button>
            ))}
          </div>
        ) : (
          <div className="niveis">
            <button className="largo" onClick={() => onPlay(1)}>
              Jogar a amostra
            </button>
          </div>
        )}
        <div className="voto">
          <button aria-pressed={n.voto === 'sim'} onClick={() => onNote({ voto: 'sim' })}>
            Aprovo
          </button>
          <button aria-pressed={n.voto === 'mudar'} onClick={() => onNote({ voto: 'mudar' })}>
            Mudar
          </button>
        </div>
        {n.voto ? (
          <textarea
            id={`nota-${m.id}`}
            rows={2}
            aria-label={`Comentário sobre ${name(m.id)}`}
            placeholder={n.voto === 'mudar' ? 'O que mudar?' : 'Comentário, se quiser'}
            value={n.texto ?? ''}
            onChange={(e) => onNote({ texto: e.target.value })}
          />
        ) : null}
      </div>
    </article>
  );
}

function Partida({
  id,
  level,
  seed,
  onClose,
}: {
  id: string;
  level: number;
  seed: number;
  onClose: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const hear = (e: MessageEvent) => {
      if (e.source === frame.current?.contentWindow && (e.data as { jogo?: string })?.jogo === 'fechar')
        onClose();
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('message', hear);
    addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => {
      removeEventListener('message', hear);
      removeEventListener('keydown', esc);
      document.body.style.overflow = '';
    };
  }, [onClose]);
  return (
    <div className={`partida ${lying(id) ? 'larga' : ''}`} role="dialog" aria-label={name(id)}>
      <header>
        <b>
          {name(id)}
          {id === 'quiz' ? '' : `, nível ${level}`}
        </b>
        <button onClick={onClose}>Fechar</button>
      </header>
      <iframe ref={frame} src={`jogo.html#${id}-${level}-${seed}`} title={name(id)} allow="autoplay" />
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
