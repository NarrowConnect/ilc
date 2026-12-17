import { lazy, Suspense, useEffect } from 'react';
import { navigate, usePath } from './router';
import { Economy } from './screens/Economy';
import { Home } from './screens/Home';
import { Login } from './screens/Login';
import { Onboarding } from './screens/Onboarding';
import { Profile } from './screens/Profile';
import { Soon } from './screens/Soon';
import { Wallet } from './screens/Wallet';

// O 3D (three.js) só é baixado quando o cidadão abre o Mundo.
const World = lazy(() => import('./screens/World'));
import { useSession } from './session';
import { BottomNav } from './shell';
import { Spinner } from './ui';

export function App() {
  const { status, me } = useSession();
  const path = usePath();

  useEffect(() => {
    if (status === 'authed' && me && !me.onboarded && path !== '/cadastro') navigate('/cadastro', true);
  }, [status, me, path]);

  if (status === 'loading') {
    return (
      <main className="center-page">
        <Spinner />
      </main>
    );
  }
  if (status === 'anon') return <Login />;
  if (!me?.onboarded || path === '/cadastro') return <Onboarding />;

  let screen;
  switch (path) {
    case '/carteira':
      screen = <Wallet />;
      break;
    case '/perfil':
      screen = <Profile />;
      break;
    case '/admin/economia':
      screen = me.user.roles.includes('admin') ? <Economy /> : <Home />;
      break;
    case '/mundo':
      screen = (
        <Suspense
          fallback={
            <main className="center-page">
              <Spinner />
            </main>
          }
        >
          <World />
        </Suspense>
      );
      break;
    case '/jogos':
      screen = (
        <Soon
          title="Jogos"
          phase="Em desenho"
          text="Os mini jogos vão fazer parte do Mundo. As recompensas e a renda complementar diária já estão prontas e entram assim que os primeiros mini jogos forem liberados."
        />
      );
      break;
    case '/governo':
      screen = (
        <Soon
          title="Governo"
          phase="Fase 4"
          text="Ministérios, carreiras, ILC 2.0 e participação popular chegam na Fase 4."
        />
      );
      break;
    default:
      screen = <Home />;
  }
  return (
    <>
      {screen}
      <BottomNav path={path} />
    </>
  );
}
