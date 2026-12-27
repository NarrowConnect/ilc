import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Sparkles, X } from 'lucide-react';
import { useBack } from '../router';
import { loadFailed, screenRetry, serverBack, writeStartedBy } from '../net';
import { buzz, softly } from '../sound';
import './ui.css';
import './feed.css';

export function Card({
  title,
  children,
  className = '',
}: {
  title?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {title ? <h3>{title}</h3> : null}
      {children}
    </section>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
/**
 * Botão com texto. Se o toque começou uma gravação no servidor, ele mostra sozinho que está trabalhando e
 * ignora toques repetidos até a resposta: a tela não precisa cuidar disso.
 */
export function Button({
  variant = 'primary',
  block,
  className = '',
  onClick,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; block?: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      className={`btn btn-${variant} ${block ? 'btn-block' : ''} ${className}`}
      {...rest}
      aria-busy={busy || undefined}
      onClick={(e) => {
        if (busy) return;
        const done = () => setBusy(false);
        const w = writeStartedBy(() => onClick?.(e));
        if (!w) return;
        setBusy(true);
        w.then(done, done);
      }}
    >
      {children}
    </button>
  );
}

export function Pill({
  tone = 'gold',
  children,
}: {
  tone?: 'gold' | 'ok' | 'warn' | 'danger' | 'info' | 'muted';
  children: ReactNode;
}) {
  return <span className={`pill pill-${tone}`}>{children}</span>;
}

export function ProgressBar({
  value,
  max = 100,
  label,
  right,
  from,
}: {
  value: number;
  /** De onde a barra parte, para mostrar o avanço que acabou de acontecer. */
  from?: number;
  max?: number;
  label?: ReactNode;
  right?: ReactNode;
}) {
  const [start, setStart] = useState(from);
  useEffect(() => {
    if (start === undefined) return;
    const t = setTimeout(() => setStart(undefined), 1250);
    return () => clearTimeout(t);
  }, [start]);
  const pct = Math.max(0, Math.min(100, ((start ?? value) / max) * 100));
  return (
    <div>
      {label || right ? (
        <div className="progress-label">
          <span>{label}</span>
          <span className="num">{right}</span>
        </div>
      ) : null}
      <div
        className="progress"
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
      >
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: ReactNode }[];
  value: T;
  onChange: (id: T) => void;
}) {
  const bar = useRef<HTMLDivElement>(null);
  // A aba escolhida aparece inteira, com um pedaço da próxima, quando a fila passa da tela.
  useEffect(() => {
    const el = bar.current;
    const on = el?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!el || !on || el.scrollWidth <= el.clientWidth) return;
    el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2, behavior: glide() });
  }, [value]);
  return (
    <div className="tabs" role="tablist" ref={bar}>
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={t.id === value} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Rolagem suave, menos para quem pediu menos movimento no aparelho. */
export const glide = (): ScrollBehavior => (still() ? 'auto' : 'smooth');

/** O desenho do botão tocado dá um pulo. Só no toque: quem abre a tela com tudo curtido não vê nada pular. */
export function pop(button: Element) {
  if (!still())
    button
      .querySelector('svg')
      ?.animate(
        [{ transform: 'scale(0.6)' }, { transform: 'scale(1.25)', offset: 0.55 }, { transform: 'none' }],
        { duration: 300, easing: 'ease-out' },
      );
}

/** A janela desce ao fechar. Quem desce é uma cópia sem vida: a de verdade já saiu, e nada espera por ela. */
function slideAway(el: HTMLElement, parent: Element | null) {
  if (still() || el.closest('.turned') || parent?.closest('.turned')) return;
  const ghost = el.cloneNode(true) as HTMLElement;
  const box = ghost.querySelector<HTMLElement>('.sheet');
  if (!box) return;
  ghost.inert = true;
  ghost.classList.add('leaving');
  ghost.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
  (parent?.isConnected ? parent : document.body).append(ghost);
  const how = { duration: 170, easing: 'ease-in', fill: 'forwards' } as const;
  ghost.animate([{ opacity: 1 }, { opacity: 0 }], how);
  box.animate({ transform: 'translateY(100%)' }, how).finished.then(
    () => ghost.remove(),
    () => ghost.remove(),
  );
}

/**
 * Janela que sobe de baixo. Puxar a alça para baixo, tocar fora ou Esc fecha. `title` cria o cabeçalho e
 * `tall` usa quase toda a altura. O que passa da tela rola; com `.talk`, só a lista rola (ex.: comentários),
 * e `.sheet-foot` prende o botão principal embaixo.
 * `solid` não fecha com toque fora, para não perder o que se está fazendo. O X aparece nela e na partida deitada,
 * onde quase não sobra fora para tocar.
 */
export function Sheet({
  open,
  onClose,
  children,
  title,
  tall,
  solid,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  title?: string;
  tall?: boolean;
  solid?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const from = useRef<number | null>(null);
  /** O toque começou no fundo: o que abriu a janela, ou arrastou de dentro para fora, não a fecha. */
  const outside = useRef(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  useBack(open, onClose);
  useEffect(() => {
    if (!open) return;
    softly('abre');
    return () => softly('fecha');
  }, [open]);
  // Quem abriu a janela recebe o foco de volta.
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    if (!box.current?.contains(before)) box.current?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, [open]);
  useLayoutEffect(() => {
    const el = back.current;
    if (!open || !el) return;
    const parent = el.parentElement;
    const born = performance.now();
    return () => {
      // No desenvolvimento o React monta duas vezes: a primeira não é um fechar.
      if (performance.now() - born > 60) slideAway(el, parent);
    };
  }, [open]);
  if (!open) return null;
  // Dentro do desenho girado (doc 39), "para baixo" é outro lado da tela.
  const along = (e: ReactPointerEvent) => (box.current?.closest('.turned') ? -e.clientX : e.clientY);
  const pull = (y: number) => Math.max(0, y - (from.current ?? y));
  const drop = (e: ReactPointerEvent) => {
    const far = pull(along(e)) > 70;
    from.current = null;
    const rest = () => {
      if (box.current) box.current.style.transform = '';
    };
    if (!far) return rest();
    // Fechou: a janela segue descendo de onde o dedo a deixou.
    onClose();
    requestAnimationFrame(rest);
  };
  return (
    <div
      ref={back}
      className="sheet-backdrop"
      onPointerDown={(e) => (outside.current = e.target === e.currentTarget)}
      onClick={() => {
        const began = outside.current;
        outside.current = false;
        if (began && !solid) onClose();
      }}
    >
      <div
        ref={box}
        tabIndex={-1}
        className={`sheet ${tall ? 'tall' : ''} ${solid ? 'solid' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="sheet-top"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            from.current = along(e);
          }}
          onPointerMove={(e) => {
            if (from.current !== null && box.current)
              box.current.style.transform = `translateY(${pull(along(e))}px)`;
          }}
          onPointerUp={drop}
          onPointerCancel={drop}
        >
          <div className="sheet-handle" />
          {title ? <div className="sheet-title">{title}</div> : null}
          <button
            className="iconbtn sheet-x"
            aria-label="Fechar"
            // Senão o puxar da alça toma o toque para si.
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
          >
            <X size={22} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const CLASS_COLOR: Record<string, string> = {
  A: 'var(--class-a)',
  B: 'var(--class-b)',
  C: 'var(--class-c)',
  D: 'var(--class-d)',
  E: 'var(--class-e)',
};
export function ClassBadge({ value }: { value: 'A' | 'B' | 'C' | 'D' | 'E' }) {
  return (
    <span className="class-badge" style={{ background: CLASS_COLOR[value] }} aria-label={`Classe ${value}`}>
      {value}
    </span>
  );
}

type ToastTone = 'info' | 'ok' | 'danger';
interface ToastItem {
  id: number;
  text: ReactNode;
  tone: ToastTone;
}
const ToastCtx = createContext<(text: ReactNode, tone?: ToastTone) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

/** "+Đ 20,00" ou "+10 XP": ganho se destaca de aviso comum. */
const isGain = (t: ToastItem) => t.tone === 'ok' && typeof t.text === 'string' && /\+\s?(Đ|\d)/.test(t.text);
/** Frase longa fica mais tempo na tela. */
export const readingMs = (text: ReactNode) =>
  typeof text === 'string' ? Math.min(8000, Math.max(3000, 1500 + 60 * text.length)) : 6000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((text: ReactNode, tone: ToastTone = 'info') => {
    const id = Date.now() + Math.random();
    // O mesmo aviso de novo troca o que já está na tela, em vez de empilhar.
    setItems((xs) => [...xs.filter((x) => x.text !== text).slice(-2), { id, text, tone }]);
    if (tone !== 'info') buzz(tone === 'danger' ? [30, 50, 30] : 15);
    // Dinheiro entrando soa como moeda; o resto, conforme deu certo ou não.
    softly(
      tone === 'danger'
        ? 'erro'
        : tone === 'info'
          ? 'aviso'
          : String(text).includes('+Đ')
            ? 'moeda'
            : 'certo',
    );
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), readingMs(text));
  }, []);
  const drop = (id: number) => setItems((xs) => xs.filter((x) => x.id !== id));
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            className={`toast toast-${t.tone} ${isGain(t) ? 'toast-win' : ''}`}
            onClick={() => drop(t.id)}
          >
            {isGain(t) ? <Sparkles size={18} /> : null}
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {error ? (
        <span className="err" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      className="toggle"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
    />
  );
}

export function Steps({ total, current }: { total: number; current: number }) {
  return (
    <div className="steps" aria-label={`Etapa ${current} de ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < current ? 'on' : ''} />
      ))}
    </div>
  );
}

