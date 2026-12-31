/** @jsxImportSource react */
// Protótipo das melhorias dos jogos: a lista, um botão para jogar cada um e a avaliação do dono.
import { arcade } from '@nd/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../apps/web/src/tokens.css';
import { EXTRAS, MELHORIAS, PEDIDOS, type Pedido } from './melhorias-textos';
import './melhorias.css';

declare const TELAS: Record<string, string>;
const TIPOS = [
  ['mudar', 'Você pediu para mudar'],
  ['ajuste', 'Aprovados, com o ajuste que você pediu'],
] as const;
const PRONTOS = MELHORIAS.filter((m) => !PEDIDOS.some((p) => p.id === m.id));
const NIVEIS = [1, 2, 3, 4, 5];
const name = (id: string) => EXTRAS[id] ?? arcade.arcadeGame(id)!.title;
const lying = (id: string) => !EXTRAS[id] && !!arcade.arcadeGame(id)!.landscape;

type Nota = { voto?: 'sim' | 'mudar'; texto?: string };
const KEY = 'melhorias-dos-jogos-2';
const saved = (): Record<string, Nota> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Nota>;
  } catch {
    return {};
  }
};

function App() {
  const [notes, setNotes] = useState(saved);
  const [play, setPlay] = useState<{ id: string; level: number; seed: number } | null>(null);
  const [copied, setCopied] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const open = (id: string, level: number) =>
    setPlay({ id, level, seed: 1 + Math.floor(Math.random() * 9999) });
  const rated = PEDIDOS.filter((m) => notes[m.id]?.voto || notes[m.id]?.texto?.trim());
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
      ['Minha avaliação das mudanças:']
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
          <h1>O que mudou nos jogos</h1>
          <p>
            Os {PEDIDOS.length} jogos que você comentou, prontos para jogar de novo. Nada disso está no jogo
            oficial ainda, e aqui nada vale Đ.
          </p>
        </div>
        <p>
          <b>Vale para todos os mini jogos:</b> três derrotas seguidas no mesmo nível oferecem o nível
          anterior. O nível mais alto continua aberto.
        </p>
      </header>
      {TIPOS.map(([tipo, title]) => (
        <section key={tipo}>
          <h2 className="parte">{title}</h2>
          <div className="lista">
            {PEDIDOS.filter((p) => p.tipo === tipo).map((p) => (
              <Cartao
                key={p.id}
                m={p}
                n={notes[p.id] ?? {}}
                onNote={(n) => note(p.id, n)}
                onPlay={(level) => open(p.id, level)}
              />
            ))}
          </div>
        </section>
      ))}
      <section className="prontos">
        <h2 className="parte">Aprovados sem mudança</h2>
        <p>
          Estes seguem como você aprovou. As novas imagens dos emblemas da Memória ficam para a próxima etapa.
        </p>
        <div>
          {PRONTOS.map((m) => (
            <button key={m.id} onClick={() => open(m.id, 1)}>
              {name(m.id)}
            </button>
          ))}
        </div>
      </section>
      <footer className="envio">
        <div>
          <b>
            {rated.length} de {PEDIDOS.length} avaliados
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
  m: Pedido;
  n: Nota;
  onNote: (n: Nota) => void;
  onPlay: (l: number) => void;
}) {
  const flat = lying(m.id);
  return (
    <article className={`cartao ${flat ? 'deitado' : ''}`}>
      <button className="tela" onClick={() => onPlay(m.nivel)} aria-label={`Jogar ${name(m.id)}`}>
        <img src={TELAS[m.id]} alt="" />
      </button>
      <div className="dados">
        <h3>{name(m.id)}</h3>
        <p className="pediu">Você pediu: {m.pediu.charAt(0).toLowerCase() + m.pediu.slice(1)}.</p>
        <ul>
          {m.mudou.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <div className="niveis" role="group" aria-label={`Jogar ${name(m.id)} no nível`}>
          <span>Jogar no nível</span>
          {NIVEIS.map((l) => (
            <button key={l} aria-label={`Nível ${l}`} onClick={() => onPlay(l)}>
              {l}
            </button>
          ))}
        </div>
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
