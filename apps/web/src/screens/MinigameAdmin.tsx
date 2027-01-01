import { COPA_MIX } from '@nd/shared';
import { Download, Pencil, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { TopBar } from '../shell';
import { Button, Card, Field, Pill, Sheet, Spinner, Tabs, useToast } from '../ui';
import './Minigame.css';

type Game = 'quiz_diario' | 'quiz' | 'despacho' | 'copa';
const isQuizGame = (g: Game) => g !== 'despacho';
export interface QuizPayload {
  question: string;
  options: string[];
  correct: number;
  explanation: string;
  difficulty?: 'facil' | 'media' | 'dificil';
}
interface DespachoPayload {
  title: string;
  request: string;
  facts: string[];
  rule: string;
  decision: 'deferir' | 'indeferir' | 'completar';
  explanation: string;
}
interface Item {
  id: string;
  game: Game;
  code: string | null;
  payload: QuizPayload | DespachoPayload;
  active: boolean;
}

const EMPTY: Record<Game, QuizPayload | DespachoPayload> = {
  quiz_diario: { question: '', options: ['', '', '', ''], correct: 0, explanation: '' },
  quiz: { question: '', options: ['', '', '', ''], correct: 0, explanation: '' },
  copa: { question: '', options: ['', '', '', ''], correct: 0, explanation: '', difficulty: 'media' },
  despacho: { title: '', request: '', facts: [''], rule: '', decision: 'deferir', explanation: '' },
};
const MIN_ACTIVE = 5;
const DIFFICULTY = { facil: 'Fácil', media: 'Média', dificil: 'Difícil' } as const;

/** Admin: bancos de perguntas dos quizzes (Diário e Constitucional) e de processos do Despacho. Toda mudança vai para a auditoria. */
export function MinigameAdmin() {
  const toast = useToast();
  const [game, setGame] = useState<Game>('quiz');
  const [items, setItems] = useState<Item[] | null>(null);
  const [editing, setEditing] = useState<{ id: string | null; payload: Item['payload'] } | null>(null);
  const [busy, setBusy] = useState(false);

  const fail = useCallback(
    (e: unknown) => toast(e instanceof ApiError ? e.message : 'Não foi possível salvar', 'danger'),
    [toast],
  );
  const load = useCallback(() => {
    setItems(null);
    api<{ items: Item[] }>(`/admin/minigames/items?game=${game}`)
      .then((r) => setItems(r.items))
      .catch((e) => {
        fail(e);
        setItems([]);
      });
  }, [game, fail]);
  useEffect(load, [load]);

  const active = items?.filter((i) => i.active).length ?? 0;
  const hard =
    items?.filter((i) => i.active && 'difficulty' in i.payload && i.payload.difficulty === 'dificil')
      .length ?? 0;

  const save = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      const payload =
        game === 'despacho'
          ? { ...editing.payload, facts: (editing.payload as DespachoPayload).facts.filter((f) => f.trim()) }
          : editing.payload;
      if (editing.id)
        await api(`/admin/minigames/items/${editing.id}`, { method: 'PATCH', body: { payload } });
      else await api('/admin/minigames/items', { body: { game, payload } });
      toast('Item salvo', 'ok');
      setEditing(null);
      load();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (it: Item) => {
    try {
      await api(`/admin/minigames/items/${it.id}`, { method: 'PATCH', body: { active: !it.active } });
      load();
    } catch (e) {
      fail(e);
    }
  };

  const loadBank = async () => {
    try {
      const r = await api<{ added: number }>('/admin/minigames/bank', { body: {} });
      toast(r.added ? `${r.added} itens adicionados` : 'O banco inicial já está completo', 'ok');
      load();
    } catch (e) {
      fail(e);
    }
  };

  return (
    <>
      <TopBar title="Conteúdo dos mini jogos" back />
      <main className="page">
        <Tabs
          tabs={[
            { id: 'quiz_diario', label: 'Quiz Diário' },
            { id: 'quiz', label: 'Constitucional' },
            { id: 'despacho', label: 'Despacho' },
            { id: 'copa', label: 'Copa' },
          ]}
          value={game}
          onChange={setGame}
        />
        <Card className="list">
          <div className="it">
            {game === 'copa' ? (
              <>
                <div className="grow sm">
                  Médias e difíceis ativas (a prova usa {COPA_MIX.media} e {COPA_MIX.dificil})
                </div>
                <Pill tone={active - hard >= COPA_MIX.media && hard >= COPA_MIX.dificil ? 'ok' : 'warn'}>
                  {active - hard} + {hard}
                </Pill>
              </>
            ) : (
              <>
                <div className="grow sm">Itens ativos (a partida usa {MIN_ACTIVE})</div>
                <Pill tone={active >= MIN_ACTIVE ? 'ok' : 'warn'}>{active}</Pill>
              </>
            )}
          </div>
        </Card>
        <div className="mg-decide">
          <Button variant="secondary" onClick={loadBank}>
            <Download size={16} /> Banco inicial
          </Button>
          <Button onClick={() => setEditing({ id: null, payload: structuredClone(EMPTY[game]) })}>
            <Plus size={16} /> {isQuizGame(game) ? 'Nova' : 'Novo processo'}
          </Button>
        </div>
        {!items ? <Spinner /> : null}
        {items?.map((it) => (
          <Card key={it.id} className={it.active ? '' : 'mga-off'}>
            <div className="between" style={{ gap: 8, alignItems: 'flex-start' }}>
              <div className="grow">
                <div className="h" style={{ fontSize: 15, lineHeight: 1.3 }}>
                  {'question' in it.payload ? it.payload.question : it.payload.title}
                </div>
                <div className="sm" style={{ marginTop: 4 }}>
                  {it.code ?? 'Criado pelo admin'}
                  {'difficulty' in it.payload && it.payload.difficulty
                    ? `, ${DIFFICULTY[it.payload.difficulty]}`
                    : ''}
                  {'decision' in it.payload ? `, ${it.payload.decision}` : ''}
                </div>
              </div>
              <Pill tone={it.active ? 'ok' : 'muted'}>{it.active ? 'Ativo' : 'Inativo'}</Pill>
            </div>
            <div className="mg-decide" style={{ marginTop: 10 }}>
              <Button variant="ghost" onClick={() => void toggle(it)}>
                {it.active ? 'Desativar' : 'Ativar'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setEditing({ id: it.id, payload: structuredClone(it.payload) })}
              >
                <Pencil size={14} /> Editar
              </Button>
            </div>
          </Card>
        ))}
      </main>

      <Sheet open={!!editing} onClose={() => setEditing(null)}>
        {editing ? (
          <div className="mga-form">
            <div className="h" style={{ fontSize: 18 }}>
              {editing.id ? 'Editar item' : isQuizGame(game) ? 'Nova pergunta' : 'Novo processo'}
            </div>
            {game === 'copa' ? (
              <Field label="Dificuldade">
                <select
                  className="input"
                  value={(editing.payload as QuizPayload).difficulty ?? 'media'}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      payload: {
                        ...(editing.payload as QuizPayload),
                        difficulty: e.target.value as QuizPayload['difficulty'],
                      },
                    })
                  }
                >
                  <option value="media">Média</option>
                  <option value="dificil">Difícil</option>
                </select>
              </Field>
            ) : null}
            {isQuizGame(game) ? (
              <QuizForm
                value={editing.payload as QuizPayload}
                onChange={(payload) => setEditing({ ...editing, payload })}
              />
            ) : (
              <DespachoForm
                value={editing.payload as DespachoPayload}
                onChange={(payload) => setEditing({ ...editing, payload })}
              />
            )}
            <Button block disabled={busy} onClick={() => void save()}>
              {busy ? 'Salvando…' : 'Salvar'}
            </Button>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}

export function QuizForm({ value, onChange }: { value: QuizPayload; onChange: (v: QuizPayload) => void }) {
  return (
    <>
      <Field label="Pergunta">
        <textarea
          className="input"
          value={value.question}
          onChange={(e) => onChange({ ...value, question: e.target.value })}
        />
      </Field>
      {value.options.map((o, k) => (
        <div key={k} className="mga-opt">
          <input
            type="radio"
            name="correct"
            aria-label={`Alternativa ${'ABCD'[k]} é a certa`}
            checked={value.correct === k}
            onChange={() => onChange({ ...value, correct: k })}
          />
          <input
            className="input"
            placeholder={`Alternativa ${'ABCD'[k]}`}
            value={o}
            onChange={(e) =>
              onChange({ ...value, options: value.options.map((x, i) => (i === k ? e.target.value : x)) })
            }
          />
        </div>
      ))}
      <div className="sm">Marque a alternativa certa. A ordem é embaralhada em cada partida.</div>
      <Field label="Explicação (aparece na correção)">
        <textarea
          className="input"
          value={value.explanation}
          onChange={(e) => onChange({ ...value, explanation: e.target.value })}
        />
      </Field>
    </>
  );
}

function DespachoForm({
  value,
  onChange,
}: {
  value: DespachoPayload;
  onChange: (v: DespachoPayload) => void;
}) {
  return (
    <>
      <Field label="Título">
        <input
          className="input"
          value={value.title}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
        />
      </Field>
      <Field label="Pedido">
        <textarea
          className="input"
          value={value.request}
          onChange={(e) => onChange({ ...value, request: e.target.value })}
        />
      </Field>
      <Field label="Fatos (um por linha, até 4)">
        <textarea
          className="input"
          value={value.facts.join('\n')}
          onChange={(e) => onChange({ ...value, facts: e.target.value.split('\n').slice(0, 4) })}
        />
      </Field>
      <Field label="Norma que decide o caso">
        <textarea
          className="input"
          value={value.rule}
          onChange={(e) => onChange({ ...value, rule: e.target.value })}
        />
      </Field>
      <Field label="Decisão certa">
        <select
          className="input"
          value={value.decision}
          onChange={(e) => onChange({ ...value, decision: e.target.value as DespachoPayload['decision'] })}
        >
          <option value="deferir">Deferir</option>
          <option value="indeferir">Indeferir</option>
          <option value="completar">Falta documento (níveis 4 e 5)</option>
        </select>
      </Field>
      <Field label="Explicação (aparece na correção)">
        <textarea
          className="input"
          value={value.explanation}
          onChange={(e) => onChange({ ...value, explanation: e.target.value })}
        />
      </Field>
    </>
  );
}
