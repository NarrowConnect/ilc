import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import './ui.css';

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

export function Sheet({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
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
    <div className="avatar" style={{ width: size, height: size * 1.12 }}>
      {src ? <img src={src} alt="" referrerPolicy="no-referrer" /> : children}
    </div>
  );
}

export function Spinner() {
  return <div className="spinner" role="status" aria-label="Carregando" />;
}
