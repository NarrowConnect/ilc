import { testerNameSchema } from '@nd/shared';
import { useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../api';
import { TopBar } from '../shell';
import { Button, Card, Field, Spinner } from '../ui';
import { Spy, type SpyAccess } from './Spy';
import './Spy.css';

const DEVICE = 'nd_teste_aba';
const NAME = 'nd_teste_nome';

/** Uma identidade por aba: no computador, cada aba é uma pessoa. */
function deviceId() {
  let id = sessionStorage.getItem(DEVICE);
  if (!id) sessionStorage.setItem(DEVICE, (id = crypto.randomUUID()));
  return id;
}

/** Entrada sem conta, por link de teste (doc 39, seção 0.1). Só alcança as salas do jogo. */
export function SpyTest() {
  const [token] = useState(() => location.hash.slice(1).split('.')[0] ?? '');
  const [link, setLink] = useState<{ online: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(() => sessionStorage.getItem(NAME) ?? '');
  const [ready, setReady] = useState(!!name);

  useEffect(() => {
    api<{ online: boolean }>('/spy/teste', { body: { token } })
      .then(setLink)
      .catch((e) =>
        setError(
          e instanceof ApiError && e.status === 404
            ? e.message
            : e instanceof ApiError && e.status === 400
              ? 'Link incompleto. Copie o endereço inteiro'
              : 'Não foi possível abrir. Confira a internet e recarregue',
        ),
      );
  }, [token]);

  const access = useMemo<SpyAccess>(
    () => ({
      ticket: () => api('/spy/teste/ticket', { body: { token, device: deviceId(), name } }),
      report: (report) => api('/spy/teste/reports', { body: { token, name, report } }),
      invite: (code) => `${location.origin}/teste#${token}.${code}`,
      guest: { name, rename: () => setReady(false) },
    }),
    [token, name],
  );
  if (link?.online && ready) return <Spy access={access} />;

  const valid = testerNameSchema.safeParse(name);
  return (
    <>
      <TopBar title="Teste do Infiltrados" />
      <main className="page">
        {error || link?.online === false ? (
          <Card>
            <h2 className="title">Não deu para entrar</h2>
            <p className="sm">{error ?? 'As salas estão fechadas agora. Tente mais tarde.'}</p>
          </Card>
        ) : !link ? (
          <Spinner quiet />
        ) : (
          <form
            className="card stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (!valid.success) return;
              sessionStorage.setItem(NAME, valid.data);
              setName(valid.data);
              setReady(true);
            }}
          >
            <p className="sm">Você entra só para testar o jogo. Não cria conta.</p>
            <Field
              label="Seu nome no teste"
              error={name.length > 1 && !valid.success ? 'Use de 2 a 16 letras ou números' : null}
            >
              <input
                className="input"
                value={name}
                maxLength={16}
                autoComplete="off"
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Button block type="submit" disabled={!valid.success}>
              Entrar no teste
            </Button>
          </form>
        )}
      </main>
    </>
  );
}
