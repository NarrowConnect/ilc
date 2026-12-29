import {
  SURVEY_IDEA_MAX,
  SURVEY_TABS,
  TAB_SURVEY_ID,
  tabSurveySchema,
  type SurveyOption,
  type TabAnswer,
  type TabSurveyAnswers,
} from '@nd/shared';
import { ClipboardList } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { useSession } from '../session';
import { Button, Sheet, useToast } from '../ui';
import { Thumb, type ArtId } from '../ui/Art';

const LATER = 'nd.survey.later';
const today = () => new Date().toISOString().slice(0, 10);
const TAB_ART: Record<string, ArtId> = {
  inicio: 'praca',
  mundo: 'cidade',
  conflito: 'tropa',
  governo: 'congresso',
  cidadao: 'casas',
  mais: 'museu',
};

/**
 * Convite da pesquisa por aba (doc 60): aparece no Início depois dos dias de jogo marcados, uma vez por
 * pessoa, não cobre a tela e pode ficar para depois. Responder não dá nem tira nada no jogo.
 */
export function SurveyInvite() {
  const [due, setDue] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (localStorage.getItem(LATER) === today()) return;
    api<{ due: boolean }>('/survey')
      .then((r) => setDue(r.due))
      .catch(() => {});
  }, []);
  if (!due) return null;
  return (
    <>
      <div className="survey-invite">
        <ClipboardList size={24} />
        <div className="grow">
          <div className="h">Que nota o jogo merece?</div>
          <div className="sm">Avalie cada aba e mande a sua ideia.</div>
        </div>
        <Button onClick={() => setOpen(true)}>Responder</Button>
        <Button
          variant="ghost"
          onClick={() => {
            localStorage.setItem(LATER, today());
            setDue(false);
          }}
        >
          Agora não
        </Button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Pesquisa do jogo" tall solid>
        <SurveyForm onDone={() => setDue(false)} />
      </Sheet>
    </>
  );
}

/** Enquanto responde, a nota pode faltar (`undefined`). Nulo é "quase não uso". */
type TabDraft = Omit<TabAnswer, 'score'> & { score?: number | null };
interface Draft {
  step: number;
  tabs: Record<string, TabDraft>;
  score?: number;
  first: string | null;
  idea: string;
}
const EMPTY_TAB: TabDraft = { likes: [], dislikes: [], idea: '' };
const EMPTY: Draft = { step: 0, tabs: {}, first: null, idea: '' };

function readDraft(key: string): Draft {
  try {
    const d = JSON.parse(localStorage.getItem(key) ?? 'null') as Draft | null;
    if (!d) return EMPTY;
    // Um rascunho estragado não pode prender a pessoa num envio que o servidor recusa.
    const whole = tabSurveySchema.safeParse({
      tabs: Object.fromEntries(
        SURVEY_TABS.map((t) => [t.id, { ...EMPTY_TAB, ...d.tabs[t.id], score: d.tabs[t.id]?.score ?? null }]),
      ),
      score: d.score ?? 0,
      first: d.first,
      idea: d.idea,
    });
    return whole.success && d.step >= 0 && d.step <= SURVEY_TABS.length ? d : EMPTY;
  } catch {
    return EMPTY;
  }
}

