import { Fragment, lazy, Suspense, useEffect, useState } from 'react';
import { useAndroidBack } from './android-back';
import { navigate, usePath } from './router';
import { CareerAdmin } from './screens/CareerAdmin';
import { Careers } from './screens/Careers';
import { Copa } from './screens/Copa';
import { Projects } from './screens/Projects';
import { Homologation } from './screens/Homologation';
import { Justice } from './screens/Justice';
import { Economy } from './screens/Economy';
import { Games } from './screens/Games';
import { MinigameAdmin } from './screens/MinigameAdmin';
import { Home } from './screens/Home';
import { Login } from './screens/Login';
import { Onboarding } from './screens/Onboarding';
import { Spy } from './screens/Spy';
import { SpyTest } from './screens/SpyTest';
import { SpyTestAdmin } from './screens/SpyTestAdmin';
import { Squad } from './screens/Squad';
import { Maintenance, MaintenanceStrip } from './screens/Maintenance';
import { MaintenanceAdmin } from './screens/MaintenanceAdmin';
import { Medals } from './screens/Medals';
import { Plan } from './screens/Plan';
import { SurveyAdmin } from './screens/SurveyAdmin';
import { AlphaAdmin } from './screens/AlphaAdmin';
import { Alerts } from './screens/Alerts';
import { Profile } from './screens/Profile';
import { Settings } from './screens/Settings';
import { Government } from './screens/Government';
import { Wallet } from './screens/Wallet';
import { Citizen } from './screens/Citizen';
import { Moderation } from './screens/Moderation';
import { PublicProfile } from './screens/PublicProfile';

// O 3D (three.js) só é baixado quando o cidadão abre o Mundo.
const World = lazy(() => import('./screens/World'));
const Town = lazy(() => import('./screens/Town'));
const Airport = lazy(() => import('./screens/Airport'));
const Port = lazy(() => import('./screens/Port'));
const Ornaments = lazy(() => import('./screens/Ornaments'));
const Resources = lazy(() => import('./screens/Resources'));
const Incidents = lazy(() => import('./screens/Incidents'));
const Conflict = lazy(() => import('./screens/Conflict'));
import { useSession } from './session';
import { listenPushTaps, syncPush } from './push';
import { useHeld, useMaintenance } from './maintenance';
import { BottomNav } from './shell';
import { screenRetry } from './net';
import { LoadFail, Spinner } from './ui';
import { Crash } from './ui/Crash';
import { Wins } from './Wins';
import { PlanNewsWatch } from './PlanNews';
import { listenTouches } from './sound';

export function App() {
  const { status, me } = useSession();
  const path = usePath();

  useEffect(() => {
    if (status === 'authed' && me && !me.onboarded && path !== '/cadastro') navigate('/cadastro', true);
  }, [status, me, path]);

  useAndroidBack(status !== 'authed' || !me?.onboarded || path === '/');

  useEffect(listenTouches, []);

  // "Tentar de novo" monta a tela do zero.
  const [tries, setTries] = useState(0);
  useEffect(() => screenRetry.on(() => setTries((n) => n + 1)), []);

  // Avisos no celular: o toque abre a tela certa e o aparelho segue registrado para esta conta.
  useEffect(() => listenPushTaps(), []);
  const userId = me?.onboarded ? me.user.id : null;
  useEffect(() => {
    if (userId) void syncPush();
  }, [userId]);

  // Manutenção (doc 51): fecha o jogo para todos, menos para a administração.
  const upkeep = useMaintenance();
  const held = useHeld();
  const [staff, setStaff] = useState(false);
  const admin = status === 'authed' && !!me?.user.roles.includes('admin');
  if (upkeep?.kind === 'on' && status !== 'loading' && !held && !admin && !(status === 'anon' && staff))
    return <Maintenance upkeep={upkeep} onStaff={status === 'anon' ? () => setStaff(true) : undefined} />;

  return (
    <>
      <Screens path={path} tries={tries} />
      {admin && upkeep?.kind === 'on' && path !== '/admin/manutencao' ? <MaintenanceStrip /> : null}
      {/* Por cima, sem desmontar: o que a pessoa escrevia continua lá quando o servidor volta. */}
      {upkeep?.kind === 'down' && !held ? <Maintenance upkeep={upkeep} /> : null}
    </>
  );
}

