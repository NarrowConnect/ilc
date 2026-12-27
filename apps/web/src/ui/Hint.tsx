import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { buzz } from '../sound';
import { Button, Sheet } from './index';

/**
 * Explicação por toque longo (doc 27, seção "Ícones que se explicam").
 * Um ícone pode ficar sem texto na tela porque segurar nele abre esta janela, com o que é, os números
 * e, quando há uma ação, a confirmação. No computador, o botão direito ou Shift+F10 fazem o mesmo.
 */
export interface HintInfo {
  icon: ReactNode;
  title: string;
  text?: ReactNode;
  rows?: { icon: ReactNode; label: string; value: ReactNode }[];
  /** Por que a ação não pode ser feita agora. */
  blocked?: string | null;
  action?: {
    label: string;
    danger?: boolean;
    /** Devolver `false` mantém a janela aberta (a ação falhou). */
    run: () => unknown;
  };
}

const Ctx = createContext<(info: HintInfo) => void>(() => {});
/** Abre a janela de explicação diretamente. */
export const useExplain = () => useContext(Ctx);

export function HintProvider({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<HintInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const close = useCallback(() => setInfo(null), []);
  const act = async () => {
    setBusy(true);
    try {
      const r = await info!.action!.run();
      // A ação pode ter aberto outra explicação: só fecha a que ela confirmou.
      if (r !== false) setInfo((now) => (now === info ? null : now));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Ctx.Provider value={setInfo}>
      {children}
      <Sheet open={!!info} onClose={close}>
        {info ? (
          <div className="hint">
            <span className="hint-ico">{info.icon}</span>
            <h2>{info.title}</h2>
            {info.text ? <p>{info.text}</p> : null}
            {info.rows?.length ? (
              <dl>
                {info.rows.map((r) => (
                  <div key={r.label}>
                    <dt>
                      {r.icon}
                      {r.label}
                    </dt>
                    <dd>{r.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {info.blocked ? <p className="hint-blocked">{info.blocked}</p> : null}
            {info.action && !info.blocked ? (
              <div className="hint-btns">
                <Button variant="ghost" onClick={close}>
                  Cancelar
                </Button>
                <Button
                  variant={info.action.danger ? 'danger' : 'primary'}
                  disabled={busy}
                  onClick={() => void act()}
                >
                  {info.action.label}
                </Button>
              </div>
            ) : (
              <Button block variant="ghost" onClick={close}>
                Entendi
              </Button>
            )}
          </div>
        ) : null}
      </Sheet>
    </Ctx.Provider>
  );
}

const HOLD_MS = 450;
const MOVE_PX = 10;

/** Toque longo num botão que já tem a própria ação no toque curto. */
export function useHold(info: HintInfo | null) {
  const explain = useExplain();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const from = useRef<{ x: number; y: number } | null>(null);
  const held = useRef(false);
  const stop = () => {
    clearTimeout(timer.current);
    from.current = null;
  };
  if (!info) return {};
  const open = () => {
    held.current = true;
    explain(info);
  };
  return {
    onPointerDown: (e: React.PointerEvent) => {
      held.current = false;
      if (e.button !== 0) return;
      from.current = { x: e.clientX, y: e.clientY };
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        buzz(12);
        open();
      }, HOLD_MS);
    },
    // Rolar a tela a partir do botão não é segurar.
    onPointerMove: (e: React.PointerEvent) => {
      const f = from.current;
      if (f && Math.hypot(e.clientX - f.x, e.clientY - f.y) > MOVE_PX) stop();
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onPointerLeave: stop,
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      stop();
      open();
    },
    // Soltar depois do toque longo não pode disparar a ação do toque curto.
    onClickCapture: (e: React.MouseEvent) => {
      if (!held.current) return;
      held.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}

/**
 * Botão com explicação. Sem `direct`, o toque abre a janela de detalhes com a confirmação;
 * com `direct`, o toque já executa e só o toque longo explica. Bloqueado, sempre explica o motivo.
 */
export function Act({
  info,
  direct,
  disabled,
  pressed,
  className = 'act',
  children,
}: {
  info: HintInfo;
  direct?: boolean;
  disabled?: boolean;
  pressed?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const explain = useExplain();
  const hold = useHold(info);
  return (
    <button
      className={`${className} hintable ${info.blocked ? 'blocked' : ''} ${info.action?.danger ? 'danger' : ''}`}
      aria-label={info.blocked ? `${info.title} (indisponível)` : info.title}
      aria-pressed={pressed}
      disabled={disabled}
      {...hold}
      onClick={() => (direct && !info.blocked && info.action ? void info.action.run() : explain(info))}
    >
      {children ?? info.icon}
    </button>
  );
}

/** Botão largo, com texto, que abre a explicação com a confirmação. Bloqueado, o toque diz o motivo. */
export function ConfirmButton({
  info,
  variant = 'primary',
  disabled,
  children,
}: {
  info: HintInfo;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  children: ReactNode;
}) {
  const explain = useExplain();
  return (
    <Button
      block
      variant={info.blocked ? 'ghost' : variant}
      className={info.blocked ? 'btn-blocked' : ''}
      disabled={disabled}
      onClick={() => explain(info)}
    >
      {info.icon}
      {children}
    </Button>
  );
}

/** Número com ícone, sem rótulo na tela. Tocar ou segurar diz o que é. */
export function Stat({
  icon,
  label,
  value,
  text,
  tone,
  rows,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  text?: ReactNode;
  tone?: 'ok' | 'danger' | 'gold';
  /** As partes que formam o número, antes do total. */
  rows?: HintInfo['rows'];
}) {
  const info = {
    icon,
    title: label,
    text,
    rows: [...(rows ?? []), { icon, label: rows?.length ? 'Total' : 'Agora', value }],
  };
  const explain = useExplain();
  const hold = useHold(info);
  return (
    <button className={`stat hintable ${tone ?? ''}`} {...hold} onClick={() => explain(info)}>
      {icon}
      <span className="sr-only">{label}: </span>
      <b>{value}</b>
    </button>
  );
}