function SurveyForm({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const { me } = useSession();
  // Por conta: num aparelho dividido, um não vê o que o outro escreveu.
  const key = `nd.survey.${TAB_SURVEY_ID}.${me?.user.id}`;
  const [d, setD] = useState(() => readDraft(key));
  const [busy, setBusy] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(d));
    } catch {
      /* sem armazenamento, só não guarda o rascunho */
    }
  }, [d, key]);
  const go = (step: number) => {
    setD((x) => ({ ...x, step }));
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'end' }));
  };
  const tab = SURVEY_TABS[d.step];
  const a = (tab && d.tabs[tab.id]) ?? EMPTY_TAB;
  const setTab = (p: Partial<TabDraft>) =>
    setD((x) => ({ ...x, tabs: { ...x.tabs, [tab!.id]: { ...EMPTY_TAB, ...x.tabs[tab!.id], ...p } } }));
  const ready = tab ? a.score !== undefined : d.score !== undefined;

  const send = async () => {
    setBusy(true);
    try {
      const body = { tabs: d.tabs, score: d.score, first: d.first, idea: d.idea } as TabSurveyAnswers;
      await api('/survey', { method: 'POST', body });
      localStorage.removeItem(key);
      toast('Pesquisa enviada. Obrigado por ajudar o jogo!', 'ok');
      onDone();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Sem conexão. Suas respostas continuam aqui.', 'danger');
      setBusy(false);
    }
  };

  return (
    <>
      <div
        ref={top}
        className="steps"
        role="img"
        aria-label={`Parte ${d.step + 1} de ${SURVEY_TABS.length + 1}`}
      >
        {[...SURVEY_TABS, null].map((_, i) => (
          <i key={i} className={i <= d.step ? 'on' : ''} />
        ))}
      </div>
      {tab ? (
        <div key={tab.id}>
          <div className="survey-tab">
            <Thumb id={TAB_ART[tab.id]!} size={56} />
            <div>
              <b>{tab.label}</b>
              <span className="sm">{tab.about}</span>
            </div>
          </div>
          <Scores
            text={`Que nota você dá para a aba ${tab.label}?`}
            value={a.score ?? undefined}
            onPick={(score) => setTab({ score })}
          >
            <button
              type="button"
              className="chip survey-unused"
              aria-pressed={a.score === null}
              onClick={() => setTab({ score: null, likes: [] })}
            >
              Quase não uso esta aba
            </button>
          </Scores>
          {a.score !== undefined ? (
            <>
              {a.score !== null ? (
                <Picks
                  text="Do que você gostou?"
                  options={tab.likes}
                  value={a.likes}
                  onChange={(likes) => setTab({ likes })}
                />
              ) : null}
              <Picks
                text={a.score === null ? 'Por que quase não usa?' : 'Do que você não gostou?'}
                options={tab.dislikes}
                value={a.dislikes}
                onChange={(dislikes) => setTab({ dislikes })}
              />
              <Idea
                text="Tem uma ideia para esta aba?"
                value={a.idea}
                onChange={(idea) => setTab({ idea })}
              />
            </>
          ) : null}
        </div>
      ) : (
        <div key="geral" style={{ marginTop: 16 }}>
          <Scores
            text="De 0 a 10, qual nota você daria à sua experiência geral na Nação Digital?"
            value={d.score}
            onPick={(score) => setD((x) => ({ ...x, score }))}
          />
          <fieldset className="survey-q">
            <legend>Qual aba deve melhorar primeiro?</legend>
            <div className="survey-options">
              {SURVEY_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="chip"
                  aria-pressed={d.first === t.id}
                  onClick={() => setD((x) => ({ ...x, first: x.first === t.id ? null : t.id }))}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </fieldset>
          <Idea
            text="Qual é a sua ideia para o jogo?"
            value={d.idea}
            onChange={(idea) => setD((x) => ({ ...x, idea }))}
          />
          <p className="sm">
            A administração lê as respostas sem o seu nome. Participar não muda seu Đ, seu XP nem sua
            pontuação.
          </p>
        </div>
      )}
      <div className="sheet-foot survey-foot">
        {d.step ? (
          <Button variant="secondary" disabled={busy} onClick={() => go(d.step - 1)}>
            Voltar
          </Button>
        ) : null}
        <Button disabled={busy || !ready} onClick={() => (tab ? go(d.step + 1) : send())}>
          {!ready ? 'Escolha uma nota' : tab ? 'Próxima' : 'Enviar pesquisa'}
        </Button>
      </div>
    </>
  );
}

function Scores({
  text,
  value,
  onPick,
  children,
}: {
  text: string;
  value: number | undefined;
  onPick: (n: number) => void;
  children?: React.ReactNode;
}) {
  return (
    <fieldset className="survey-q">
      <legend>{text}</legend>
      <div className="survey-score">
        {Array.from({ length: 11 }, (_, n) => (
          <button
            key={n}
            type="button"
            className="chip"
            aria-pressed={value === n}
            aria-label={`Nota ${n}`}
            onClick={() => onPick(n)}
          >
            {n}
          </button>
        ))}
      </div>
      {children}
    </fieldset>
  );
}

function Picks({
  text,
  options,
  value,
  onChange,
}: {
  text: string;
  options: readonly SurveyOption[];
  value: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <fieldset className="survey-q">
      <legend>
        {text} <span className="sm">Marque quantas quiser</span>
      </legend>
      <div className="survey-options">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            className="chip"
            aria-pressed={value.includes(o.id)}
            onClick={() =>
              onChange(value.includes(o.id) ? value.filter((v) => v !== o.id) : [...value, o.id])
            }
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Idea({ text, value, onChange }: { text: string; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset className="survey-q">
      <legend>{text}</legend>
      <textarea
        className="input"
        rows={3}
        maxLength={SURVEY_IDEA_MAX}
        aria-label={text}
        placeholder="Se quiser, escreva aqui"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </fieldset>
  );
}
