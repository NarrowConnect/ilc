import {
  CIVIC_CATEGORIES,
  ICF_TREATMENT,
  ILC_CLASS_LABEL,
  MERIT_AREA_IDS,
  MERIT_AREA_LABEL,
  MERIT_GRADES,
  categoryLabel,
  type IlcClass,
  type MeritArea,
} from '@nd/shared';
import { Scale, ShieldAlert, CircleCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { when } from '../format';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Button, Card, Field, Pill, ProgressBar, Sheet, Spinner, Tabs, useToast } from '../ui';
import { useExplain } from '../ui/Hint';

interface Appeal {
  id: string;
  kind: 'advertencia' | 'perda_pontos' | 'novas_provas';
  text: string;
  status: 'aberto' | 'decidido';
  outcome: 'deferido' | 'parcial' | 'indeferido' | 'reaberto' | null;
  decision: string | null;
  partialPoints: number | null;
}
interface CaseView {
  id: string;
  system: 'sarc' | 'sift';
  type: string;
  category: number;
  status: 'aberto' | 'defendido' | 'decidido' | 'revertido' | 'arquivado';
  evidence: string;
  openedAt: string;
  defenseDeadline: string;
  defense: string | null;
  outcome: 'advertencia' | 'penalidade' | null;
  decision: string | null;
  decidedAt: string | null;
  warningNumber: number | null;
  expiresAt: string | null;
  pointsApplied: number;
  regularizedAt: string | null;
  rehabilitatedAt: string | null;
}
interface Mine {
  score: number;
  class: IlcClass;
  suspendedPoints: number;
  icf: { score: number; class: IlcClass; suspendedPoints: number };
  pending: number;
  appealDays: { advertencia: number; perda_pontos: number };
  cases: (CaseView & { appeals: Appeal[] })[];
}
interface AdminCase extends CaseView {
  email: string;
  openedBy: string;
  decidedBy: string | null;
}
interface AdminAppeal {
  id: string;
  email: string;
  kind: Appeal['kind'];
  text: string;
  case: CaseView;
  openedBy: string;
  decidedBy: string | null;
}
interface TypeRow {
  id: string;
  name: string;
  category: number;
  system: 'sarc' | 'sift';
  active: boolean;
}
interface Admin {
  cases: AdminCase[];
  appeals: AdminAppeal[];
  types: TypeRow[];
}

const STATUS: Record<CaseView['status'], { label: string; tone: 'ok' | 'gold' | 'info' | 'muted' | 'warn' }> =
  {
    aberto: { label: 'Aguardando defesa', tone: 'warn' },
    defendido: { label: 'Defesa enviada', tone: 'info' },
    decidido: { label: 'Decidido', tone: 'gold' },
    revertido: { label: 'Revertido', tone: 'ok' },
    arquivado: { label: 'Arquivado', tone: 'muted' },
  };
const KIND: Record<Appeal['kind'], string> = {
  advertencia: 'Contestação de advertência',
  perda_pontos: 'Contestação de perda de pontos',
  novas_provas: 'Revisão por novas provas',
};
const OUTCOME = {
  deferido: 'Deferido',
  parcial: 'Deferido em parte',
  indeferido: 'Indeferido',
  reaberto: 'Caso reaberto',
};
const CLASS_TONE: Record<IlcClass, 'ok' | 'gold' | 'warn' | 'danger'> = {
  A: 'ok',
  B: 'ok',
  C: 'gold',
  D: 'warn',
  E: 'danger',
};

type Act = (fn: () => Promise<unknown>, ok?: string) => Promise<void>;

