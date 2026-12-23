import {
  LOOK_PART_IDS,
  LOOK_PARTS,
  lookOpen,
  lookProblem,
  randomLook,
  SEAT_COLORS,
  SPY_ABUSE_REASONS,
  SPY_LOOK,
  SPY_MEETING_SECONDS,
  SPY_RULES,
  SPY_TASK_COUNTS,
  type LookItem,
  type LookPart,
  type SpyLookChoice,
  type SpyRoomRules,
  type SpyStats,
} from '@nd/shared';
import { Dices, Flag, Lock, Send, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import '../screens/Spy.css';
import { Button, Field, Sheet, Spinner, Tabs, useToast } from '../ui';
import type { RoomState } from './connection';
import type { LookPreview } from './look3d';
import { toggleMute, useMuted } from './people';

const problem = (e: unknown) => (e instanceof ApiError ? e.message : 'Sem conexão. Tente de novo');

/** Texto livre da assembleia. Fica fora do desenho girado, para o teclado abrir com o celular em pé. */
export function WriteSheet({
  open,
  onClose,
  onSend,
}: {
  open: boolean;
  onClose: () => void;
  onSend: (text: string) => void;
}) {
  const [text, setText] = useState('');
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title="Escrever na assembleia">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          onSend(text.trim());
          setText('');
          onClose();
        }}
      >
        <input
          ref={field}
          className="input"
          aria-label="Mensagem"
          maxLength={SPY_RULES.textMax}
          value={text}
          enterKeyHint="send"
          autoComplete="off"
          onChange={(e) => setText(e.target.value)}
        />
        <Button block type="submit" disabled={!text.trim()}>
          <Send size={18} /> Enviar
        </Button>
      </form>
    </Sheet>
  );
}

/** Silenciar ou denunciar alguém da sala. */
export function PersonSheet({
  room,
  seat,
  onClose,
  onReport,
}: {
  room: RoomState;
  seat: number | null;
  onClose: () => void;
  onReport: (seat: number, reason: string) => void;
}) {
  const muted = useMuted();
  const [why, setWhy] = useState(false);
  useEffect(() => setWhy(false), [seat]);
  const p = room.players.find((x) => x.seat === seat);
  if (!p) return null;
  const off = muted.has(p.seat);
  const me = room.players.find((x) => x.seat === room.you);
  return (
    <Sheet open onClose={onClose} title={why ? `Denunciar ${p.nickname}` : p.nickname}>
      <div className="stack">
        {why ? (
          <>
            <p className="sm">
              A moderação recebe o motivo e o que você leu na sala. A pessoa não é avisada.
            </p>
            {SPY_ABUSE_REASONS.map((r) => (
              <Button
                key={r.id}
                block
                variant="secondary"
                onClick={() => {
                  onReport(p.seat, r.id);
                  onClose();
                }}
              >
                {r.name}
              </Button>
            ))}
          </>
        ) : (
          <>
            <Button block variant="secondary" onClick={() => toggleMute(p.seat)}>
              {off ? <Volume2 size={18} /> : <VolumeX size={18} />}
              {off ? 'Voltar a ouvir' : 'Silenciar'}
            </Button>
            {p.test || me?.test ? null : (
              <Button block variant="danger" onClick={() => setWhy(true)}>
                <Flag size={18} /> Denunciar
              </Button>
            )}
            <p className="sm">Silenciar vale só para você e até sair da sala.</p>
          </>
        )}
      </div>
    </Sheet>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="spy-rule">
      <span>{label}</span>
      {children}
    </div>
  );
}
const YES = [
  { id: 'sim', label: 'Sim' },
  { id: 'nao', label: 'Não' },
] as const;