export function Avatar({
  src,
  size = 64,
  children,
}: {
  src?: string | null;
  size?: number;
  children?: ReactNode;
}) {
  return (
    <div className="avatar" style={{ width: size, height: size }}>
      {src ? <img src={src} alt="" referrerPolicy="no-referrer" /> : children}
    </div>
  );
}

export function LoadFail({
  text = 'Não foi possível carregar.',
  retry,
}: {
  text?: string;
  retry: () => void;
}) {
  return (
    <div className="load-fail" role="alert">
      <p>{text}</p>
      <Button variant="secondary" onClick={retry}>
        Tentar de novo
      </Button>
    </div>
  );
}

/**
 * Carregando. Se a leitura falhar enquanto ele está na tela, vira "Tentar de novo" sozinho: por padrão
 * monta a tela do zero; numa janela, passe `retry`. Use `quiet` quando ele não espera uma leitura.
 */
export function Spinner({ quiet, retry }: { quiet?: boolean; retry?: () => void }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => (quiet ? undefined : loadFailed.on(() => setFailed(true))), [quiet]);
  const again = () => {
    setFailed(false);
    (retry ?? screenRetry.emit)();
  };
  useEffect(() => (failed ? serverBack.on(again) : undefined));
  if (failed) return <LoadFail retry={again} />;
  return <div className="spinner" role="status" aria-label="Carregando" />;
}
