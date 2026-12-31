import { Bell, Camera, ChevronRight, LogOut, MessageCircle, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, type Privacy } from '../api';
import { date, OCCUPATION } from '../format';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Avatar, Button, Card, Field, Sheet, Tabs, Toggle, useToast } from '../ui';
import { navigate } from '../router';
import { qualityChoice, setQualityChoice, type QualityChoice } from '../world/quality';
import { buzz, canBuzz, play, setPrefs, usePrefs } from '../sound';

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
  // A foto escolhida aparece na hora, antes de chegar ao servidor.
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => () => void (picked && URL.revokeObjectURL(picked)), [picked]);
  const [maps, setMaps] = useState(qualityChoice);
  if (!me?.profile) return null;
  const p = me.profile;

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
    setPicked(URL.createObjectURL(f));
    setUploading(true);
    try {
      await api('/me/avatar', { form: fd });
      await reload();
      toast('Foto atualizada', 'ok');
    } catch (e) {
      setPicked(null);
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
      <TopBar title="Meu perfil" back />
      <main className="page">
        <div className="row">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            style={{ background: 'none', border: 0, padding: 0, position: 'relative', cursor: 'pointer' }}
            aria-label="Trocar foto"
            disabled={uploading}
          >
            <Avatar src={picked ?? p.avatarUrl} size={76}>
              <User />
            </Avatar>
            <span className="cam">
              <Camera size={16} />
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              // Sem limpar, escolher a mesma foto de novo não faz nada.
              e.target.value = '';
              if (f) void upload(f);
            }}
          />
          <div>
            <div className="h" style={{ fontSize: 20 }}>
              {p.name}
            </div>
            <div className="sm">
              @{p.nickname}, {p.citizenNo}
            </div>
            <div className="sm">
              {OCCUPATION[p.trajectory]}, desde {date(p.issuedAt)}
            </div>
          </div>
        </div>

        <button className="btn btn-secondary btn-block" onClick={() => navigate(`/c/${me.user.id}`)}>
          Ver meu perfil público
        </button>

        <div className="sec">O que aparece no meu perfil público</div>
        <Card className="list">
          {(
            [
              ['showProfile', 'Perfil visível para outros cidadãos'],
              ['showMerits', 'Condecorações e títulos'],
              ['showBalance', 'Saldo e patrimônio'],
              ['showIlc', 'Conduta (ILC)'],
              ['showIcf', 'Fiscal (ICF)'],
              ['showNameOnPlot', 'Meu nome no terreno do Mundo'],
            ] as [keyof Privacy, string][]
          ).map(([k, label]) => (
            <div className="it" key={k}>
              <div className="grow h">{label}</div>
              <Toggle label={label} checked={p.privacy[k]} onChange={(v) => setPrivacy({ [k]: v })} />
            </div>
          ))}
        </Card>

        <div className="list">
          <button className="it" onClick={() => navigate('/avisos')}>
            <Bell size={22} color="var(--muted)" />
            <span className="grow h">Avisos no celular</span>
            <ChevronRight size={18} color="var(--muted)" />
          </button>
        </div>

        <SoundCard />

        <div className="sec">Mapas animados</div>
        <Tabs<QualityChoice>
          value={maps}
          onChange={(v) => {
            setQualityChoice(v);
            setMaps(v);
          }}
          tabs={[
            { id: 'auto', label: 'Automático' },
            { id: 'completo', label: 'Completo' },
            { id: 'economia', label: 'Economia' },
          ]}
        />
        <div className="sm">
          {maps === 'auto'
            ? 'O app reduz o movimento sozinho se o aparelho ficar lento ou com pouca bateria.'
            : maps === 'completo'
              ? 'Tudo em movimento no Mundo e no Conflito, sempre.'
              : 'Mapas parados: gasta menos bateria.'}
        </div>

        <div className="sec">Acesso</div>
        <Card className="list">
          <div className="it">
            <div className="grow">
              <div className="h">E-mail</div>
              <div className="sm">{me.user.email}</div>
            </div>
          </div>
          <div className="it">
            <div className="grow">
              <div className="h">Celular (WhatsApp)</div>
              <div className="sm">
                {me.user.phone
                  ? `+${me.user.phone}, códigos pelo WhatsApp`
                  : 'Não cadastrado, códigos por e-mail'}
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

/** Som do aparelho (doc 44): vale só neste celular, por isso não vai para o servidor. */
function SoundCard() {
  const p = usePrefs();
  const rows = [
    ['on', 'Sons do aplicativo'],
    ['ambient', 'Som ambiente'],
    ['music', 'Hino'],
    ['touch', 'Toques e avisos'],
  ] as const;
  return (
    <>
      <div className="sec">{canBuzz() ? 'Som e vibração' : 'Som'}</div>
      <Card className="list">
        {rows.map(([k, label]) =>
          k === 'on' || p.on ? (
            <div className="it" key={k}>
              <div className="grow h">{label}</div>
              <Toggle
                label={label}
                checked={p[k]}
                onChange={(v) => {
                  setPrefs({ [k]: v });
                  if (v) play('liga');
                }}
              />
            </div>
          ) : null,
        )}
        {p.on ? (
          <label className="it">
            <span className="h">Volume</span>
            <input
              className="grow"
              type="range"
              min={5}
              max={100}
              step={5}
              value={Math.round(p.volume * 100)}
              onChange={(e) => setPrefs({ volume: Number(e.target.value) / 100 })}
              onPointerUp={() => play('certo')}
              style={{ accentColor: 'var(--gold)' }}
            />
          </label>
        ) : null}
        {canBuzz() ? (
          <div className="it">
            <div className="grow h">Vibração</div>
            <Toggle
              label="Vibração"
              checked={p.vibrate}
              onChange={(v) => {
                setPrefs({ vibrate: v });
                buzz(30);
              }}
            />
          </div>
        ) : null}
      </Card>
    </>
  );
}
