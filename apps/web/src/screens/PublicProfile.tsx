import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { date } from '../format';
import { TopBar } from '../shell';
import { Button, Card, Spinner, useToast } from '../ui';
import { navigate } from '../router';
import { Act } from '../ui/Hint';
import { MedalIcon } from '../ui/MedalIcon';
import '../ui/skills.css';
import { Feed, Round } from './Feed';

interface P {
  userId: string;
  nickname: string;
  citizenNo: string;
  hasAvatar: boolean;
  posts: number;
  since: string;
  followers: number;
  following: number;
  followedByMe: boolean;
  me: boolean;
  medalsPublic: boolean;
  medals: { id: string; name: string; icon: string; description: string }[] | null;
}

/** Perfil público: só apelido, número de cidadão e as publicações da pessoa. Doc 28. */
export function PublicProfile({ userId }: { userId: string }) {
  const [p, setP] = useState<P | null | false>(null);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const follow = async (cur: P) => {
    setBusy(true);
    try {
      const r = await api<{ following: boolean }>(`/feed/follow/${cur.userId}`, {
        method: cur.followedByMe ? 'DELETE' : 'PUT',
      });
      setP({
        ...cur,
        followedByMe: r.following,
        followers: cur.followers + Number(r.following) - Number(cur.followedByMe),
      });
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    api<P>(`/feed/profile/${userId}`)
      .then(setP)
      .catch(() => setP(false));
  }, [userId]);
  return (
    <>
      <TopBar title={p ? p.nickname : 'Perfil'} subtitle={p ? p.citizenNo : undefined} back />
      <main className="page">
        {p === null ? (
          <Spinner />
        ) : p === false ? (
          <Card>
            <div className="empty">Cidadão não encontrado.</div>
          </Card>
        ) : (
          <>
            <Card>
              <div className="row" style={{ gap: 14, alignItems: 'center' }}>
                <Round p={p} size={64} />
                <div className="grow">
                  <div className="h">{p.nickname}</div>
                  <div className="sm">
                    {p.citizenNo} · cidadão desde {date(p.since)}
                  </div>
                </div>
              </div>
              <div className="grid3" style={{ marginTop: 14, textAlign: 'center' }}>
                {(
                  [
                    [p.posts, p.posts === 1 ? 'publicação' : 'publicações'],
                    [p.followers, p.followers === 1 ? 'seguidor' : 'seguidores'],
                    [p.following, 'seguindo'],
                  ] as const
                ).map(([n, label]) => (
                  <div key={label}>
                    <div className="h num">{n}</div>
                    <div className="sm">{label}</div>
                  </div>
                ))}
              </div>
              {p.me ? null : (
                <Button
                  block
                  style={{ marginTop: 14 }}
                  variant={p.followedByMe ? 'secondary' : 'primary'}
                  disabled={busy}
                  onClick={() => void follow(p)}
                >
                  {p.followedByMe ? 'Seguindo' : 'Seguir'}
                </Button>
              )}
            </Card>
            {p.medals && (p.medals.length || p.me) ? (
              <Card title={`Medalhas (${p.medals.length})`}>
                <div className="medal-row">
                  {p.medals.map((m) => (
                    <Act
                      key={m.id}
                      className="medal on"
                      info={{ icon: <MedalIcon id={m.icon} />, title: m.name, text: m.description }}
                    >
                      <MedalIcon id={m.icon} size={24} />
                      <span>{m.name}</span>
                    </Act>
                  ))}
                </div>
                {p.me ? (
                  <Button
                    block
                    variant="ghost"
                    style={{ marginTop: 10 }}
                    onClick={() => navigate('/medalhas')}
                  >
                    {p.medalsPublic ? 'Ver todas' : 'Ver todas · só você vê aqui'}
                  </Button>
                ) : null}
              </Card>
            ) : null}
            <Feed authorId={userId} />
          </>
        )}
      </main>
    </>
  );
}
