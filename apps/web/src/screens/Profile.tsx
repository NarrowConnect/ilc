import {
  BarChart3,
  Camera,
  ChevronRight,
  ClipboardCheck,
  GraduationCap,
  Scale,
  Info,
  LogOut,
  MessageCircle,
  SlidersHorizontal,
  User,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { api, ApiError, type Privacy } from '../api';
import { date, OCCUPATION } from '../format';
import { navigate } from '../router';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Avatar, Button, Card, ClassBadge, Field, Pill, ProgressBar, Sheet, Toggle, useToast } from '../ui';

function PhoneSheet({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ to: string }>('/me/phone', { body: { phone } });
      setSentTo(r.to);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Falha de conexão');
    } finally {
      setBusy(false);
    }
  }
  async function verify() {
    setBusy(true);
    setError(null);
    try {
      await api('/me/phone/verify', { body: { phone, code } });
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Falha de conexão');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={open} onClose={onClose}>
      <div className="stack">
        <h2>Celular (opcional)</h2>
        <p className="sm" style={{ margin: 0 }}>
          Com o celular confirmado, seus códigos de acesso chegam pelo WhatsApp. Sem ele, continuam chegando
          por e-mail.
        </p>
        {!sentTo ? (
          <>
            <Field label="Número com DDD" error={error}>
              <input
                className="input"
                inputMode="tel"
                placeholder="(11) 99999-0000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </Field>
            <Button block disabled={busy || phone.replace(/\D/g, '').length < 10} onClick={send}>
              <MessageCircle size={18} /> Enviar código pelo WhatsApp
            </Button>
          </>
        ) : (
          <>
            <p className="sm" style={{ margin: 0 }}>
              Código enviado para {sentTo}.
            </p>
            <Field label="Código" error={error}>
              <input
                className="input code"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              />
            </Field>
            <Button block disabled={busy || code.length !== 6} onClick={verify}>
              Confirmar
            </Button>
          </>
        )}
      </div>
    </Sheet>
  );
}

