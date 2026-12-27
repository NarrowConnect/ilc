import { EVENT_CATEGORIES, eventInvite, eventWhen, type EventCategory, type EventPhase } from '@nd/shared';
import {
  Ban,
  CalendarDays,
  CalendarPlus,
  Check,
  ExternalLink,
  MapPin,
  Megaphone,
  Pencil,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import { when } from '../format';
import { refreshToday } from '../today';
import { Button, Card, Field, Pill, Sheet, Spinner, Toggle, useToast } from '../ui';
import { ConfirmButton } from '../ui/Hint';

interface DemocracyEvent {
  id: string;
  title: string;
  description: string;
  location: string;
  category: EventCategory;
  startsAt: string;
  durationMinutes: number;
  maxParticipants: number | null;
  url: string | null;
  phase: EventPhase;
  cancelReason: string | null;
  count: number;
  mine: boolean;
  lastCallAt?: string | null;
}
interface Data {
  next: DemocracyEvent[];
  past: DemocracyEvent[];
  group?: boolean;
}
type Run = (fn: () => Promise<unknown>, ok: string) => Promise<boolean>;

const PHASE: Record<EventPhase, { label: string; tone: 'info' | 'ok' | 'muted' }> = {
  agendado: { label: 'Agendado', tone: 'info' },
  acontecendo: { label: 'Acontecendo', tone: 'ok' },
  encerrado: { label: 'Encerrado', tone: 'muted' },
  cancelado: { label: 'Cancelado', tone: 'muted' },
};
const label = (c: EventCategory) => EVENT_CATEGORIES.find((x) => x.id === c)!.label;

/** Eventos da Democracia (doc 37): agenda, inscrição e, para a administração, convocação. */
export function Events({ isAdmin }: { isAdmin: boolean }) {
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState<DemocracyEvent | 'novo' | null>(null);
  const [calling, setCalling] = useState<DemocracyEvent | null>(null);
  const [people, setPeople] = useState<DemocracyEvent | null>(null);
  const [cancelling, setCancelling] = useState<DemocracyEvent | null>(null);

  const load = useCallback(() => {
    api<Data>('/events')
      .then((d) => {
        setData(d);
        setError('');
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const run: Run = async (fn, ok) => {
    try {
      await fn();
      toast(ok, 'ok');
      void refreshToday();
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
      return false;
    } finally {
      load();
    }
  };

  if (!data) return error ? <p className="err">{error}</p> : <Spinner />;
  return (
    <>
      {isAdmin ? (
        <Button block onClick={() => setForm('novo')}>
          <CalendarPlus size={18} /> Novo evento
        </Button>
      ) : null}
      {data.next.length === 0 ? (
        <div className="empty">
          <CalendarDays size={28} />
          <div>
            Nenhum evento marcado agora. Quando a administração marcar um, ele aparece aqui e em “Para você
            hoje”.
          </div>
        </div>
      ) : null}
      {data.next.map((e) => (
        <EventCard
          key={e.id}
          e={e}
          isAdmin={isAdmin}
          run={run}
          onEdit={() => setForm(e)}
          onCall={() => setCalling(e)}
          onPeople={() => setPeople(e)}
          onCancel={() => setCancelling(e)}
        />
      ))}
      {data.past.length ? (
        <>
          <div className="sec">Já aconteceram</div>
          <div className="list">
            {data.past.map((e) => (
              <button
                className="it"
                key={e.id}
                disabled={!isAdmin}
                onClick={() => setPeople(e)}
                style={{ opacity: 1 }}
              >
                <span className="grow">
                  <span className="h">{e.title}</span>
                  <span className="sm" style={{ display: 'block' }}>
                    {when(e.startsAt)}, {e.count} {e.count === 1 ? 'inscrito' : 'inscritos'}
                  </span>
                </span>
                {e.phase === 'cancelado' ? <Pill tone="muted">Cancelado</Pill> : null}
              </button>
            ))}
          </div>
        </>
      ) : null}

      <Sheet
        open={!!form}
        onClose={() => setForm(null)}
        title={form === 'novo' ? 'Novo evento' : 'Editar evento'}
        tall
      >
        {form ? (
          <EventForm
            key={form === 'novo' ? 'novo' : form.id}
            event={form === 'novo' ? null : form}
            run={run}
            onDone={() => setForm(null)}
          />
        ) : null}
      </Sheet>
      <Sheet open={!!calling} onClose={() => setCalling(null)} title="Convocar" tall>
        {calling ? (
          <CallForm e={calling} group={!!data.group} run={run} onDone={() => setCalling(null)} />
        ) : null}
      </Sheet>
      <Sheet open={!!people} onClose={() => setPeople(null)} title="Inscritos" tall>
        {people ? <People id={people.id} /> : null}
      </Sheet>
      <Sheet open={!!cancelling} onClose={() => setCancelling(null)} title="Cancelar evento">
        {cancelling ? <CancelForm e={cancelling} run={run} onDone={() => setCancelling(null)} /> : null}
      </Sheet>
    </>
  );
}

function EventCard({
  e,
  isAdmin,
  run,
  onEdit,
  onCall,
  onPeople,
  onCancel,
}: {
  e: DemocracyEvent;
  isAdmin: boolean;
  run: Run;
  onEdit: () => void;
  onCall: () => void;
  onPeople: () => void;
  onCancel: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const full = !!e.maxParticipants && e.count >= e.maxParticipants;
  const go = async (going: boolean) => {
    setBusy(true);
    await run(
      () => api(`/events/${e.id}/enrollment`, { method: 'PUT', body: { going } }),
      going ? 'Inscrição confirmada' : 'Inscrição cancelada',
    );
    setBusy(false);
  };
  const open = e.phase === 'agendado';
  return (
    <Card>
      <div className="stack" style={{ gap: 10 }}>
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <h3 className="h" style={{ margin: 0, fontSize: 18, overflowWrap: 'anywhere' }}>
            {e.title}
          </h3>
          <Pill tone={PHASE[e.phase].tone}>{open ? label(e.category) : PHASE[e.phase].label}</Pill>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <CalendarDays size={18} color="var(--muted)" /> {eventWhen(new Date(e.startsAt))}
        </div>
        {e.location ? (
          <div className="row" style={{ gap: 8 }}>
            <MapPin size={18} color="var(--muted)" />
            <span className="grow" style={{ overflowWrap: 'anywhere' }}>
              {e.location}
            </span>
          </div>
        ) : null}
        <div className="row" style={{ gap: 8 }}>
          <Users size={18} color="var(--muted)" />
          {e.maxParticipants
            ? `${e.count} de ${e.maxParticipants} vagas ocupadas`
            : `${e.count} ${e.count === 1 ? 'inscrito' : 'inscritos'}`}
        </div>
        {e.description ? (
          <p className="sm" style={{ margin: 0, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
            {e.description}
          </p>
        ) : null}
        {e.cancelReason ? (
          <p className="sm" style={{ margin: 0 }}>
            Motivo: {e.cancelReason}
          </p>
        ) : null}
        {e.url && e.phase !== 'cancelado' ? (
          <a className="btn btn-secondary btn-block" href={e.url} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={18} /> Abrir link
          </a>
        ) : null}
        {open && !e.mine ? (
          <Button block disabled={busy || full} onClick={() => go(true)}>
            <UserPlus size={18} /> {full ? 'Vagas esgotadas' : 'Quero participar'}
          </Button>
        ) : null}
        {e.mine && e.phase !== 'cancelado' ? (
          <div className="between">
            <span className="row" style={{ gap: 8, color: 'var(--ok)' }}>
              <Check size={18} /> Você está inscrito
            </span>
            {open ? (
              <button className="linkish" disabled={busy} onClick={() => go(false)}>
                Desistir
              </button>
            ) : null}
          </div>
        ) : null}
        {isAdmin && e.phase !== 'cancelado' ? (
          <>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button className="chip" onClick={onCall}>
                <Megaphone size={16} /> Convocar
              </button>
              <button className="chip" onClick={onPeople}>
                <Users size={16} /> Inscritos
              </button>
              {open ? (
                <button className="chip" onClick={onEdit}>
                  <Pencil size={16} /> Editar
                </button>
              ) : null}
              <button className="chip" onClick={onCancel}>
                <Ban size={16} /> Cancelar
              </button>
            </div>
            {e.lastCallAt ? <div className="sm">Última convocação: {when(e.lastCallAt)}</div> : null}
          </>
        ) : null}
      </div>
    </Card>
  );
}

const DURATIONS = [
  [30, '30 minutos'],
  [60, '1 hora'],
  [120, '2 horas'],
  [180, '3 horas'],
  [240, '4 horas'],
  [480, '8 horas'],
  [1440, '1 dia'],
  [2880, '2 dias'],
] as const;
/** O campo de data usa o horário do aparelho. */
const toLocal = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

function EventForm({ event, run, onDone }: { event: DemocracyEvent | null; run: Run; onDone: () => void }) {
  const [f, setF] = useState({
    title: event?.title ?? '',
    startsAt: event ? toLocal(event.startsAt) : '',
    durationMinutes: event?.durationMinutes ?? 120,
    location: event?.location ?? '',
    category: event?.category ?? ('civico' as EventCategory),
    max: event?.maxParticipants?.toString() ?? '',
    url: event?.url ?? '',
    description: event?.description ?? '',
  });
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const save = async (ev: FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    const { max, url, startsAt, ...rest } = f;
    const body = {
      ...rest,
      startsAt: new Date(startsAt).toISOString(),
      maxParticipants: max ? Number(max) : null,
      url: url.trim() || null,
    };
    const ok = await run(
      () =>
        api(event ? `/admin/events/${event.id}` : '/admin/events', { method: event ? 'PUT' : 'POST', body }),
      event ? 'Evento atualizado' : 'Evento publicado',
    );
    setBusy(false);
    if (ok) onDone();
  };
  return (
    <form className="stack" onSubmit={save}>
      <Field label="Título">
        <input
          className="input"
          required
          minLength={3}
          maxLength={120}
          value={f.title}
          onChange={(e) => set({ title: e.target.value })}
        />
      </Field>
      <Field label="Data e hora">
        <input
          className="input"
          type="datetime-local"
          required
          value={f.startsAt}
          onChange={(e) => set({ startsAt: e.target.value })}
        />
      </Field>
      <Field label="Duração">
        <select
          className="input"
          value={f.durationMinutes}
          onChange={(e) => set({ durationMinutes: Number(e.target.value) })}
        >
          {DURATIONS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Local">
        <input
          className="input"
          maxLength={160}
          value={f.location}
          onChange={(e) => set({ location: e.target.value })}
        />
      </Field>
      <Field label="Categoria">
        <select
          className="input"
          value={f.category}
          onChange={(e) => set({ category: e.target.value as EventCategory })}
        >
          {EVENT_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Vagas (vazio: sem limite)">
        <input
          className="input"
          type="number"
          inputMode="numeric"
          min={1}
          max={100000}
          value={f.max}
          onChange={(e) => set({ max: e.target.value })}
        />
      </Field>
      <Field label="Link (opcional)">
        <input
          className="input"
          type="url"
          placeholder="https://"
          maxLength={500}
          value={f.url}
          onChange={(e) => set({ url: e.target.value })}
        />
      </Field>
      <Field label="Descrição">
        <textarea
          className="input"
          rows={4}
          maxLength={2000}
          value={f.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </Field>
      <Button block type="submit" disabled={busy}>
        {event ? 'Salvar' : 'Publicar evento'}
      </Button>
    </form>
  );
}

function CallForm({
  e,
  group,
  run,
  onDone,
}: {
  e: DemocracyEvent;
  group: boolean;
  run: Run;
  onDone: () => void;
}) {
  const [text, setText] = useState(() =>
    eventInvite({ ...e, startsAt: new Date(e.startsAt) }, `${location.origin}/governo#eventos`),
  );
  const [toGroup, setToGroup] = useState(group);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    const ok = await run(
      () => api(`/admin/events/${e.id}/call`, { method: 'POST', body: { text, group: toGroup } }),
      toGroup ? 'Convocação enviada ao grupo' : 'Inscritos convocados',
    );
    setBusy(false);
    if (ok) onDone();
  };
  const people = `Também sai um aviso no celular dos inscritos que ligaram os avisos (${e.count} ${e.count === 1 ? 'inscrito' : 'inscritos'}).`;
  return (
    <div className="stack">
      <div className="between">
        <div>
          <div className="h">Grupo do WhatsApp</div>
          {group ? null : <div className="sm">Ainda não configurado no servidor.</div>}
        </div>
        {group ? (
          <Toggle label="Enviar ao grupo do WhatsApp" checked={toGroup} onChange={setToGroup} />
        ) : null}
      </div>
      {toGroup ? (
        <Field label="Mensagem do grupo">
          <textarea
            className="input"
            rows={12}
            maxLength={3000}
            value={text}
            onChange={(x) => setText(x.target.value)}
          />
        </Field>
      ) : null}
      <p className="sm" style={{ margin: 0 }}>
        {people}
      </p>
      <ConfirmButton
        disabled={busy || text.trim().length < 10}
        info={{
          icon: <Megaphone />,
          title: toGroup ? 'Enviar ao grupo?' : 'Convocar os inscritos?',
          text: toGroup
            ? `A mensagem vai para todos do grupo oficial. ${people}`
            : `Sai um aviso no celular dos inscritos que ligaram os avisos (${e.count}).`,
          action: { label: 'Convocar', run: send },
        }}
      >
        {busy ? 'Enviando…' : 'Convocar'}
      </ConfirmButton>
    </div>
  );
}

function People({ id }: { id: string }) {
  const [d, setD] = useState<{
    people: { userId: string; name: string; nickname: string; at: string }[];
    calls: { id: string; toGroup: boolean; status: string; at: string; by: string | null }[];
  } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    api<NonNullable<typeof d>>(`/admin/events/${id}/people`)
      .then(setD)
      .catch((e: Error) => setError(e.message));
  }, [id]);
  if (!d) return error ? <p className="err">{error}</p> : <Spinner />;
  return (
    <div className="stack">
      {d.people.length === 0 ? <div className="empty">Ninguém se inscreveu ainda.</div> : null}
      <div className="list">
        {d.people.map((p) => (
          <div className="it" key={p.userId}>
            <span className="grow">
              <span className="h">{p.name}</span>
              <span className="sm" style={{ display: 'block' }}>
                @{p.nickname}
              </span>
            </span>
            <span className="sm">{when(p.at)}</span>
          </div>
        ))}
      </div>
      {d.calls.length ? (
        <>
          <div className="sec">Convocações</div>
          <div className="list">
            {d.calls.map((c) => (
              <div className="it" key={c.id}>
                <span className="grow">
                  <span className="h">{c.toGroup ? 'Grupo e inscritos' : 'Só inscritos'}</span>
                  <span className="sm" style={{ display: 'block' }}>
                    {when(c.at)}
                    {c.by ? `, @${c.by}` : ''}
                  </span>
                </span>
                {c.status === 'enviada' ? null : (
                  <Pill tone="warn">{c.status === 'falhou' ? 'Falhou' : 'Sem confirmação'}</Pill>
                )}
              </div>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

function CancelForm({ e, run, onDone }: { e: DemocracyEvent; run: Run; onDone: () => void }) {
  const [reason, setReason] = useState('');
  return (
    <div className="stack">
      <p className="sm" style={{ margin: 0 }}>
        {e.title}. Não dá para desfazer. Os inscritos são avisados.
      </p>
      <Field label="Motivo">
        <input className="input" maxLength={300} value={reason} onChange={(x) => setReason(x.target.value)} />
      </Field>
      <Button
        block
        variant="danger"
        disabled={reason.trim().length < 3}
        onClick={async () => {
          if (
            await run(
              () => api(`/admin/events/${e.id}/cancel`, { method: 'POST', body: { reason } }),
              'Evento cancelado',
            )
          )
            onDone();
        }}
      >
        Cancelar o evento
      </Button>
    </div>
  );
}
