import { ArrowRight, ChevronRight, Gamepad2, ScrollText } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { navigate } from '../router';
import { Button, Card, Sheet } from '../ui';
import { Thumb } from '../ui/Art';
import { CONSTITUTION } from './constitution-text';

/** Governo → Constituição: ler por assunto o que o Quiz Constitucional pergunta (doc 54). */
export function Constitution() {
  const [at, setAt] = useState<number | null>(null);
  const text = useRef<HTMLDivElement>(null);
  // O próximo assunto começa do alto.
  useEffect(() => {
    text.current?.scrollTo({ top: 0 });
  }, [at]);
  const c = at === null ? null : CONSTITUTION[at]!;
  const next = at === null ? undefined : CONSTITUTION[at + 1];
  const quiz = () => navigate('/jogos#quiz');
  return (
    <>
      <div className="between" style={{ alignItems: 'flex-start' }}>
        <div>
          <h2 className="title">Constituição</h2>
          <p className="muted" style={{ margin: '6px 0 0' }}>
            Resumo por assunto, em linguagem simples. É o que cai no Quiz Constitucional.
          </p>
        </div>
        <Thumb id="quizConstitucional" size={64} />
      </div>
      <Card className="list">
        {CONSTITUTION.map((x, i) => (
          <button className="it" key={x.id} onClick={() => setAt(i)}>
            <ScrollText size={22} color="var(--muted)" />
            <span className="grow">
              <span className="h">{x.title}</span>
              <span className="sm" style={{ display: 'block' }}>
                {x.about}
              </span>
            </span>
            <ChevronRight size={20} color="var(--muted)" />
          </button>
        ))}
      </Card>
      <Button block onClick={quiz}>
        <Gamepad2 size={18} /> Fazer o Quiz Constitucional
      </Button>
      <Sheet open={!!c} onClose={() => setAt(null)} title={c?.title} tall>
        {c ? (
          <>
            <div className="talk law" ref={text}>
              {c.articles ? <p className="sm">{c.articles}</p> : null}
              {c.parts.map((p) => (
                <section key={p.title}>
                  <h3>{p.title}</h3>
                  {p.items.length === 1 ? (
                    <p>{p.items[0]}</p>
                  ) : (
                    <ul>
                      {p.items.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>
            <div className="sheet-foot">
              {next ? (
                <Button block variant="secondary" onClick={() => setAt(at! + 1)}>
                  {next.title} <ArrowRight size={18} />
                </Button>
              ) : (
                <Button block onClick={quiz}>
                  Fazer o Quiz Constitucional
                </Button>
              )}
            </div>
          </>
        ) : null}
      </Sheet>
    </>
  );
}