function Screens({ path, tries }: { path: string; tries: number }) {
  const { status, me, start } = useSession();

  // Link de teste do jogo dos espiões: funciona sem conta e não abre mais nada do app.
  if (path === '/teste') return <SpyTest />;
  if (status === 'loading') {
    return (
      <main className="center-page">
        <Spinner quiet />
      </main>
    );
  }
  if (status === 'offline') {
    return (
      <main className="center-page">
        <LoadFail text="Sem conexão. Sua conta continua neste aparelho." retry={() => void start()} />
      </main>
    );
  }
  if (status === 'anon') return <Login />;
  if (!me?.onboarded || path === '/cadastro') return <Onboarding />;

  let screen;
  if (path.startsWith('/c/')) screen = <PublicProfile userId={path.slice(3)} />;
  else
    switch (path) {
      case '/carteira':
        screen = <Wallet />;
        break;
      case '/plano':
        screen = <Plan />;
        break;
      case '/avisos':
        screen = <Alerts />;
        break;
      case '/perfil':
        screen = <Profile />;
        break;
      case '/admin/economia':
        screen = me.user.roles.includes('admin') ? <Economy /> : <Home />;
        break;
      case '/admin/config':
        screen = me.user.roles.includes('admin') ? <Settings /> : <Home />;
        break;
      case '/mundo':
        screen = (
          <Suspense
            fallback={
              <main className="center-page">
                <Spinner quiet />
              </main>
            }
          >
            <World />
          </Suspense>
        );
        break;
      case '/aeroporto':
        screen = (
          <Suspense
            fallback={
              <main className="center-page">
                <Spinner quiet />
              </main>
            }
          >
            <Airport />
          </Suspense>
        );
        break;
      case '/enfeites':
        screen = (
          <Suspense
            fallback={
              <main className="center-page">
                <Spinner quiet />
              </main>
            }
          >
            <Ornaments />
          </Suspense>
        );
        break;
      case '/porto':
        screen = (
          <Suspense
            fallback={
              <main className="center-page">
                <Spinner quiet />
              </main>
            }
          >
            <Port />
          </Suspense>
        );
        break;
      case '/recursos':
        screen = (
          <Suspense
            fallback={
              <main className="center-page">
                <Spinner quiet />
              </main>
            }
          >
            <Resources />
          </Suspense>
        );
        break;
      case '/ocorrencias':
        screen = (
          <Suspense
            fallback={
              <main className="center-page">
                <Spinner quiet />
              </main>
            }
          >
            <Incidents />
          </Suspense>
        );
        break;
      case '/bairro':
        screen = (
          <Suspense
            fallback={
              <main className="center-page">
                <Spinner quiet />
              </main>
            }
          >
            <Town />
          </Suspense>
        );
        break;
      case '/jogos':
        screen = <Games />;
        break;
      case '/admin/jogos':
        screen = me.user.roles.includes('admin') ? <MinigameAdmin /> : <Home />;
        break;
      case '/admin/alpha':
        screen = me.user.roles.includes('admin') ? <AlphaAdmin /> : <Home />;
        break;
      case '/admin/pesquisa':
        screen = me.user.roles.includes('admin') ? <SurveyAdmin /> : <Home />;
        break;
      case '/admin/manutencao':
        screen = me.user.roles.includes('admin') ? <MaintenanceAdmin /> : <Home />;
        break;
      case '/admin/testes':
        screen = me.user.roles.includes('admin') ? <SpyTestAdmin /> : <Home />;
        break;
      case '/admin/carreiras':
        screen = me.user.roles.includes('admin') ? <CareerAdmin /> : <Home />;
        break;
      case '/copa':
        screen = <Copa />;
        break;
      case '/projetos':
        screen = <Projects />;
        break;
      case '/esquadrao':
        screen = <Squad />;
        break;
      case '/infiltrados':
        screen = <Spy />;
        break;
      case '/medalhas':
        screen = <Medals />;
        break;
      case '/carreiras':
        screen = <Careers />;
        break;
      case '/homologacao':
        screen = me.user.roles.includes('admin') ? <Homologation /> : <Home />;
        break;
      case '/justica':
        screen = <Justice />;
        break;
      case '/moderacao':
        screen = me.user.roles.includes('admin') ? <Moderation /> : <Home />;
        break;
      case '/cidadao':
        screen = <Citizen />;
        break;
      case '/conflito':
        screen = (
          <Suspense
            fallback={
              <main className="center-page">
                <Spinner quiet />
              </main>
            }
          >
            <Conflict />
          </Suspense>
        );
        break;
      case '/governo':
        screen = <Government />;
        break;
      default:
        screen = <Home />;
    }
  return (
    <>
      <Crash key={path}>
        <Fragment key={tries}>{screen}</Fragment>
      </Crash>
      <Wins path={path} />
      <PlanNewsWatch />
      <BottomNav path={path} />
    </>
  );
}
