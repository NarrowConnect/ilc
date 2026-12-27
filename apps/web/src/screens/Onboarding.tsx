import { Check } from 'lucide-react';
import { useState } from 'react';
import { api, ApiError } from '../api';
import { date, money, OCCUPATION } from '../format';
import { navigate } from '../router';
import { useSession } from '../session';
import { Button, Field, Steps } from '../ui';
import { Art, Thumb } from '../ui/Art';

const INTERESTS = [
  'Economia',
  'Política',
  'Ciência',
  'Defesa',
  'Comércio',
  'Jogos',
  'Cultura',
  'Esportes',
  'Engenharia',
  'Diplomacia',
];
const TRAJ = [
  {
    id: 'cidadao',
    label: 'Cidadão comum',
    desc: 'Estuda, joga e comercia. Sem provas.',
    art: 'escola',
  },
  {
    id: 'empresario',
    label: 'Empresário independente',
    desc: 'Produz, contrata e vende',
    art: 'fabrica',
  },
  {
    id: 'servidor',
    label: 'Servidor nacional',
    desc: 'Faz a prova e segue carreira',
    art: 'ministerio',
  },
] as const;

interface Issued {
  citizenNo: string;
  openingCents: number;
  plots: string[];
}

export function Onboarding() {
  const { me, config, reload } = useSession();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    name: '',
    nickname: '',
    birthDate: '',
    bio: '',
    interests: [] as string[],
  });
  const [trajectory, setTrajectory] = useState<'cidadao' | 'empresario' | 'servidor'>('cidadao');
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issued, setIssued] = useState<Issued | null>(null);
  const minAge = config?.minAge ?? 18;

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  function ageOk() {
    if (!form.birthDate) return false;
    const b = new Date(`${form.birthDate}T12:00:00`);
    const limit = new Date();
    limit.setFullYear(limit.getFullYear() - minAge);
    return b <= limit;
  }

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<Issued>('/me/onboarding', { body: { ...form, trajectory, acceptTerms: true } });
      setIssued(r);
      setStep(3);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Falha de conexão');
      if (err instanceof ApiError && (err.code === 'NICKNAME_TAKEN' || err.code === 'UNDERAGE')) setStep(1);
    } finally {
      setBusy(false);
    }
  }

  async function enter(to: string) {
    await reload();
    navigate(to, true);
  }

  return (
    <main className="center-page" style={{ alignContent: 'start' }}>
      <Steps total={3} current={step} />

      {step === 1 && (
        <>
          <h1 className="title">Quem você vai ser aqui?</h1>
          <p className="muted" style={{ margin: 0 }}>
            Não precisa ser o seu nome real.
          </p>
          <div>
            <div className="stack" style={{ gap: 18 }}>
              <Field label="Nome de personagem">
                <input
                  className="input"
                  value={form.name}
                  onChange={set('name')}
                  maxLength={80}
                  placeholder="Helena Vargas"
                />
              </Field>
              <Field label="Apelido (único)">
                <input
                  className="input"
                  value={form.nickname}
                  onChange={set('nickname')}
                  maxLength={30}
                  placeholder="helena"
                />
              </Field>
              <Field
                label="Data de nascimento"
                error={
                  form.birthDate && !ageOk() ? `A Nação Digital é para maiores de ${minAge} anos.` : null
                }
              >
                <input
                  className="input"
                  type="date"
                  value={form.birthDate}
                  onChange={set('birthDate')}
                  max={new Date().toISOString().slice(0, 10)}
                />
              </Field>
              <Field label="Bio (opcional)">
                <textarea className="input" value={form.bio} onChange={set('bio')} maxLength={280} />
              </Field>
              <div className="field">
                <label>Interesses</label>
                <div className="chips">
                  {INTERESTS.map((i) => {
                    const on = form.interests.includes(i);
                    return (
                      <button
                        key={i}
                        type="button"
                        className="chip"
                        aria-pressed={on}
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            interests: on ? f.interests.filter((x) => x !== i) : [...f.interests, i],
                          }))
                        }
                      >
                        {i}
                      </button>
                    );
                  })}
                </div>
              </div>
              {error ? <span className="err">{error}</span> : null}
              <Button
                block
                disabled={form.name.trim().length < 2 || form.nickname.trim().length < 2 || !ageOk()}
                onClick={() => {
                  setError(null);
                  setStep(2);
                }}
              >
                Continuar
              </Button>
            </div>
          </div>
          <p className="sm" style={{ textAlign: 'center' }}>
            Conta: {me?.user.email}
          </p>
        </>
      )}

      {step === 2 && (
        <>
          <h1 className="title">Como você quer viver aqui?</h1>
          <p className="muted" style={{ margin: 0 }}>
            Dá para mudar quando quiser. Todos têm os mesmos direitos e a renda cidadã.
          </p>
          <div className="stack" role="radiogroup">
            {TRAJ.map(({ id, label, desc, art }) => (
              <button
                key={id}
                type="button"
                className="opt"
                role="radio"
                aria-checked={trajectory === id}
                onClick={() => setTrajectory(id)}
              >
                <Thumb id={art} size={64} />
                <span className="grow">
                  <span className="h" style={{ display: 'block' }}>
                    {label}
                  </span>
                  <span className="sm">{desc}</span>
                </span>
                {trajectory === id ? <Check size={22} color="var(--gold)" /> : null}
              </button>
            ))}
          </div>
          <label className="row sm" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={accept}
              onChange={(e) => setAccept(e.target.checked)}
              style={{ width: 20, height: 20, accentColor: 'var(--gold)' }}
            />
            Declaro ter {minAge} anos ou mais e aceito as regras da Nação Digital, um universo fictício em que
            Democratas não têm valor real.
          </label>
          {error ? <span className="err">{error}</span> : null}
          <Button block disabled={!accept || busy} onClick={submit}>
            {busy ? 'Emitindo…' : 'Criar minha identidade'}
          </Button>
          <Button variant="ghost" block onClick={() => setStep(1)}>
            Voltar
          </Button>
        </>
      )}

      {step === 3 && issued && (
        <>
          <Art id="praca" height={220} bleed />
          <div className="idcard" style={{ marginTop: -72, position: 'relative' }}>
            <div className="between">
              <span className="h">Carteira Nacional</span>
              <img src="/logo.png" alt="" width={40} height={40} style={{ borderRadius: '50%' }} />
            </div>
            <div className="title" style={{ marginTop: 20, fontSize: 24 }}>
              {form.name}
            </div>
            <div>{OCCUPATION[trajectory]}, nacionalidade democraciana</div>
            <div className="between" style={{ marginTop: 24 }}>
              <span className="v">{issued.citizenNo}</span>
              <span className="v">{date(new Date().toISOString())}</span>
            </div>
          </div>
          <h1 className="title">Boas-vindas à nação</h1>
          <p className="muted" style={{ margin: 0 }}>
            Você já tem {issued.plots.length === 1 ? 'um terreno' : `${issued.plots.length} terrenos`} e o
            primeiro dinheiro na conta. Seus dados ficam privados: você decide o que mostrar.
          </p>
          <div className="between">
            <span className="h">Capital inicial</span>
            <span className="mid" style={{ fontSize: 30 }}>
              {money(issued.openingCents)}
            </span>
          </div>
          <Button block onClick={() => enter('/mundo')}>
            Escolher onde fica meu terreno
          </Button>
          <Button block variant="ghost" onClick={() => enter('/')}>
            Conhecer o app primeiro
          </Button>
        </>
      )}
    </main>
  );
}