/** Justiça cívica: registro do cidadão (ILC), defesa e recursos; para admins, o SARC e o SRR. Doc 24. */
export function Justice() {
  const { me } = useSession();
  const isAdmin = !!me?.user.roles.includes('admin');
  const toast = useToast();
  const [mine, setMine] = useState<Mine | null>(null);
  const [admin, setAdmin] = useState<Admin | null>(null);
  const explain = useExplain();
  const [tab, setTab] = useState<'meu' | 'casos' | 'recursos' | 'catalogo'>('meu');
  const load = useCallback(() => {
    api<Mine>('/civic').then(setMine);
    if (isAdmin) api<Admin>('/admin/civic').then(setAdmin);
  }, [isAdmin]);
  useEffect(load, [load]);
  const act: Act = async (fn, ok) => {
    try {
      await fn();
      if (ok) toast(ok, 'ok');
      load();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
    }
  };
  if (!mine) return <Spinner />;
  return (
    <>
      <TopBar title="Justiça cívica" back />
      <main className="page">
        <div className="grid2">
          {(
            [
              [
                'Conduta (ILC)',
                mine.score,
                mine.class,
                `Só você e a administração veem. Começa em 100, não se mistura com Đ, XP, carreira ou mérito, e recorrer nunca penaliza.${mine.suspendedPoints > 0 ? ` ${mine.suspendedPoints} ponto(s) estão suspensos enquanto o recurso é analisado.` : ''}`,
              ],
              [
                'Fiscal (ICF)',
                mine.icf.score,
                mine.icf.class,
                `Tratamento: ${ICF_TREATMENT[mine.icf.class]}. Erro corrigido no prazo não gera perda, e falta de dinheiro, por si só, não é fraude. O ICF não altera o ILC nem o mérito.`,
              ],
            ] as const
          ).map(([label, score, cls, text]) => (
            <button
              className="card score"
              key={label}
              onClick={() => explain({ icon: <Scale />, title: label, text })}
            >
              <span className="sm">{label}</span>
              <span className="between">
                <b className="big">{score}</b>
                <Pill tone={CLASS_TONE[cls]}>{cls}</Pill>
              </span>
              <ProgressBar value={score} max={100} />
              <span className="sm">{ILC_CLASS_LABEL[cls]}</span>
            </button>
          ))}
        </div>
        <MeritCard act={act} />
        {isAdmin && (
          <Tabs
            tabs={[
              { id: 'meu', label: 'Meu registro' },
              { id: 'casos', label: 'Casos' },
              {
                id: 'recursos',
                label: `Recursos${admin?.appeals.length ? ` (${admin.appeals.length})` : ''}`,
              },
              { id: 'catalogo', label: 'Catálogo' },
            ]}
            value={tab}
            onChange={setTab}
          />
        )}
        {tab === 'meu' && <Mine mine={mine} act={act} />}
        {tab === 'casos' && admin && <Cases admin={admin} act={act} me={me!.user.id} />}
        {tab === 'recursos' && admin && <Appeals admin={admin} act={act} me={me!.user.id} />}
        {tab === 'catalogo' && admin && <Catalog admin={admin} act={act} />}
      </main>
    </>
  );
}

function Mine({ mine, act }: { mine: Mine; act: Act }) {
  if (mine.cases.length === 0)
    return (
      <div className="row">
        <CircleCheck size={24} color="var(--ok)" />
        <span>Nenhuma notificação. Seu registro está limpo.</span>
      </div>
    );
  return (
    <>
      {mine.cases.map((k) => (
        <MyCase key={k.id} k={k} appealDays={mine.appealDays} act={act} />
      ))}
    </>
  );
}

