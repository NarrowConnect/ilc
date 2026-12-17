import { useEffect } from 'react';
import { navigate, usePath } from './router';
import { Home } from './screens/Home';
import { Login } from './screens/Login';
import { Onboarding } from './screens/Onboarding';
import { Profile } from './screens/Profile';
import { Soon } from './screens/Soon';
import { Wallet } from './screens/Wallet';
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
    case '/mundo':
      screen = (
        <Soon
          title="Mundo"
          phase="Fase 5"
          text="O mapa da nação, seus terrenos e a economia produtiva chegam na Fase 5."
        />
      );
      break;
    case '/jogos':
      screen = (
        <Soon
          title="Central de Jogos"
          phase="Fase 2"
          text="Quizzes e minigames que liberam a renda complementar diária chegam na Fase 2."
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
