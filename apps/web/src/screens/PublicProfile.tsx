import { useEffect, useState } from 'react';
import { api } from '../api';
import { date } from '../format';
import { TopBar } from '../shell';
import { Card, Spinner } from '../ui';
import { Feed, Round } from './Feed';

interface P {
  userId: string;
  nickname: string;
  citizenNo: string;
  hasAvatar: boolean;
  posts: number;
  since: string;
}

/** Perfil público: só apelido, número de cidadão e as publicações da pessoa. Doc 28. */
export function PublicProfile({ userId }: { userId: string }) {
  const [p, setP] = useState<P | null | false>(null);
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
                  <div className="sm">{p.posts} publicações</div>
                </div>
              </div>
            </Card>
            <Feed authorId={userId} />
          </>
        )}
      </main>
    </>
  );
}