function MyCase({
  k,
  appealDays,
  act,
}: {
  k: Mine['cases'][number];
  appealDays: Mine['appealDays'];
  act: Act;
}) {
  const [defense, setDefense] = useState('');
  const [appeal, setAppeal] = useState('');
  const open = k.appeals.find((a) => a.status === 'aberto');
  const canDefend =
    (k.status === 'aberto' || k.status === 'defendido') && new Date(k.defenseDeadline) > new Date();
  const decided = k.status === 'decidido';
  const kind: Appeal['kind'] = k.outcome === 'penalidade' ? 'perda_pontos' : 'advertencia';
  const st = STATUS[k.status];
  return (
    <Card
      title={
        <span className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {k.type} <Pill tone={st.tone}>{st.label}</Pill>
        </span>
      }
    >
      <div className="sm">
        {k.system === 'sift' ? 'Fiscal' : 'Cívica'}, {categoryLabel(k.category)}, notificado em{' '}
        {when(k.openedAt)}
      </div>
      <p className="sm">
        <b>Prova apresentada:</b> {k.evidence}
      </p>
      {k.defense && (
        <p className="sm">
          <b>Sua defesa:</b> {k.defense}
        </p>
      )}
      {canDefend && (
        <>
          <p className="sm">
            Você pode se defender até {when(k.defenseDeadline)}. Nenhuma sanção sai sem a sua defesa ou o fim
            do prazo.
          </p>
          <Field label={k.defense ? 'Atualizar a defesa' : 'Sua defesa'}>
            <textarea
              className="input"
              rows={3}
              maxLength={2000}
              value={defense}
              onChange={(e) => setDefense(e.target.value)}
            />
          </Field>
          <Button
            block
            disabled={defense.trim().length < 10}
            onClick={() =>
              act(
                () => api(`/civic/cases/${k.id}/defense`, { method: 'POST', body: { defense } }),
                'Defesa enviada',
              ).then(() => setDefense(''))
            }
          >
            Enviar defesa
          </Button>
        </>
      )}
      {decided && (
        <>
          <p className="sm">
            <b>Decisão:</b>{' '}
            {k.outcome === 'advertencia'
              ? `${k.warningNumber}ª advertência (válida até ${k.expiresAt ? when(k.expiresAt) : '–'}), sem perda de pontos.`
              : `perda de ${k.pointsApplied} ponto(s) de ILC.`}{' '}
            {k.decision}
          </p>
          {k.regularizedAt && (
            <p className="sm">
              Regularizado em {when(k.regularizedAt)}.{' '}
              {k.rehabilitatedAt
                ? `Pontos devolvidos pela reabilitação em ${when(k.rehabilitatedAt)}.`
                : 'A reabilitação conta a partir daí.'}
            </p>
          )}
        </>
      )}
      {k.appeals.map((a) => (
        <div key={a.id} className="sm" style={{ margin: '6px 0' }}>
          <b>{KIND[a.kind]}:</b> {a.text}
          <br />
          {a.status === 'aberto' ? (
            <Pill tone="info">Em análise no SRR</Pill>
          ) : (
            <>
              <Pill tone="muted">{OUTCOME[a.outcome!]}</Pill> {a.decision}
              {a.partialPoints ? ` (${a.partialPoints} ponto(s) devolvidos)` : ''}
            </>
          )}
        </div>
      ))}
      {decided && !open && (
        <>
          <Field
            label={`Recorrer ao SRR (prazo de ${kind === 'perda_pontos' ? appealDays.perda_pontos : appealDays.advertencia} dias; depois disso, só com novas provas)`}
          >
            <textarea
              className="input"
              rows={3}
              maxLength={2000}
              value={appeal}
              onChange={(e) => setAppeal(e.target.value)}
            />
          </Field>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {(['contestar', 'novas_provas'] as const).map((m) => (
              <Button
                key={m}
                variant={m === 'contestar' ? 'primary' : 'ghost'}
                disabled={appeal.trim().length < 20}
                onClick={() =>
                  act(
                    () =>
                      api(`/civic/cases/${k.id}/appeal`, {
                        method: 'POST',
                        body: { kind: m === 'contestar' ? kind : 'novas_provas', text: appeal },
                      }),
                    'Recurso enviado',
                  ).then(() => setAppeal(''))
                }
              >
                {m === 'contestar' ? 'Contestar' : 'Enviar novas provas'}
              </Button>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

function Cases({ admin, act, me }: { admin: Admin; act: Act; me: string }) {
  const [form, setForm] = useState({
    userEmail: '',
    typeId: admin.types.find((t) => t.active)?.id ?? '',
    evidence: '',
  });
  return (
    <>
      <Card title="Abrir caso (SARC)">
        <p className="sm">
          Só conduta tipificada no catálogo e comprovada. O cidadão é notificado e tem prazo para se defender.
        </p>
        <Field label="E-mail do cidadão">
          <input
            className="input"
            value={form.userEmail}
            onChange={(e) => setForm({ ...form, userEmail: e.target.value })}
          />
        </Field>
        <Field label="Infração">
          <select
            className="input"
            value={form.typeId}
            onChange={(e) => setForm({ ...form, typeId: e.target.value })}
          >
            {admin.types
              .filter((t) => t.active)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.system === 'sift' ? 'Fiscal' : 'Cívica'}, {categoryLabel(t.category)}, {t.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Prova">
          <textarea
            className="input"
            rows={3}
            maxLength={2000}
            value={form.evidence}
            onChange={(e) => setForm({ ...form, evidence: e.target.value })}
          />
        </Field>
        <Button
          block
          disabled={!form.userEmail || form.evidence.trim().length < 20}
          onClick={() =>
            act(
              () => api('/admin/civic/cases', { method: 'POST', body: form }),
              'Caso aberto e cidadão notificado',
            ).then(() => setForm({ ...form, evidence: '' }))
          }
        >
          Abrir caso
        </Button>
      </Card>
      {admin.cases.map((k) => (
        <AdminCaseCard key={k.id} k={k} act={act} me={me} />
      ))}
    </>
  );
}

function AdminCaseCard({ k, act, me }: { k: AdminCase; act: Act; me: string }) {
  const [decision, setDecision] = useState('');
  const [note, setNote] = useState('');
  const st = STATUS[k.status];
  const ready =
    k.status === 'defendido' || (k.status === 'aberto' && new Date(k.defenseDeadline) < new Date());
  const decide = (action: 'arquivar' | 'advertir' | 'penalizar') =>
    act(
      () => api(`/admin/civic/cases/${k.id}/decide`, { method: 'POST', body: { action, decision } }),
      'Decisão registrada',
    ).then(() => setDecision(''));
  return (
    <Card
      title={
        <span className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {k.type} <Pill tone={st.tone}>{st.label}</Pill>
        </span>
      }
    >
      <div className="sm">
        {k.email}, {categoryLabel(k.category)}, aberto em {when(k.openedAt)}
        {k.openedBy === me ? ', aberto por você' : ''}
      </div>
      <p className="sm">
        <b>Prova:</b> {k.evidence}
      </p>
      {k.defense && (
        <p className="sm">
          <b>Defesa:</b> {k.defense}
        </p>
      )}
      {!ready && (k.status === 'aberto' || k.status === 'defendido') && (
        <p className="sm">
          Defesa aberta até {when(k.defenseDeadline)}. A decisão só sai depois da defesa ou do prazo.
        </p>
      )}
      {ready && (
        <>
          <Field label="Decisão fundamentada">
            <textarea
              className="input"
              rows={2}
              maxLength={2000}
              value={decision}
              onChange={(e) => setDecision(e.target.value)}
            />
          </Field>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <Button variant="ghost" disabled={decision.trim().length < 10} onClick={() => decide('arquivar')}>
              Arquivar
            </Button>
            <Button disabled={decision.trim().length < 10} onClick={() => decide('advertir')}>
              Advertir
            </Button>
            <Button
              variant="ghost"
              disabled={decision.trim().length < 10}
              onClick={() => decide('penalizar')}
            >
              Penalizar
            </Button>
          </div>
        </>
      )}
      {k.status === 'decidido' && (
        <p className="sm">
          <b>
            {k.outcome === 'advertencia'
              ? `${k.warningNumber}ª advertência`
              : `Penalidade de ${k.pointsApplied} ponto(s)`}
            :
          </b>{' '}
          {k.decision}
        </p>
      )}
      {k.status === 'decidido' && k.outcome === 'penalidade' && !k.regularizedAt && (
        <>
          <Field label="Confirmar regularização (inicia o PNR)">
            <input
              className="input"
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <Button
            variant="ghost"
            disabled={note.trim().length < 10}
            onClick={() =>
              act(
                () => api(`/admin/civic/cases/${k.id}/regularize`, { method: 'POST', body: { note } }),
                'Regularização registrada',
              ).then(() => setNote(''))
            }
          >
            Registrar regularização
          </Button>
        </>
      )}
    </Card>
  );
}

function Appeals({ admin, act, me }: { admin: Admin; act: Act; me: string }) {
  if (admin.appeals.length === 0) return <div className="empty">Nenhum recurso aguardando julgamento.</div>;
  return (
    <>
      {admin.appeals.map((a) => (
        <AppealCard key={a.id} a={a} act={act} me={me} />
      ))}
    </>
  );
}

function AppealCard({ a, act, me }: { a: AdminAppeal; act: Act; me: string }) {
  const [decision, setDecision] = useState('');
  const [partial, setPartial] = useState('');
  const blocked = a.openedBy === me || a.decidedBy === me;
  const judge = (outcome: keyof typeof OUTCOME) =>
    act(
      () =>
        api(`/admin/civic/appeals/${a.id}/decide`, {
          method: 'POST',
          body: { outcome, decision, partialPoints: outcome === 'parcial' ? Number(partial) : undefined },
        }),
      'Recurso julgado',
    ).then(() => setDecision(''));
  return (
    <Card
      title={
        <span className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {KIND[a.kind]} <Pill tone="info">Em análise</Pill>
        </span>
      }
    >
      <div className="sm">
        {a.email}, {a.case.type}, {categoryLabel(a.case.category)}
      </div>
      <p className="sm">
        <b>Decisão recorrida:</b>{' '}
        {a.case.outcome === 'advertencia'
          ? `${a.case.warningNumber}ª advertência`
          : `perda de ${a.case.pointsApplied} ponto(s)`}
        . {a.case.decision}
      </p>
      <p className="sm">
        <b>Recurso:</b> {a.text}
      </p>
      {blocked ? (
        <p className="sm">
          <ShieldAlert size={14} /> Você abriu ou decidiu este caso e não pode julgar o recurso (independência
          do SRR). Outro administrador precisa julgá-lo.
        </p>
      ) : (
        <>
          <Field label="Decisão fundamentada">
            <textarea
              className="input"
              rows={2}
              maxLength={2000}
              value={decision}
              onChange={(e) => setDecision(e.target.value)}
            />
          </Field>
          {a.case.outcome === 'penalidade' && (
            <Field label="Pontos devolvidos (só no deferimento parcial)">
              <input
                className="input"
                inputMode="numeric"
                value={partial}
                onChange={(e) => setPartial(e.target.value.replace(/\D/g, ''))}
              />
            </Field>
          )}
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <Button disabled={decision.trim().length < 10} onClick={() => judge('deferido')}>
              Deferir
            </Button>
            {a.case.outcome === 'penalidade' && (
              <Button
                variant="ghost"
                disabled={decision.trim().length < 10 || !partial}
                onClick={() => judge('parcial')}
              >
                Deferir em parte
              </Button>
            )}
            <Button
              variant="ghost"
              disabled={decision.trim().length < 10}
              onClick={() => judge('indeferido')}
            >
              Indeferir
            </Button>
            <Button variant="ghost" disabled={decision.trim().length < 10} onClick={() => judge('reaberto')}>
              Reabrir por falta de provas
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

function Catalog({ admin, act }: { admin: Admin; act: Act }) {
  const [f, setF] = useState({ id: '', name: '', category: 1, system: 'sarc' as 'sarc' | 'sift' });
  return (
    <>
      <Card title="Catálogo de infrações">
        <p className="sm">
          <Scale size={14} /> Legalidade: só se pune o que está aqui. Não entram opiniões, críticas, crenças
          nem a conduta privada fora do jogo.
        </p>
        {admin.types.map((t) => (
          <div className="between" key={t.id} style={{ margin: '6px 0' }}>
            <span>
              {t.system === 'sift' ? 'Fiscal' : 'Cívica'}, {categoryLabel(t.category)}, {t.name}
            </span>
            <Button
              variant="ghost"
              onClick={() =>
                act(() =>
                  api(`/admin/civic/types/${t.id}`, {
                    method: 'PUT',
                    body: { name: t.name, category: t.category, system: t.system, active: !t.active },
                  }),
                )
              }
            >
              {t.active ? 'Desativar' : 'Ativar'}
            </Button>
          </div>
        ))}
      </Card>
      <Card title="Nova infração">
        <Field label="Código (minúsculas e _)">
          <input
            className="input"
            value={f.id}
            maxLength={40}
            onChange={(e) => setF({ ...f, id: e.target.value.toLowerCase() })}
          />
        </Field>
        <Field label="Nome">
          <input
            className="input"
            value={f.name}
            maxLength={120}
            onChange={(e) => setF({ ...f, name: e.target.value })}
          />
        </Field>
        <Field label="Categoria">
          <select
            className="input"
            value={f.category}
            onChange={(e) => setF({ ...f, category: Number(e.target.value) })}
          >
            {CIVIC_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Button
          block
          disabled={!/^[a-z0-9_]{3,40}$/.test(f.id) || f.name.trim().length < 3}
          onClick={() =>
            act(
              () =>
                api(`/admin/civic/types/${f.id}`, {
                  method: 'PUT',
                  body: { name: f.name, category: f.category, system: f.system },
                }),
              'Infração salva',
            ).then(() => setF({ id: '', name: '', category: 1, system: 'sarc' }))
          }
        >
          Salvar infração
        </Button>
      </Card>
    </>
  );
}

interface MeritData {
  pmc: number;
  grade: number;
  nextGrade: { grade: number; pmc: number } | null;
  awards: {
    id: number;
    certificate: string;
    area: MeritArea;
    category: number;
    pmc: number;
    title: string;
    createdAt: string;
  }[];
  nominations: { id: string; area: MeritArea; status: 'pendente' | 'homologada' | 'rejeitada' }[];
}

/** SRMC: PMC, grau, certificados e indicação de mérito (doc 26). */
function MeritCard({ act }: { act: Act }) {
  const [m, setM] = useState<MeritData | null>(null);
  const [f, setF] = useState({
    nomineeEmail: '',
    area: 'social' as MeritArea,
    category: 1,
    justification: '',
  });
  const [form, setForm] = useState(false);
  const load = useCallback(() => {
    api<MeritData>('/merit').then(setM);
  }, []);
  useEffect(load, [load]);
  if (!m) return null;
  return (
    <Card title="Mérito cívico (PMC)">
      <div className="between">
        <div>
          <div className="lbl">Seu PMC</div>
          <div className="big">{m.pmc}</div>
        </div>
        <Pill tone={m.grade ? 'gold' : 'muted'}>
          {m.grade ? `Grau ${m.grade}, ${MERIT_GRADES[m.grade - 1]}` : 'Sem grau ainda'}
        </Pill>
      </div>
      <p className="sm">
        O PMC é raro: só vem de um mérito homologado. Não se compra, não se transfere, não vira Đ, não se
        perde e não dá privilégio.
        {m.nextGrade ? ` Próximo grau (${m.nextGrade.grade}): ${m.nextGrade.pmc} PMC.` : ''}
      </p>
      {m.awards.map((a) => (
        <div className="between sm" key={a.id} style={{ margin: '4px 0' }}>
          <span>
            {a.certificate}, {a.title} ({MERIT_AREA_LABEL[a.area]})
          </span>
          <b>+{a.pmc}</b>
        </div>
      ))}
      {m.nominations.length > 0 && (
        <p className="sm">
          Suas indicações: {m.nominations.map((n) => `${MERIT_AREA_LABEL[n.area]} (${n.status})`).join(', ')}.
        </p>
      )}
      <Button block variant="secondary" style={{ marginTop: 12 }} onClick={() => setForm(true)}>
        Indicar um mérito
      </Button>
      <Sheet open={form} onClose={() => setForm(false)} title="Indicar um mérito" tall solid>
        <div className="stack">
          <Field label="E-mail do cidadão (deixe vazio para indicar você)">
            <input
              className="input"
              value={f.nomineeEmail}
              onChange={(e) => setF({ ...f, nomineeEmail: e.target.value })}
            />
          </Field>
          <Field label="Área">
            <select
              className="input"
              value={f.area}
              onChange={(e) => setF({ ...f, area: e.target.value as MeritArea })}
            >
              {MERIT_AREA_IDS.map((a) => (
                <option key={a} value={a}>
                  {MERIT_AREA_LABEL[a]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Categoria sugerida">
            <select
              className="input"
              value={f.category}
              onChange={(e) => setF({ ...f, category: Number(e.target.value) })}
            >
              {CIVIC_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="O que a pessoa fez e como comprovar (30 letras ou mais)">
            <textarea
              className="input"
              rows={3}
              maxLength={2000}
              value={f.justification}
              onChange={(e) => setF({ ...f, justification: e.target.value })}
            />
          </Field>
          <Button
            block
            disabled={f.justification.trim().length < 30}
            onClick={() =>
              act(
                () => api('/merit/nominate', { method: 'POST', body: f }),
                'Indicação enviada para homologação',
              ).then(() => {
                setF({ ...f, justification: '' });
                load();
              })
            }
          >
            Enviar indicação
          </Button>
        </div>
      </Sheet>
    </Card>
  );
}