/** Regras da partida. Quem criou a sala muda; os outros só leem. */
export function RulesSheet({
  open,
  onClose,
  rules,
  editable,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  rules: SpyRoomRules;
  editable: boolean;
  onChange: (r: Partial<SpyRoomRules>) => void;
}) {
  const yes = (k: 'sabotage' | 'clues' | 'text', label: string) => (
    <Row label={label}>
      {editable ? (
        <Tabs
          tabs={[...YES]}
          value={rules[k] ? 'sim' : 'nao'}
          onChange={(v) => onChange({ [k]: v === 'sim' })}
        />
      ) : (
        <strong>{rules[k] ? 'Sim' : 'Não'}</strong>
      )}
    </Row>
  );
  const pick = <T extends string>(
    label: string,
    value: T,
    tabs: { id: T; label: string }[],
    set: (v: T) => void,
  ) => (
    <Row label={label}>
      {editable ? (
        <Tabs tabs={tabs} value={value} onChange={set} />
      ) : (
        <strong>{tabs.find((t) => t.id === value)?.label}</strong>
      )}
    </Row>
  );
  return (
    <Sheet open={open} onClose={onClose} title="Regras da partida">
      <div className="spy-rules">
        {pick(
          'Tarefas por pessoa',
          String(rules.tasks),
          SPY_TASK_COUNTS.map((n) => ({ id: String(n), label: String(n) })),
          (v) => onChange({ tasks: Number(v) as SpyRoomRules['tasks'] }),
        )}
        {pick(
          'Tempo da assembleia',
          String(rules.meeting),
          SPY_MEETING_SECONDS.map((n) => ({ id: String(n), label: `${n} s` })),
          (v) => onChange({ meeting: Number(v) as SpyRoomRules['meeting'] }),
        )}
        {pick(
          'Espera entre prisões',
          rules.wait,
          [
            { id: 'curta', label: 'Curta' },
            { id: 'normal', label: 'Normal' },
            { id: 'longa', label: 'Longa' },
          ],
          (wait) => onChange({ wait }),
        )}
        {yes('sabotage', 'Sabotagens')}
        {yes('clues', 'Pistas do dossiê')}
        {yes('text', 'Texto livre na assembleia')}
        <p className="sm">Espera curta ajuda os infiltrados, e longa ajuda os guardas. O prêmio não muda.</p>
      </div>
    </Sheet>
  );
}