export function Profile() {
  const { me, reload, signOut } = useSession();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  if (!me?.profile) return null;
  const p = me.profile;
  const ilc = me.indicators.ilc;

  async function setPrivacy(patch: Partial<Privacy>) {
    try {
      await api('/me/privacy', { method: 'PUT', body: { ...p.privacy, ...patch } });
      await reload();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Falha ao salvar', 'danger');
    }
  }

  async function upload(f: File) {
    const fd = new FormData();
    fd.append('file', f);
    setUploading(true);
    try {
      await api('/me/avatar', { form: fd });
      await reload();
      toast('Foto atualizada', 'ok');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Falha no envio', 'danger');
    } finally {
      setUploading(false);
    }
  }

  async function removePhone() {
    await api('/me/phone', { method: 'DELETE' });
    await reload();
    toast('Celular removido; códigos voltam a chegar por e-mail', 'info');
  }

  return (
    <>
      <TopBar title="Meu perfil" subtitle="Indicadores independentes" back />
      <main className="page">
        <div className="row">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            style={{ background: 'none', border: 0, padding: 0, position: 'relative', cursor: 'pointer' }}
            aria-label="Trocar foto"
            disabled={uploading}
          >
            <Avatar src={p.avatarUrl} size={60}>
              <User />
            </Avatar>
            <span
              className="ico"
              style={{ position: 'absolute', right: -6, bottom: -6, width: 26, height: 26, borderRadius: 8 }}
            >
              <Camera size={14} />
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            hidden
            onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
          />
          <div>
            <div className="h" style={{ fontSize: 20 }}>
              {p.name}
            </div>
            <div className="sm">
              {p.citizenNo} · {OCCUPATION[p.trajectory]} · desde {date(p.issuedAt)}
            </div>
            <div className="sm">@{p.nickname}</div>
          </div>
        </div>

        <div className="grid2">
          <Card>
            <div className="lbl">ILC · cívico</div>
            <div className="between" style={{ marginTop: 6 }}>
              <div className="mid">{ilc.score}</div>
              {ilc.cls ? <ClassBadge value={ilc.cls} /> : null}
            </div>
            <div style={{ marginTop: 8 }}>
              <ProgressBar value={ilc.score} />
            </div>
          </Card>
          <Card>
            <div className="lbl">ICF · fiscal</div>
            <div className="between" style={{ marginTop: 6 }}>
              <div className="mid" style={{ color: 'var(--muted)' }}>
                {me.indicators.icf.score ?? '—'}
              </div>
              <Pill tone="muted">Provisório</Pill>
            </div>
            <div className="sm" style={{ marginTop: 8 }}>
              Sem atividade fiscal
            </div>
          </Card>
          <Card>
            <div className="lbl">PMC · mérito</div>
            <div className="between" style={{ marginTop: 6 }}>
              <div className="mid" style={{ color: 'var(--gold-2)' }}>
                {me.indicators.pmc}
              </div>
              <Pill tone="gold">Sem grau</Pill>
            </div>
            <div className="sm" style={{ marginTop: 8 }}>
              Concedido por homologação
            </div>
          </Card>
          <Card>
            <div className="lbl">XP · profissional</div>
            <div className="between" style={{ marginTop: 6 }}>
              <div className="mid" style={{ color: 'var(--muted)' }}>
                {me.indicators.xp ?? '—'}
              </div>
              <Pill tone="info">Sem carreira</Pill>
            </div>
            <div className="sm" style={{ marginTop: 8 }}>
              Opcional
            </div>
          </Card>
        </div>
        <Card>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <Info size={18} color="var(--muted)" style={{ flex: 'none' }} />
            <span className="sm">
              Cada indicador mede uma coisa. Riqueza não compra mérito; mérito não anula infrações; ILC não
              mede valor pessoal.
            </span>
          </div>
        </Card>

        <div className="sec">O que aparece no meu perfil público</div>
        <Card className="list">
          {(
            [
              ['showProfile', 'Perfil visível para outros cidadãos'],
              ['showMerits', 'Condecorações e títulos'],
              ['showBalance', 'Saldo e patrimônio'],
              ['showIlc', 'ILC'],
              ['showIcf', 'ICF'],
              ['showNameOnPlot', 'Meu nome no terreno do Mundo'],
            ] as [keyof Privacy, string][]
          ).map(([k, label]) => (
            <div className="it" key={k}>
              <div className="grow h" style={{ fontSize: 15 }}>
                {label}
              </div>
              <Toggle label={label} checked={p.privacy[k]} onChange={(v) => setPrivacy({ [k]: v })} />
            </div>
          ))}
        </Card>

        <div className="sec">Carreira</div>
        <Card className="list">
          <button className="it" style={{ width: '100%' }} onClick={() => navigate('/carreiras')}>
            <div className="ico g">
              <GraduationCap size={20} />
            </div>
            <div className="grow h" style={{ fontSize: 15, textAlign: 'left' }}>
              Carreiras e XP
            </div>
            <ChevronRight size={18} color="var(--muted)" />
          </button>
          <button className="it" style={{ width: '100%' }} onClick={() => navigate('/justica')}>
            <div className="ico g">
              <Scale size={20} />
            </div>
            <div className="grow h" style={{ fontSize: 15, textAlign: 'left' }}>
              Pontuação e justiça (ILC)
            </div>
            <ChevronRight size={18} color="var(--muted)" />
          </button>
        </Card>

        {me.user.roles.includes('admin') ? (
          <>
            <div className="sec">Administração</div>
            <Card className="list">
              <button className="it" style={{ width: '100%' }} onClick={() => navigate('/admin/economia')}>
                <div className="ico g">
                  <BarChart3 size={20} />
                </div>
                <div className="grow h" style={{ fontSize: 15, textAlign: 'left' }}>
                  Painel de economia
                </div>
                <ChevronRight size={18} color="var(--muted)" />
              </button>
              <button className="it" style={{ width: '100%' }} onClick={() => navigate('/homologacao')}>
                <div className="ico g">
                  <ClipboardCheck size={20} />
                </div>
                <div className="grow h" style={{ fontSize: 15, textAlign: 'left' }}>
                  Homologação (fila de decisões)
                </div>
                <ChevronRight size={18} color="var(--muted)" />
              </button>
              <button className="it" style={{ width: '100%' }} onClick={() => navigate('/admin/config')}>
                <div className="ico g">
                  <SlidersHorizontal size={20} />
                </div>
                <div className="grow h" style={{ fontSize: 15, textAlign: 'left' }}>
                  Configuração (valores do jogo)
                </div>
                <ChevronRight size={18} color="var(--muted)" />
              </button>
            </Card>
          </>
        ) : null}

        <div className="sec">Acesso</div>
        <Card className="list">
          <div className="it">
            <div className="grow">
              <div className="h" style={{ fontSize: 15 }}>
                E-mail
              </div>
              <div className="sm">{me.user.email}</div>
            </div>
          </div>
          <div className="it">
            <div className="grow">
              <div className="h" style={{ fontSize: 15 }}>
                Celular (WhatsApp)
              </div>
              <div className="sm">
                {me.user.phone
                  ? `+${me.user.phone} · códigos pelo WhatsApp`
                  : 'Não cadastrado · códigos por e-mail'}
              </div>
            </div>
            {me.user.phone ? (
              <Button variant="ghost" onClick={removePhone}>
                Remover
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setPhoneOpen(true)}>
                Adicionar
              </Button>
            )}
          </div>
        </Card>

        <Button variant="ghost" block onClick={signOut}>
          <LogOut size={18} /> Sair
        </Button>
      </main>
      <PhoneSheet
        open={phoneOpen}
        onClose={() => setPhoneOpen(false)}
        onDone={async () => {
          setPhoneOpen(false);
          await reload();
          toast('Celular confirmado', 'ok');
        }}
      />
    </>
  );
}
