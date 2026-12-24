import type { SquadRules } from '@nd/shared';
import {
  CalendarCheck,
  Copy,
  Crown,
  DoorOpen,
  Gift,
  LogOut,
  Pencil,
  UserMinus,
  Users,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { Art } from '../ui/Art';
import { navigate } from '../router';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { refreshToday } from '../today';
import { Button, Card, Field, Sheet, Spinner, Toggle, useToast } from '../ui';
import { Act, ConfirmButton, Stat } from '../ui/Hint';
import { Round } from '../ui/Round';

interface Overview {
  rules: SquadRules;
  endsOn: string;
  mine: {
    id: string;
    name: string;
    open: boolean;
    code: string;
    leading: boolean;
    days: number;
    members: {
      userId: string;
      nickname: string;
      citizenNo: string;
      hasAvatar: boolean;
      days: number;
      leader: boolean;
      me: boolean;
    }[];
  } | null;
  reward: { squad: string; units: number } | null;
  open: { id: string; name: string; members: number; days: number }[];
}

const parcels = (n: number) => `${n} parcela${n === 1 ? '' : 's'}`;
const dayMonth = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;

/** Esquadrão (doc 34, seção 10): grupo pequeno com uma meta semanal em comum. */
export function Squad() {
  const toast = useToast();
  const { me } = useSession();
  const isAdmin = !!me?.user.roles.includes('admin');
  const [v, setV] = useState<Overview | null>(null);
  const [name, setName] = useState('');
  const [open, setOpen] = useState(true);
  const [code, setCode] = useState('');
  const [got, setGot] = useState<number | null>(null);
  const [rename, setRename] = useState<{ id: string; name: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setV(await api<Overview>('/squads'));
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível carregar', 'danger');
    }
  }, []);
  useEffect(() => void load(), [load]);

  /** Faz a ação e recarrega. Devolve falso no erro, para a janela continuar aberta. */
  const act = async (path: string, opts: { method?: string; body?: unknown }, ok?: string) => {
    try {
      await api(path, opts as never);
      if (ok) toast(ok, 'ok');
      await load();
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
      return false;
    }
  };
  const claim = async () => {
    try {
      const r = await api<{ units: number }>('/squads/claim', { body: {} });
      setGot(r.units);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível receber', 'danger');
    }
    await Promise.all([load(), refreshToday()]);
  };
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast('Código copiado', 'ok');
    } catch {
      toast(`Código: ${text}`);
    }
  };

  if (!v)
    return (
      <>
        <TopBar title="Esquadrão" back />
        <main className="page">
          <Spinner />
        </main>
      </>
    );
  const { rules, mine } = v;
  const joinInfo = (title: string) => ({
    icon: <Users />,
    title,
    text: 'Os membros veem seu apelido e quantos dias você completou na semana. Você pode sair quando quiser.',
  });
  const joinCode = async () => {
    const ok = await act('/squads/join', { body: { code } }, 'Você entrou no esquadrão');
    if (ok) setCode('');
    return ok;
  };

  return (
    <>
      <TopBar title={mine?.name ?? 'Esquadrão'} back />
      <main className="page">
        {v.reward ? (
          <Card title={`Meta cumprida: ${v.reward.squad}`}>
            <Button block onClick={() => void claim()}>
              <Gift size={18} /> Receber {parcels(v.reward.units)}
            </Button>
          </Card>
        ) : null}

        {mine ? (
          <>
            <div className="stack">
              <h2 className="title">
                {mine.days >= rules.weeklyGoal
                  ? 'Meta da semana cumprida'
                  : `Faltam ${rules.weeklyGoal - mine.days} dias para a meta`}
              </h2>
              <div className="week many" role="img" aria-label={`${mine.days} de ${rules.weeklyGoal} dias`}>
                {Array.from({ length: rules.weeklyGoal }, (_, i) => (
                  <i key={i} className={i < mine.days ? 'on' : ''} />
                ))}
              </div>
              <div className="between sm">
                <span>
                  {mine.days} de {rules.weeklyGoal} dias completos
                </span>
                <span>até {dayMonth(v.endsOn)}</span>
              </div>
            </div>
            <Card className="list">
              {mine.members.map((m) => (
                <div className="it" key={m.userId}>
                  <button className="ig-who grow" onClick={() => navigate(`/c/${m.userId}`)}>
                    <Round p={m} />
                    <span className="ig-name">
                      {m.nickname}
                      {m.me ? ' (você)' : ''}
                    </span>
                    {m.leader ? <Crown size={16} color="var(--gold)" aria-label="Líder" /> : null}
                  </button>
                  <Stat
                    icon={<CalendarCheck />}
                    label="Dias nesta semana"
                    value={m.days}
                    text={`${m.nickname} somou ${m.days} dia(s) para o esquadrão nesta semana.`}
                    {...(m.days >= rules.minOwnDays ? { tone: 'ok' as const } : {})}
                  />
                  {mine.leading && !m.me ? (
                    <Act
                      className="iconbtn"
                      info={{
                        icon: <UserMinus />,
                        title: `Retirar ${m.nickname}`,
                        text: 'Os dias que a pessoa já somou continuam valendo para o esquadrão. O código de convite muda.',
                        action: {
                          label: 'Retirar',
                          danger: true,
                          run: () => act(`/squads/members/${m.userId}`, { method: 'DELETE' }),
                        },
                      }}
                    >
                      <UserMinus size={16} />
                    </Act>
                  ) : null}
                </div>
              ))}
            </Card>
            <Card title="Convidar">
              <Button block variant="ghost" onClick={() => void copy(mine.code)}>
                <Copy size={18} /> {mine.code}
              </Button>
              {mine.leading ? (
                <div className="row" style={{ gap: 12, alignItems: 'center', margin: '12px 0' }}>
                  <div className="grow">Aparecer na lista e aceitar qualquer pessoa</div>
                  <Toggle
                    label="Esquadrão aberto"
                    checked={mine.open}
                    onChange={(o: boolean) => void act('/squads/open', { body: { open: o } })}
                  />
                </div>
              ) : null}
            </Card>
            <div className="stats">
              <Stat
                icon={<CalendarCheck />}
                label="Sua parte"
                value={rules.minOwnDays}
                text={`Para receber o prêmio, você precisa ter completado pelo menos ${rules.minOwnDays} dias na semana.`}
              />
              <Stat
                icon={<Zap />}
                label="Prêmio"
                value={`+${rules.rewardUnits}`}
                text={`${parcels(rules.rewardUnits)} de acelerador universal para cada pessoa que fez a sua parte. Dá para receber até o fim da semana seguinte.`}
              />
              <Stat
                icon={<Users />}
                label="Pessoas"
                value={mine ? `${mine.members.length}/${rules.maxMembers}` : rules.maxMembers}
                text={`Um esquadrão tem até ${rules.maxMembers} pessoas, e cada cidadão participa de um só.`}
              />
            </div>
            <ConfirmButton
              variant="ghost"
              info={{
                icon: <LogOut />,
                title: 'Sair do esquadrão',
                text:
                  mine.members.length === 1
                    ? 'Você é a única pessoa: o esquadrão será encerrado.'
                    : `Os dias que você já somou ficam com o grupo.${mine.leading ? ' A liderança passa para quem está há mais tempo.' : ''}`,
                action: { label: 'Sair', danger: true, run: () => act('/squads/leave', { body: {} }) },
              }}
            >
              Sair do esquadrão
            </ConfirmButton>
          </>
        ) : null}

        {!mine ? <Art id="tropa" bleed height={170} /> : null}
        {!mine || isAdmin ? (
          <Card title="Esquadrões abertos" className="list">
            {v.open.length ? (
              v.open.map((s) => (
                <div className="it" key={s.id}>
                  <div className="grow">
                    <div className="h">{s.name}</div>
                    <div className="sm">
                      {s.members}/{rules.maxMembers} pessoas, {s.days}/{rules.weeklyGoal} dias
                    </div>
                  </div>
                  {isAdmin ? (
                    <button
                      className="iconbtn"
                      aria-label={`Renomear ${s.name}`}
                      onClick={() => setRename({ id: s.id, name: s.name })}
                    >
                      <Pencil size={16} />
                    </button>
                  ) : null}
                  {mine ? null : (
                    <Act
                      className="iconbtn"
                      info={{
                        ...joinInfo(s.name),
                        ...(s.members >= rules.maxMembers
                          ? { blocked: 'Este esquadrão está completo.' }
                          : {
                              action: {
                                label: 'Entrar',
                                run: () =>
                                  act('/squads/join', { body: { id: s.id } }, 'Você entrou no esquadrão'),
                              },
                            }),
                      }}
                    >
                      <DoorOpen size={18} />
                    </Act>
                  )}
                </div>
              ))
            ) : (
              <div className="empty">Nenhum esquadrão aberto. Crie o primeiro.</div>
            )}
          </Card>
        ) : null}

        {!mine ? (
          <>
            <Card title="Tenho um código">
              <Field label="Código de convite">
                <input
                  className="input"
                  maxLength={6}
                  autoCapitalize="characters"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().trim())}
                />
              </Field>
              <ConfirmButton
                disabled={code.length !== 6}
                info={{ ...joinInfo('Entrar com o código'), action: { label: 'Entrar', run: joinCode } }}
              >
                Entrar
              </ConfirmButton>
            </Card>
            <Card title="Criar esquadrão">
              <Field label="Nome (3 a 24 letras)">
                <input
                  className="input"
                  maxLength={24}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <div className="row" style={{ gap: 12, alignItems: 'center', margin: '12px 0' }}>
                <div className="grow">Aparecer na lista e aceitar qualquer pessoa</div>
                <Toggle label="Esquadrão aberto" checked={open} onChange={setOpen} />
              </div>
              <Button
                block
                disabled={name.trim().length < 3}
                onClick={() => void act('/squads', { body: { name, open } }, 'Esquadrão criado')}
              >
                Criar
              </Button>
            </Card>
          </>
        ) : null}
      </main>

      <Sheet open={!!rename} onClose={() => setRename(null)}>
        {rename ? (
          <>
            <div className="h" style={{ fontSize: 17, marginBottom: 8 }}>
              Renomear esquadrão
            </div>
            <Field label="Nome novo (fica na auditoria)">
              <input
                className="input"
                maxLength={24}
                value={rename.name}
                onChange={(e) => setRename({ ...rename, name: e.target.value })}
              />
            </Field>
            <Button
              block
              onClick={async () => {
                if (
                  await act(`/admin/squads/${rename.id}/name`, {
                    method: 'PUT',
                    body: { name: rename.name },
                  })
                )
                  setRename(null);
              }}
            >
              Salvar
            </Button>
          </>
        ) : null}
      </Sheet>
      <Sheet open={got !== null} onClose={() => setGot(null)}>
        <div className="hint">
          <span className="hint-ico won">
            <Gift />
          </span>
          <h2>Meta do esquadrão cumprida</h2>
          <p>Você recebeu {parcels(got ?? 0)} de acelerador universal.</p>
          <Button block onClick={() => setGot(null)}>
            Continuar
          </Button>
        </div>
      </Sheet>
    </>
  );
}
