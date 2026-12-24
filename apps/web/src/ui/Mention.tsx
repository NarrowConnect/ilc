import { splitMentions, type FeedMention } from '@nd/shared';
import { useEffect, useRef, useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { api } from '../api';
import { navigate } from '../router';

/** Texto com as menções em link para o perfil. */
export function MentionText({ text, mentions }: { text: string; mentions: FeedMention[] }) {
  return (
    <>
      {splitMentions(text, mentions).map((p, i) =>
        typeof p === 'string' ? (
          p
        ) : (
          <button
            key={i}
            className="at"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/c/${p.userId}`);
            }}
          >
            @{p.name}
          </button>
        ),
      )}
    </>
  );
}

interface Person {
  userId: string;
  nickname: string;
  hasAvatar: boolean;
  followed: boolean;
}
/** O que está sendo digitado depois do último @ antes do cursor. */
const typing = (before: string) => /(?:^|[\s(])@([^\s@]{0,30})$/u.exec(before)?.[1] ?? null;

type Common = { value: string; onText: (v: string) => void };
type Props = Common &
  (
    | ({ multiline: true } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'>)
    | ({ multiline?: false } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>)
  );

/** Campo que sugere pessoas ao digitar @: quem você segue ou, para os outros, o apelido exato. */
export function MentionField({ value, onText, multiline, ...rest }: Props) {
  const ref = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const [q, setQ] = useState<string | null>(null);
  const [people, setPeople] = useState<Person[] | null>(null);
  useEffect(() => {
    setPeople(null);
    if (q === null) return;
    let live = true;
    const t = setTimeout(() => {
      api<{ items: Person[] }>(`/feed/people?q=${encodeURIComponent(q)}`)
        .then((r) => live && setPeople(r.items))
        .catch(() => {});
    }, 180);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  const track = () => {
    const el = ref.current;
    if (el) setQ(typing(el.value.slice(0, el.selectionStart ?? el.value.length)));
  };
  // Ao reabrir um texto (ou começar por @), o cursor vai para o fim.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // A janela que abriu este campo devolve o foco a quem a chamou ao fechar: aqui ele volta para o campo.
    if (rest.autoFocus) el.focus();
    if (document.activeElement === el) el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  // Texto trocado por fora (ex.: "Responder") também atualiza as sugestões.
  useEffect(track, [value]);

  const pick = (p: Person) => {
    const el = ref.current!;
    const caret = el.selectionStart ?? value.length;
    const start = caret - (q?.length ?? 0);
    const next = `${value.slice(0, start)}${p.nickname} ${value.slice(caret)}`;
    onText(rest.maxLength ? next.slice(0, rest.maxLength) : next);
    setQ(null);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + p.nickname.length + 1, start + p.nickname.length + 1);
    });
  };
  const common = {
    ref,
    value,
    onChange: (e: { target: { value: string } }) => onText(e.target.value),
    onSelect: track,
  };
  return (
    <div className="at-field">
      {people?.length ? (
        <div className="at-list" role="listbox" aria-label="Pessoas para mencionar">
          {people.map((p) => (
            <button
              key={p.userId}
              type="button"
              role="option"
              aria-selected={false}
              // Sem isto o campo perde o foco e o teclado do celular fecha.
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => pick(p)}
            >
              <span className="ig-avatar" style={{ width: 28, height: 28 }}>
                {p.hasAvatar ? (
                  <img src={`/api/v1/media/avatar/${p.userId}`} alt="" />
                ) : (
                  p.nickname.charAt(0).toUpperCase()
                )}
              </span>
              {p.nickname}
            </button>
          ))}
        </div>
      ) : people && q !== null ? (
        <div className="at-none">
          {q
            ? 'Para citar quem você não segue, escreva o apelido completo.'
            : 'Quem você segue aparece aqui. Para citar outra pessoa, escreva o apelido completo.'}
        </div>
      ) : null}
      {multiline ? (
        <textarea {...common} {...(rest as TextareaHTMLAttributes<HTMLTextAreaElement>)} />
      ) : (
        <input {...common} {...(rest as InputHTMLAttributes<HTMLInputElement>)} />
      )}
    </div>
  );
}
