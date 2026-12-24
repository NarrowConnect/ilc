import { SURVEY, SURVEY_TEXT_MAX, type SurveyAnswers, type SurveyQuestion } from '@nd/shared';
import { ClipboardList } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { Button, Sheet, useToast } from '../ui';

const LATER = 'nd.survey.later';
const today = () => new Date().toISOString().slice(0, 10);

/**
 * Convite do questionário da Alpha (doc 40): aparece no Início a cada dois dias de uso, não cobre a tela
 * e pode ser deixado para depois. Responder não dá nem tira nada no jogo.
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
          <div className="h">Conte como está sendo a Alpha</div>
          <div className="sm">São 8 perguntas rápidas.</div>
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
      <Sheet open={open} onClose={() => setOpen(false)} title={SURVEY.title} tall solid>
        <SurveyForm onDone={() => setDue(false)} />
      </Sheet>
    </>
  );
}

function SurveyForm({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const [answers, setAnswers] = useState<SurveyAnswers>({});
  const [busy, setBusy] = useState(false);
  const questions: readonly SurveyQuestion[] = SURVEY.questions;
  const missing = questions.filter((q) => q.kind !== 'text' && answers[q.id] === undefined).length;
  const set = (id: string, v: string | number) => setAnswers((a) => ({ ...a, [id]: v }));
  const send = async () => {
    setBusy(true);
    try {
      await api('/survey', { method: 'POST', body: answers });
      toast('Avaliação enviada. Obrigado por participar!', 'ok');
      onDone();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Sem conexão. Suas respostas continuam aqui.', 'danger');
      setBusy(false);
    }
  };
  return (
    <>
      <p className="sm">{SURVEY.intro}</p>
      <p className="sm">
        A administração lê as respostas sem o seu nome. Participar não muda seu Đ, seu XP nem sua pontuação.
      </p>
      {questions.map((q, i) => (
        <fieldset className="survey-q" key={q.id}>
          <legend>
            {i + 1}. {q.text}
          </legend>
          {q.kind === 'text' ? (
            <textarea
              className="input"
              rows={3}
              maxLength={SURVEY_TEXT_MAX}
              aria-label={q.text}
              placeholder="Se quiser, escreva aqui"
              value={(answers[q.id] as string) ?? ''}
              onChange={(e) => set(q.id, e.target.value)}
            />
          ) : (
            <div className={q.kind === 'score' ? 'survey-score' : 'survey-options'}>
              {(q.kind === 'choice' ? q.options : Array.from({ length: 11 }, (_, n) => n)).map((o) => (
                <button
                  key={o}
                  type="button"
                  className={`chip ${answers[q.id] === o ? 'on' : ''}`}
                  aria-pressed={answers[q.id] === o}
                  onClick={() => set(q.id, o)}
                >
                  {o}
                </button>
              ))}
            </div>
          )}
        </fieldset>
      ))}
      <p className="sm">{SURVEY.outro}</p>
      <div className="sheet-foot">
        <Button block disabled={busy || missing > 0} onClick={send}>
          {missing ? `Faltam ${missing} ${missing === 1 ? 'resposta' : 'respostas'}` : 'Enviar avaliação'}
        </Button>
      </div>
    </>
  );
}