/** Como o guarda aparece na partida (doc 39, seção 4). */
export function LookSheet({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const toast = useToast();
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<LookPreview | null>(null);
  const [stats, setStats] = useState<SpyStats | null>(null);
  const [look, setLook] = useState<SpyLookChoice>({ ...SPY_LOOK, seat: null });
  const [part, setPart] = useState<LookPart | 'seat'>('uniform');
  const [busy, setBusy] = useState(false);
  const latest = useRef(look);
  latest.current = look;
  useEffect(() => {
    if (!open) return;
    let gone = false;
    api<{ look: SpyLookChoice; stats: SpyStats }>('/spy/look')
      .then((r) => {
        if (gone) return;
        setLook(r.look);
        setStats(r.stats);
      })
      .catch((e: unknown) => !gone && toast(problem(e), 'danger'));
    void import('./look3d')
      .then(({ LookPreview }) => {
        if (gone || !canvas.current) return;
        view.current = new LookPreview(canvas.current);
        view.current.set(latest.current, latest.current.seat ?? 1);
      })
      // Sem 3D, a escolha continua funcionando pelos nomes.
      .catch(() => {});
    return () => {
      gone = true;
      view.current?.dispose();
      view.current = null;
    };
  }, [open, toast]);
  useEffect(() => view.current?.set(look, look.seat ?? 1), [look]);
  const save = async () => {
    setBusy(true);
    try {
      await api('/spy/look', { method: 'PUT', body: look });
      toast('Aparência salva', 'ok');
      onSaved?.();
      onClose();
    } catch (e) {
      toast(problem(e), 'danger');
    } finally {
      setBusy(false);
    }
  };
  const missing = stats ? lookProblem(look, stats) : null;
  const items: readonly LookItem[] = part === 'seat' ? [] : LOOK_PARTS[part].items;
  return (
    <Sheet open={open} onClose={onClose} title="Meu soldado" tall>
      <>
        <div className="spy-doll-box">
          <canvas ref={canvas} className="spy-doll" aria-label="Prévia do seu soldado" />
          <button
            className="iconbtn"
            aria-label="Sortear aparência"
            disabled={!stats}
            onClick={() => stats && setLook({ ...look, ...randomLook(stats, Math.random) })}
          >
            <Dices size={22} />
          </button>
        </div>
        <Tabs
          tabs={[
            ...LOOK_PART_IDS.map((id) => ({ id, label: LOOK_PARTS[id].name })),
            { id: 'seat' as const, label: 'Número' },
          ]}
          value={part}
          onChange={setPart}
        />
        <div className="talk stack look-list" key={part}>
          {!stats ? <Spinner /> : null}
          {part === 'seat' ? (
            <>
              <div className="spy-seats">
                {SEAT_COLORS.map((c, i) => (
                  <button
                    key={c}
                    className="spy-seat"
                    style={{ background: c }}
                    aria-label={`Número ${i + 1}`}
                    aria-pressed={look.seat === i + 1}
                    onClick={() => setLook({ ...look, seat: look.seat === i + 1 ? null : i + 1 })}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
              <p className="sm">Nos Infiltrados, você fica com ele se estiver livre na sala.</p>
            </>
          ) : (
            <div className="spy-opts">
              {items.map((item) => {
                const open = !!stats && lookOpen(item, stats);
                return (
                  <button
                    key={item.id}
                    className="spy-opt"
                    data-locked={!open || undefined}
                    aria-pressed={look[part] === item.id}
                    disabled={!stats}
                    onClick={() => setLook({ ...look, [part]: item.id })}
                  >
                    <span>
                      {open ? null : <Lock size={14} aria-label="Bloqueado" />} {item.name}
                    </span>
                    {!open && item.need && stats ? (
                      <small>
                        {item.need.text}
                        {item.need.n > 1
                          ? ` (${Math.min(stats[item.need.of], item.need.n)} de ${item.need.n})`
                          : ''}
                      </small>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
          <p className="sm">
            Toque num item bloqueado para ver como fica. A aparência não muda nada no jogo.
          </p>
        </div>
      </>
      <div className="sheet-foot">
        {missing ? <p className="sm">{missing}</p> : null}
        <Button block disabled={busy || !stats || !!missing} onClick={() => void save()}>
          Salvar
        </Button>
      </div>
    </Sheet>
  );
}

export function HowToSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Como jogar">
      <div className="spy-how">
        <h3>Guardas</h3>
        <p>
          Façam as tarefas marcadas em amarelo. A cada duas, você recebe uma pista verdadeira no seu dossiê. O
          lado vence com todas as tarefas feitas ou com os infiltrados afastados.
        </p>
        <h3>Infiltrados</h3>
        <p>
          Prendam os guardas sem testemunha e sabotem o prédio. O lado vence quando iguala o número de
          guardas, quando o tempo acaba ou quando ninguém desliga o alarme.
        </p>
        <h3>Assembleia</h3>
        <p>
          Quem acha alguém preso pode avisar, e cada pessoa toca o sino do Salão uma vez. Todos conversam e
          votam. O mais votado sai, e o empate não tira ninguém.
        </p>
        <h3>Quem fica fora</h3>
        <p>Observa a partida, conversa com quem também saiu e pode terminar as próprias tarefas.</p>
      </div>
    </Sheet>
  );
}

/** Convocação no grupo oficial do WhatsApp (só a administração, como nos eventos). */
export function GroupCallSheet({
  open,
  onClose,
  text: first,
}: {
  open: boolean;
  onClose: () => void;
  text: string;
}) {
  const toast = useToast();
  const [text, setText] = useState(first);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setText(first);
  }, [open, first]);
  const send = async () => {
    setBusy(true);
    try {
      await api('/admin/spy/call', { body: { text } });
      toast('Convocação enviada ao grupo', 'ok');
      onClose();
    } catch (e) {
      toast(problem(e), 'danger');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title="Chamar no grupo">
      <div className="stack">
        <Field label="Mensagem">
          <textarea
            className="input"
            rows={5}
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
        <p className="sm">Vai para o grupo oficial do WhatsApp, o mesmo dos eventos.</p>
        <Button block disabled={busy || text.trim().length < 10} onClick={() => void send()}>
          <Send size={18} /> Enviar ao grupo
        </Button>
      </div>
    </Sheet>
  );
}
