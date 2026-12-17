import { Briefcase, Check, ChevronRight, Coins, EyeOff, Info, Landmark, MapPin, User } from 'lucide-react';
import { useState } from 'react';
import { api, ApiError } from '../api';
import { date, money, OCCUPATION } from '../format';
import { navigate } from '../router';
import { useSession } from '../session';
import { Avatar, Button, Card, Field, Pill, Steps } from '../ui';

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
    desc: 'Jogos, missões, comércio e eventos. Sem provas.',
    Icon: User,
    tone: '',
  },
  {
    id: 'empresario',
    label: 'Empresário independente',
    desc: 'Abra negócios, produza, contrate e invista.',
    Icon: Briefcase,
    tone: 'b',
  },
  {
    id: 'servidor',
    label: 'Servidor nacional',
    desc: 'Faça a prova de ingresso e siga carreira.',
    Icon: Landmark,
    tone: 'v',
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

  async function enter() {
    await reload();
    navigate('/', true);
  }

  return (
    <main className="center-page" style={{ alignContent: 'start' }}>
      <Steps total={3} current={step} />

      {step === 1 && (
        <>
          <div style={{ textAlign: 'center' }}>
            <div className="mid" style={{ color: 'var(--gold-2)' }}>
              Sua identidade
            </div>
            <p className="sm">Nome de personagem: não precisa ser o seu nome real.</p>
          </div>
          <Card>
            <div className="stack">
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
                Continuar <ChevronRight size={18} />
              </Button>
            </div>
          </Card>
          <p className="sm" style={{ textAlign: 'center' }}>
            Conta: {me?.user.email}
          </p>
        </>
      )}

      {step === 2 && (
        <>
          <div style={{ textAlign: 'center' }}>
            <img src="/logo.png" alt="" width={76} height={76} style={{ borderRadius: '50%' }} />
            <div className="mid" style={{ color: 'var(--gold-2)', marginTop: 8 }}>
              Como você quer viver na nação?
            </div>
            <p className="sm">
              Você pode mudar de trajetória a qualquer momento. Nenhuma carreira é obrigatória.
            </p>
          </div>
          <div className="stack" role="radiogroup">
            {TRAJ.map(({ id, label, desc, Icon, tone }) => (
              <button
                key={id}
                type="button"
                className="opt"
                role="radio"
                aria-checked={trajectory === id}
                onClick={() => setTrajectory(id)}
              >
                <span className="radio" />
                <span className={`ico ${tone}`}>
                  <Icon size={20} />
                </span>
                <span className="grow">
                  <span className="h" style={{ display: 'block' }}>
                    {label}
                  </span>
                  <span className="sm">{desc}</span>
                </span>
              </button>
            ))}
          </div>
          <Card>
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <Info size={18} color="var(--muted)" style={{ flex: 'none' }} />
              <span className="sm">
                Modalidades não são classes sociais: todos recebem os mesmos direitos básicos e a renda
                cidadã.
              </span>
            </div>
          </Card>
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
            {busy ? 'Emitindo…' : 'Criar minha identidade'} <ChevronRight size={18} />
          </Button>
          <Button variant="ghost" block onClick={() => setStep(1)}>
            Voltar
          </Button>
        </>
      )}

      {step === 3 && issued && (
        <>
          <div style={{ textAlign: 'center' }}>
            <Pill tone="ok">
              <Check size={13} /> Registro concluído
            </Pill>
            <div className="mid" style={{ marginTop: 8 }}>
              Bem-vindo(a), Democraciano(a)!
            </div>
          </div>
          <div className="idcard">
            <div className="between">
              <div>
                <div className="lbl" style={{ color: 'var(--gold)' }}>
                  Democracia Gerenciada
                </div>
                <div className="display" style={{ fontSize: 22 }}>
                  Carteira Nacional Virtual
                </div>
              </div>
              <img src="/logo.png" alt="" width={40} height={40} style={{ borderRadius: '50%' }} />
            </div>
            <div className="row" style={{ marginTop: 12, alignItems: 'flex-start', gap: 14 }}>
              <Avatar src={me?.avatarHint}>
                <User />
              </Avatar>
              <div className="grow">
                <div className="k">Nome de personagem</div>
                <div className="h" style={{ fontSize: 19 }}>
                  {form.name}
                </div>
                <div className="grid2" style={{ gap: '4px 10px', marginTop: 6 }}>
                  <div>
                    <div className="k">Registro</div>
                    <div className="v">{issued.citizenNo}</div>
                  </div>
                  <div>
                    <div className="k">Ocupação</div>
                    <div className="v">{OCCUPATION[trajectory]}</div>
                  </div>
                  <div>
                    <div className="k">Nacionalidade</div>
                    <div className="v">Democraciana</div>
                  </div>
                  <div>
                    <div className="k">Emissão</div>
                    <div className="v">{date(new Date().toISOString())}</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="sm" style={{ marginTop: 10, fontSize: 10 }}>
              Documento exclusivo do universo fictício · sem valor real
            </div>
          </div>
          <div className="sec">Patrimônio inicial</div>
          <div className="grid2">
            <Card>
              <div className="ico g">
                <Coins size={20} />
              </div>
              <div className="mid" style={{ marginTop: 8, color: 'var(--ok)' }}>
                {money(issued.openingCents)}
              </div>
              <div className="sm">Conta cidadã gratuita</div>
            </Card>
            <Card>
              <div className="ico b">
                <MapPin size={20} />
              </div>
              <div className="mid" style={{ marginTop: 8 }}>
                {issued.plots.length} terreno{issued.plots.length === 1 ? '' : 's'}
              </div>
              <div className="sm">{issued.plots.join(', ')} · reservado</div>
            </Card>
          </div>
          <Card>
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <EyeOff size={18} color="var(--gold)" style={{ flex: 'none' }} />
              <span className="sm">
                Seus dados administrativos e financeiros ficam{' '}
                <b style={{ color: 'var(--text)' }}>privados por padrão</b>. Você decide o que compartilhar.
              </span>
            </div>
          </Card>
          <Button block onClick={enter}>
            Entrar na nação
          </Button>
        </>
      )}
    </main>
  );
}
