import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { X } from 'lucide-react';
import { useBack } from '../router';
import { softly } from '../sound';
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
export function Button({
  variant = 'primary',
  block,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; block?: boolean }) {
  return <button className={`btn btn-${variant} ${block ? 'btn-block' : ''} ${className}`} {...rest} />;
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
}: {
  value: number;
  max?: number;
  label?: ReactNode;
  right?: ReactNode;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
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
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={t.id === value} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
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
  if (!open) return null;
  // Dentro do desenho girado (doc 39), "para baixo" é outro lado da tela.
  const along = (e: ReactPointerEvent) => (box.current?.closest('.turned') ? -e.clientX : e.clientY);
  const pull = (y: number) => Math.max(0, y - (from.current ?? y));
  const drop = (e: ReactPointerEvent) => {
    const far = pull(along(e)) > 70;
    from.current = null;
    if (box.current) box.current.style.transform = '';
    if (far) onClose();
  };
  return (
    <div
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

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((text: ReactNode, tone: ToastTone = 'info') => {
    const id = Date.now() + Math.random();
    setItems((xs) => [...xs, { id, text, tone }]);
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
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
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

export function Spinner() {
  return <div className="spinner" role="status" aria-label="Carregando" />;
}
