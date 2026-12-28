import {
  CHALLENGE_GOAL,
  CHALLENGE_NAME,
  CHALLENGE_OF,
  DIVISION_KINDS,
  DIVISION_NAME,
  HOME_NATION,
  isCapital,
  marchMs,
  MIN_ATTACK_ORG,
  nationById,
  NATIONS,
  neighborsOf,
  provinceById,
  serviceById,
  SUPPORT_IDS,
  SUPPORTS,
  TERRAIN,
  trainCost,
  VETERANCY,
  veterancy,
  type DivisionKind,
  type Support,
} from '@nd/shared';
import {
  BatteryLow,
  Bot,
  Castle,
  Check,
  ChevronRight,
  Clock,
  Dices,
  Dumbbell,
  EyeOff,
  Factory,
  Flag,
  Footprints,
  Gauge,
  Hammer,
  Hand,
  Handshake,
  HeartPulse,
  Info,
  Link2,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  Minus,
  Mountain,
  Newspaper,
  Package,
  Pause,
  Plus,
  RotateCw,
  Route,
  Shield,
  ShieldPlus,
  Sparkles,
  Star,
  Swords,
  Undo2,
  Users,
  Waypoints,
  Wrench,
  X,
  Map as MapIcon,
  type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Art, Thumb } from '../ui/Art';
import { api, ApiError } from '../api';
import { Celebration, Evolution, nextStep, RANKS, type Done } from '../conflict/Evolution';
import { KIND_ABOUT, KIND_ICON, SERVICE_ICON, SUPPORT_ICON } from '../conflict/icons';
import { ChallengeGame } from '../conflict/ChallengeGame';
import { ServiceScene, servicePhoto } from '../conflict/services/ServiceScene';
import type { ServiceStage } from '../conflict/services/scenes';
import { Touch } from '../conflict/services/Touch';
import '../conflict/services/services.css';
import type { War, WarDivision } from '../conflict/types';
import { WarView } from '../conflict/war-scene';
import { when } from '../format';
import { navigate, useBack } from '../router';
import { TopBar } from '../shell';
import { refreshToday } from '../today';
import { Button, Card, ProgressBar, Spinner, Tabs, useToast } from '../ui';
import { Act, Stat, useExplain, useHold, type HintInfo } from '../ui/Hint';
import { NextStep } from '../ui/NextStep';
import { markWin } from '../Wins';
import { PageShell, PopAction, Popover } from './World';
import { play, SERVICE_SCENES, softly, useAmbient, warScene } from '../sound';
import './Conflict.css';

type HqTab = 'servicos' | 'evolucao' | 'comando' | 'nacoes' | 'diario';
const HQ_TABS: { id: HqTab; label: string; about: string; Icon: LucideIcon }[] = [
  {
    id: 'servicos',
    label: 'Serviços',
    about: 'Tarefas da carreira militar. Dão XP a você e material à nação.',
    Icon: Footprints,
  },
  {
    id: 'evolucao',
    label: 'Evolução',
    about: 'Sua patente, a árvore de habilidades, a sequência e as medalhas.',
    Icon: Sparkles,
  },
  {
    id: 'comando',
    label: 'Comando',
    about: 'As forças da nação e as divisões sob as suas ordens.',
    Icon: Shield,
  },
  { id: 'nacoes', label: 'Nações', about: 'Quem está em paz, em guerra ou em trégua.', Icon: Flag },
  {
    id: 'diario',
    label: 'Diário',
    about: 'Relatórios de batalha e o que aconteceu no mapa.',
    Icon: Newspaper,
  },
];
type Page =
  | { type: 'hq'; tab: HqTab }
  | { type: 'province'; id: string; tab: 'info' | 'tropas' }
  | { type: 'challenge'; code: string }
  | null;

const REL: Record<string, { label: string; tone: 'ok' | 'warn' | 'danger' | 'info' }> = {
  paz: { label: 'Paz', tone: 'ok' },
  mobilizacao: { label: 'Mobilização', tone: 'warn' },
  guerra: { label: 'Guerra', tone: 'danger' },
  tregua: { label: 'Trégua', tone: 'info' },
};
const STATUS: Record<WarDivision['status'], string> = {
  treinando: 'Em treinamento',
  pronta: 'Pronta',
  marchando: 'Em marcha',
  combate: 'Em combate',
};

const challengeName = (service: string) => CHALLENGE_NAME[CHALLENGE_OF[service]!]!.toLowerCase();

/** Tempo que falta, curto: "2 h 05 min", "4 min", "agora". */
function left(ms: number) {
  if (ms <= 0) return 'agora';
  const min = Math.ceil(ms / 60_000);
  const h = Math.floor(min / 60);
  if (h >= 48) return `${Math.floor(h / 24)} dias`;
  if (!h) return `${min} min`;
  return min % 60 ? `${h} h ${String(min % 60).padStart(2, '0')} min` : `${h} h`;
}
const relationOf = (w: War, a: string, b: string) =>
  w.relations.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a)) ?? null;

/** Conflito (Fase 7, doc 33): mapa da guerra, comando de divisões e serviços da carreira militar. */
export default function Conflict() {
  const toast = useToast();
  const explain = useExplain();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<WarView | null>(null);
  const [war, setWar] = useState<War | null>(null);
  const [failed, setFailed] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  /** Divisão esperando o destino da marcha. */
  const [moving, setMoving] = useState<string | null>(null);
  const [page, setPage] = useState<Page>(
    location.hash === '#servicos'
      ? { type: 'hq', tab: 'servicos' }
      : location.hash === '#evolucao'
        ? { type: 'hq', tab: 'evolucao' }
        : null,
  );
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const beforeRoute = useRef<War | null>(null);
  const [, setFrame] = useState(0);
  useBack(!!moving, () => setMoving(null));
  const clock = useRef(0);
  const now = Date.now() + clock.current;

  const load = useCallback(async () => {
    try {
      const w = await api<War>('/war');
      clock.current = Date.parse(w.now) - Date.now();
      setWar(w);
      setFailed(false);
      return w;
    } catch {
      setFailed(true);
      return null;
    }
  }, []);

  const mover = war?.divisions.find((d) => d.id === moving) ?? null;
  const targets = war && mover ? targetsOf(war, mover) : [];

  const onTap = useRef<(p: string | null) => void>(() => {});
  onTap.current = (p) => {
    if (moving && p && !targets.some((t) => t.id === p)) {
      toast('Escolha uma província destacada, vizinha da divisão', 'info');
      return;
    }
    setSel(p);
    if (p) softly('aba');
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const view = new WarView(canvas, {
      onTap: (p) => onTap.current(p),
      onFrame: () => setFrame((n) => n + 1),
    });
    viewRef.current = view;
    // Só no desenvolvimento, para encenar a conquista nas conferências de tela.
    if (import.meta.env.DEV) (window as unknown as { __war: WarView }).__war = view;
    const ro = new ResizeObserver(() => view.resize());
    ro.observe(canvas);
    void load();
    // Uma leitura por minuto basta: as marchas são interpoladas pelos horários do servidor.
    const t = setInterval(() => !document.hidden && void load(), 60_000);
    const tick = setInterval(() => setFrame((n) => n + 1), 1000);
    return () => {
      clearInterval(t);
      clearInterval(tick);
      ro.disconnect();
      view.dispose();
      viewRef.current = null;
    };
  }, [load]);
  useEffect(() => {
    if (war) viewRef.current?.setWar(war);
  }, [war]);
  useEffect(() => {
    viewRef.current?.setPaused(!!page);
  }, [page]);
  useEffect(() => {
    viewRef.current?.setHighlight(sel, targets);
  }, [sel, moving, war]);

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try {
      await fn();
      if (ok) toast(ok, 'ok');
      await load();
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
      return false;
    } finally {
      setBusy(false);
    }
  }
  const order = (body: Record<string, unknown>, ok: string) => run(() => api('/war/orders', { body }), ok);

  const start = (service: string) =>
    run(
      () => api('/war/services', { body: { service } }),
      `${serviceById(service)!.name}: serviço iniciado`,
    ).then((ok) => {
      if (ok) setDone(null);
      return ok;
    });
  /** Conclui o serviço e mostra o que mudou, comparando o antes e o depois do servidor. */
  const finish = () => {
    const before = war;
    if (!before?.services.current) return;
    const service = before.services.current.service;
    void run(async () => {
      const r = await api<{ result: 'sucesso' | 'falha' | 'rota' }>('/war/services/finish', { body: {} });
      void refreshToday();
      if (r.result === 'falha') toast('O serviço falhou. Você foi para o hospital', 'danger');
      else if (r.result === 'rota') toast(`Quase lá. Falta: ${challengeName(service)}`, 'info');
      else {
        const after = await load();
        if (after) setDone({ before, after, service });
      }
    }, '');
  };
  const openRoute = () => {
    beforeRoute.current = war;
    setPage({ type: 'challenge', code: CHALLENGE_OF[war!.services.current!.service]! });
  };
  const promote = () => {
    const before = war;
    void run(async () => {
      await api('/careers/militar/promote', { body: {} });
      const after = await load();
      if (after?.me.rank) markWin(`patente:militar:${after.me.rank}`);
      if (before && after) setDone({ before, after, service: null });
    }, '');
  };
  const step = war
    ? nextStep(war, now, {
        finish,
        start: (id) => explain(serviceInfo(war, id, start)),
        promote,
        route: openRoute,
        tab: (tab) => setPage({ type: 'hq', tab }),
      })
    : null;

  useAmbient(war ? warScene(war.season?.theme, war.battles.length) : null);

  function startMove(d: WarDivision) {
    setPage(null);
    setSel(null);
    setMoving(d.id);
    viewRef.current?.focus(d.at, 1.6);
  }

  const at = sel ? viewRef.current?.screenPoint(sel) : null;
  const province = war?.provinces.find((p) => p.id === sel) ?? null;
  const target = targets.find((t) => t.id === sel);
  const ctx = war ? { war, now, busy, order, startMove } : null;

  const arrival =
    war && mover && sel && target
      ? left(
          marchMs({ rules: war.config.rules, specs: war.config.specs, botAggression: 0 }, mover, sel) *
            (1 - war.me.marchPct / 100),
        )
      : '';
  const march = () =>
    order({ action: 'marchar', division: mover!.id, to: sel }, 'Ordem dada. A tropa está em marcha').then(
      (ok) => {
        if (ok) {
          play(target?.hostile ? 'ataque' : 'marcha');
          setMoving(null);
          setSel(null);
        }
        return ok;
      },
    );
  const attackInfo: HintInfo = {
    icon: <Swords />,
    title: sel ? `Atacar ${provinceById(sel).name}` : '',
    text:
      mover && province?.details && province.details.defense > mover.attack * 1.5
        ? 'A defesa é bem mais forte que esta divisão: sozinha, ela deve perder. Você pode recuar depois.'
        : 'A batalha começa na chegada e avança a cada ciclo. Você pode recuar depois.',
    rows: [
      { icon: <Swords />, label: 'Sua força', value: (mover?.attack ?? 0).toLocaleString('pt-BR') },
      {
        icon: <Shield />,
        label: 'Defesa',
        value: province?.details?.defense.toLocaleString('pt-BR') ?? 'Desconhecida',
      },
      { icon: <Clock />, label: 'Chegada em', value: arrival },
    ],
    action: { label: 'Atacar', danger: true, run: march },
  };

  return (
    <>
      <TopBar
        className="overlay"
        title={mover ? mover.name : 'Conflito'}
        subtitle={
          mover
            ? 'Toque no destino destacado'
            : war
              ? `${war.me.rankName ?? 'Civil'}. ${Date.parse(war.nextCycleAt) > now ? `Ciclo em ${left(Date.parse(war.nextCycleAt) - now)}` : 'Ciclo em andamento'}`
              : 'Defesa e estratégia'
        }
        right={
          <>
            <button className="iconbtn" aria-label="Girar a vista" onClick={() => viewRef.current?.rotate(1)}>
              <RotateCw size={18} />
            </button>
            {moving ? (
              <button
                className="iconbtn on"
                aria-label="Cancelar marcha"
                onClick={() => {
                  setMoving(null);
                  setSel(null);
                }}
              >
                <X size={18} />
              </button>
            ) : null}
          </>
        }
      />
      <div className="world under-bar">
        <canvas ref={canvasRef} className="world-canvas" aria-label="Mapa do conflito" />
        <div className="world-zoom">
          <button className="iconbtn" aria-label="Aproximar" onClick={() => viewRef.current?.zoomBy(1.25)}>
            <Plus size={18} />
          </button>
          <button className="iconbtn" aria-label="Afastar" onClick={() => viewRef.current?.zoomBy(0.8)}>
            <Minus size={18} />
          </button>
        </div>
        {!war ? (
          <div className="world-center">
            {failed ? (
              <Card>
                <p className="sm">Não foi possível carregar o mapa do conflito.</p>
                <Button block style={{ marginTop: 10 }} onClick={() => void load()}>
                  Tentar de novo
                </Button>
              </Card>
            ) : (
              <Spinner />
            )}
          </div>
        ) : (
          <div className="war-dock">
            {step && !moving && !sel ? <NextStep step={step} busy={busy} /> : null}
            <nav className="war-bar" aria-label="Quartel">
              {HQ_TABS.map(({ id, label, about, Icon }) => (
                <Act
                  key={id}
                  direct
                  className=""
                  info={{
                    icon: <Icon />,
                    title: label,
                    text: about,
                    action: { label: 'Abrir', run: () => setPage({ type: 'hq', tab: id }) },
                  }}
                >
                  <Icon size={20} />
                  {label}
                </Act>
              ))}
            </nav>
          </div>
        )}

        {war && sel && at && province ? (
          <Popover x={at.x} y={at.y} onClose={() => setSel(null)}>
            <div className="pop-title">{provinceById(sel).name}</div>
            <div className="pop-sub">
              {TERRAIN[provinceById(sel).terrain].name}, {nationById(province.owner).name}
              {isCapital(sel) ? ', capital' : ''}
            </div>
            {mover && target ? (
              <>
                <div className="stats pop-stats">
                  <Stat
                    icon={<Clock />}
                    label="Chegada em"
                    value={arrival}
                    text="Tempo da marcha. Pode fechar o app."
                  />
                  {target.hostile ? (
                    <>
                      <Stat
                        icon={<Swords />}
                        label="Sua força"
                        value={mover.attack.toLocaleString('pt-BR')}
                        text="Ataque da divisão agora, com veterania, apoio e estado da tropa."
                      />
                      <Stat
                        icon={<Shield />}
                        label="Defesa"
                        value={province.details?.defense.toLocaleString('pt-BR') ?? '?'}
                        text={
                          province.details
                            ? 'Força estimada de quem defende.'
                            : 'Longe demais para a sua patente enxergar.'
                        }
                      />
                    </>
                  ) : null}
                </div>
                <div className="pop-actions">
                  <PopAction
                    icon={target.hostile ? <Swords size={18} /> : <Footprints size={18} />}
                    label={target.hostile ? 'Atacar' : 'Marchar'}
                    primary
                    disabled={busy}
                    onClick={() => (target.hostile ? explain(attackInfo) : void march())}
                  />
                </div>
              </>
            ) : (
              <div className="pop-actions">
                <PopAction
                  icon={<Info size={18} />}
                  label="Informações"
                  onClick={() => setPage({ type: 'province', id: sel, tab: 'info' })}
                />
                <PopAction
                  icon={<Users size={18} />}
                  label="Tropas"
                  primary
                  onClick={() => setPage({ type: 'province', id: sel, tab: 'tropas' })}
                />
              </div>
            )}
          </Popover>
        ) : null}
      </div>

      {ctx && page?.type === 'province' ? (
        <ProvincePage
          {...ctx}
          id={page.id}
          tab={page.tab}
          onTab={(tab) => setPage({ ...page, tab })}
          onClose={() => setPage(null)}
        />
      ) : null}
      {ctx && page?.type === 'hq' ? (
        <PageShell title="Quartel" subtitle={war!.me.rankName ?? 'Civil'} onClose={() => setPage(null)}>
          {step ? <NextStep step={step} busy={busy} /> : null}
          <div className="icon-tabs" role="tablist">
            {HQ_TABS.map((t) => (
              <IconTab
                key={t.id}
                {...t}
                on={page.tab === t.id}
                onClick={() => setPage({ type: 'hq', tab: t.id })}
              />
            ))}
          </div>
          {page.tab === 'servicos' ? (
            <Services {...ctx} start={start} finish={finish} onRoute={openRoute} reload={load} />
          ) : null}
          {page.tab === 'evolucao' ? (
            <Evolution
              war={war!}
              busy={busy}
              promote={promote}
              learn={(skill) => run(() => api('/war/skills', { body: { skill } }), 'Habilidade aprendida')}
            />
          ) : null}
          {page.tab === 'comando' ? <Command {...ctx} /> : null}
          {page.tab === 'nacoes' ? <Nations {...ctx} /> : null}
          {page.tab === 'diario' ? <Diary {...ctx} /> : null}
        </PageShell>
      ) : null}
      {page?.type === 'challenge' ? (
        <PageShell
          title={CHALLENGE_NAME[page.code]!}
          onClose={() => setPage({ type: 'hq', tab: 'servicos' })}
        >
          <ChallengeGame
            code={page.code}
            onDone={(passed) => {
              setPage({ type: 'hq', tab: 'servicos' });
              void refreshToday();
              const before = beforeRoute.current;
              void load().then((after) => {
                if (passed && before?.services.current && after)
                  setDone({ before, after, service: before.services.current.service });
              });
            }}
          />
        </PageShell>
      ) : null}
      <Celebration
        done={done}
        busy={busy}
        onClose={() => setDone(null)}
        onRepeat={(id) => void start(id)}
        onSkills={() => {
          setDone(null);
          setPage({ type: 'hq', tab: 'evolucao' });
        }}
      />
    </>
  );
}

/** Aba do Quartel: só o ícone; o nome aparece na aba aberta e no toque longo. */
function IconTab({
  label,
  about,
  Icon,
  on,
  onClick,
}: (typeof HQ_TABS)[number] & { on: boolean; onClick: () => void }) {
  const hold = useHold({ icon: <Icon />, title: label, text: about });
  return (
    <button role="tab" aria-selected={on} aria-label={label} className="hintable" onClick={onClick} {...hold}>
      <Icon size={20} />
      {on ? <span>{label}</span> : null}
    </button>
  );
}

function targetsOf(w: War, d: WarDivision) {
  return neighborsOf(d.at).flatMap((id) => {
    const owner = w.provinces.find((p) => p.id === id)!.owner;
    if (owner === d.nation) return [{ id, hostile: false }];
    const ok =
      relationOf(w, owner, d.nation)?.status === 'guerra' && !isCapital(id) && d.org >= MIN_ATTACK_ORG;
    return ok ? [{ id, hostile: true }] : [];
  });
}

interface Ctx {
  war: War;
  now: number;
  busy: boolean;
  order: (body: Record<string, unknown>, ok: string) => Promise<boolean>;
  startMove: (d: WarDivision) => void;
}

// ───────────── Província ─────────────

const x = (n: number) => `×${n.toLocaleString('pt-BR')}`;

function ProvincePage({
  id,
  tab,
  onTab,
  onClose,
  ...ctx
}: Ctx & {
  id: string;
  tab: 'info' | 'tropas';
  onTab: (t: 'info' | 'tropas') => void;
  onClose: () => void;
}) {
  const { war, now, busy, order } = ctx;
  const def = provinceById(id);
  const terrain = TERRAIN[def.terrain];
  const p = war.provinces.find((q) => q.id === id)!;
  const battle = war.battles.find((b) => b.province === id);
  const troops = war.divisions.filter((d) => d.at === id || (!!battle && d.battle === battle.id));
  const { rules } = war.config;
  const hidden = (
    <Card>
      <div className="war-line">
        <EyeOff size={20} color="var(--muted)" />
        <p className="sm">Longe demais para a sua patente enxergar.</p>
      </div>
    </Card>
  );
  const fort = p.details;
  return (
    <PageShell title={def.name} subtitle={`${terrain.name}, ${nationById(p.owner).name}`} onClose={onClose}>
      <Tabs
        tabs={[
          { id: 'info', label: 'Informações' },
          { id: 'tropas', label: `Tropas${p.details ? ` (${troops.length})` : ''}` },
        ]}
        value={tab}
        onChange={onTab}
      />
      {battle ? <BattleCard war={war} b={battle} now={now} /> : null}
      {tab === 'info' ? (
        <>
          <Card title="Terreno">
            <div className="stats">
              <Stat
                icon={<Mountain />}
                label="Terreno na defesa"
                value={x(terrain.defense)}
                text={`${terrain.name}: multiplica a força de quem defende aqui.`}
              />
              <Stat
                icon={<Footprints />}
                label="Velocidade de marcha"
                value={x(terrain.speed)}
                text="Quanto mais alto, mais depressa a tropa entra nesta província."
              />
              <Stat
                icon={<Factory />}
                label="Indústria"
                value={(def.industry * rules.materialPerIndustry).toLocaleString('pt-BR')}
                text="Material bélico que a província dá à nação a cada ciclo."
              />
              <Stat
                icon={<Link2 />}
                label="Suprimento"
                value={p.supplied ? 'Ligada' : 'Cortado'}
                tone={p.supplied ? 'ok' : 'danger'}
                text="Tropa sem ligação com a capital por terra própria luta com menos força."
              />
              <Stat
                icon={<Waypoints />}
                label="Fronteiras"
                value={neighborsOf(id).length}
                text={neighborsOf(id)
                  .map((n) => provinceById(n).name)
                  .join(', ')}
              />
            </div>
          </Card>
          {fort ? (
            <Card title="Defesa">
              <div className="war-head">
                <div className="stats grow">
                  <Stat
                    icon={<Shield />}
                    label="Força de defesa"
                    value={fort.defense.toLocaleString('pt-BR')}
                    text="Soma da guarnição, das divisões, do terreno e da fortificação."
                  />
                  <Stat
                    icon={<Users />}
                    label="Guarnição local"
                    value={`${fort.garrison}%`}
                    text="Defende a província mesmo sem divisões. Recompõe-se fora de batalha."
                  />
                  <Stat
                    icon={<Castle />}
                    label="Fortificação"
                    value={`${fort.fort}/${rules.fortMax}`}
                    text={
                      fort.fortReadyAt
                        ? `Próximo nível pronto em ${left(fort.fortReadyAt - now)}.`
                        : 'Cada nível deixa a defesa mais forte.'
                    }
                  />
                </div>
                {p.owner === HOME_NATION && war.me.canStaff && fort.fort < rules.fortMax ? (
                  <Act
                    disabled={busy}
                    info={{
                      icon: <Hammer />,
                      title: 'Fortificar',
                      text: `Sobe ${def.name} para o nível ${fort.fort + 1} e fortalece a defesa.`,
                      rows: [
                        { icon: <Package />, label: 'Material', value: rules.fortCost },
                        { icon: <Clock />, label: 'Duração', value: `${rules.fortHours} h` },
                      ],
                      blocked: fort.fortReadyAt
                        ? `Já há uma obra aqui, pronta em ${left(fort.fortReadyAt - now)}.`
                        : war.home.material < rules.fortCost
                          ? 'Falta material bélico para esta obra.'
                          : null,
                      action: {
                        label: 'Fortificar',
                        run: () =>
                          order({ action: 'fortificar', province: id }, 'Obra de fortificação iniciada'),
                      },
                    }}
                  />
                ) : null}
              </div>
            </Card>
          ) : (
            hidden
          )}
        </>
      ) : p.details ? (
        troops.length ? (
          troops.map((d) => <DivisionCard key={d.id} d={d} {...ctx} />)
        ) : (
          <Card>
            <p className="sm">Só a guarnição local está aqui.</p>
          </Card>
        )
      ) : (
        hidden
      )}
    </PageShell>
  );
}

function BattleCard({ war, b, now }: { war: War; b: War['battles'][number]; now: number }) {
  const last = b.rounds.at(-1);
  return (
    <Card title="Batalha em curso">
      <p className="sm">
        {nationById(b.attacker).name} ataca {nationById(b.defender).name}
      </p>
      {last ? (
        <>
          <Balance ratio={last.ratio} a={nationById(b.attacker).color} d={nationById(b.defender).color} />
          <div className="stats">
            <Stat
              icon={<Swords />}
              label="Ataque"
              value={`${last.attack.divisions}, ${last.attack.org}%`}
              text="Divisões que atacam e a organização média delas."
            />
            <Stat
              icon={<Shield />}
              label="Defesa"
              value={`${last.defense.divisions}, ${last.defense.garrison}%`}
              text="Divisões que defendem e o que resta da guarnição local."
            />
            <Stat
              icon={<Clock />}
              label="Próximo ciclo"
              value={left(Date.parse(war.nextCycleAt) - now)}
              text="A batalha avança um passo a cada ciclo, mesmo com o app fechado."
            />
          </div>
        </>
      ) : null}
    </Card>
  );
}
const Balance = ({ ratio, a, d }: { ratio: number; a: string; d: string }) => (
  <div className="war-balance" role="img" aria-label={`Ataque ${ratio}%, defesa ${100 - ratio}%`}>
    <span style={{ width: `${ratio}%`, background: a }} />
    <span style={{ flex: 1, background: d }} />
  </div>
);

function DivisionCard({ war, now, busy, order, startMove, d }: Ctx & { d: WarDivision }) {
  const own = d.nation === HOME_NATION;
  const besieged = war.battles.some((b) => b.province === d.at);
  const Kind = KIND_ICON[d.kind];
  const vet = veterancy(d.xp);
  const until = d.status === 'marchando' ? d.arriveAt : d.status === 'treinando' ? d.readyAt : null;
  const [StatusIcon, about] = {
    treinando: [Dumbbell, 'Está em formação na capital.'],
    pronta: [Check, 'Livre para receber ordens.'],
    marchando: [Footprints, `Vai para ${d.to ? provinceById(d.to).name : ''}.`],
    combate: [Swords, 'Está lutando. A batalha avança a cada ciclo.'],
  }[d.status] as [LucideIcon, string];
  const about2 = {
    icon: <Kind />,
    title: d.name,
    text: KIND_ABOUT[d.kind],
    rows: [
      { icon: <MapPin />, label: 'Onde está', value: provinceById(d.at).name },
      { icon: <Star />, label: 'Veterania', value: VETERANCY[vet] },
      ...d.supports.map((s) => {
        const I = SUPPORT_ICON[s];
        return { icon: <I />, label: SUPPORTS[s].name, value: SUPPORTS[s].effect };
      }),
      ...(own
        ? [
            {
              icon: <Shield />,
              label: 'Comando',
              value: d.mine ? 'Você' : d.commanded ? 'Outro militar' : 'Estado-Maior',
            },
          ]
        : []),
    ],
  };
  return (
    <Card>
      <div className="war-head">
        <Act info={about2} className="war-kind">
          <Kind size={24} style={{ color: nationById(d.nation).color }} />
        </Act>
        <div className="grow">
          <div className="h">{d.name}</div>
          <div className="sm war-inline">
            {vet ? <span aria-label={VETERANCY[vet]}>{'★'.repeat(vet)}</span> : null}
            {d.supports.map((s) => {
              const I = SUPPORT_ICON[s];
              return <I key={s} size={14} aria-label={SUPPORTS[s].name} />;
            })}
            <span>{provinceById(d.at).name}</span>
          </div>
        </div>
        {d.mine ? (
          <>
            {d.status === 'pronta' ? (
              <Act
                direct
                disabled={busy}
                info={{
                  icon: <Footprints />,
                  title: 'Marchar',
                  text: 'Escolha no mapa a província vizinha. Terra inimiga em guerra é atacada.',
                  blocked: besieged ? 'Há uma batalha nesta província. Espere o fim dela.' : null,
                  action: { label: 'Escolher destino', run: () => startMove(d) },
                }}
              />
            ) : (
              <Act
                disabled={busy}
                info={{
                  icon: <Undo2 />,
                  title: 'Recuar',
                  text:
                    d.status === 'combate'
                      ? 'A divisão deixa a batalha e perde organização.'
                      : 'A divisão desiste da marcha e volta.',
                  action: {
                    label: 'Recuar',
                    danger: true,
                    run: () => order({ action: 'recuar', division: d.id }, 'A divisão recuou'),
                  },
                }}
              />
            )}
            <Act
              className="act quiet"
              disabled={busy}
              info={{
                icon: <LogOut />,
                title: 'Entregar comando',
                text: `A ${d.name} volta ao Estado-Maior, que só defende.`,
                action: {
                  label: 'Entregar',
                  run: () =>
                    order({ action: 'liberar', division: d.id }, 'Comando devolvido ao Estado-Maior'),
                },
              }}
            />
          </>
        ) : own && !d.commanded && d.status !== 'treinando' && war.me.commandSlots ? (
          <Act
            disabled={busy}
            info={{
              icon: <ShieldPlus />,
              title: 'Assumir comando',
              text: `Você passa a dar as ordens da ${d.name}.`,
              rows: [
                {
                  icon: <Shield />,
                  label: 'Você comanda',
                  value: `${war.me.commanding} de ${war.me.commandSlots}`,
                },
              ],
              blocked:
                war.me.commanding >= war.me.commandSlots
                  ? 'Você já comanda o máximo da sua patente. Entregue uma divisão antes.'
                  : null,
              action: {
                label: 'Assumir',
                run: () => order({ action: 'assumir', division: d.id }, `Você comanda a ${d.name}`),
              },
            }}
          />
        ) : null}
      </div>
      <div className="stats" style={{ marginTop: 10 }}>
        <Stat
          icon={<StatusIcon />}
          label={STATUS[d.status]}
          value={until ? left(until - now) : STATUS[d.status]}
          text={about}
          tone={d.status === 'combate' ? 'danger' : d.status === 'pronta' ? 'ok' : undefined}
        />
        <Stat
          icon={<HeartPulse />}
          label="Integridade"
          value={`${Math.round(d.integrity)}%`}
          tone={d.integrity < 35 ? 'danger' : undefined}
          text="Efetivo e equipamento inteiros. Perto de zero, a divisão é desfeita."
        />
        <Stat
          icon={<Flag />}
          label="Organização"
          value={`${Math.round(d.org)}%`}
          tone={d.org < 35 ? 'danger' : undefined}
          text="Preparo para lutar. Cai no combate e volta com o descanso; baixa demais, a divisão recua."
        />
      </div>
    </Card>
  );
}

// ───────────── Serviços ─────────────

/** Janela de um serviço: o que é, quanto dura e rende, e a confirmação. */
function serviceInfo(war: War, id: string, start: (service: string) => unknown): HintInfo {
  const s = war.services.items.find((i) => i.id === id)!;
  const I = SERVICE_ICON[id] ?? Package;
  const { current, hospitalUntil } = war.services;
  return {
    icon: <I />,
    title: s.name,
    text: s.risk
      ? `${s.description} No fim há um sorteio e um desafio: ${challengeName(id)}. Se falhar, você fica um tempo no hospital, sem perder XP nem Đ.`
      : `${s.description} Pode fechar o app enquanto o tempo corre.`,
    rows: [
      { icon: <Clock />, label: 'Duração', value: left(s.minutes * 60_000) },
      { icon: <Star />, label: 'XP militar', value: `+${s.xp}` },
      { icon: <Package />, label: 'Material para a nação', value: `+${s.material.toLocaleString('pt-BR')}` },
      ...(s.risk
        ? [
            { icon: <Dices />, label: 'Chance no sorteio', value: `${s.chancePct}%` },
            {
              icon: <HeartPulse />,
              label: 'Hospital se falhar',
              value: left(s.hospitalHours * 3_600_000),
            },
          ]
        : []),
    ],
    blocked: s.locked
      ? `Abre na patente ${RANKS[s.minRank]}.`
      : hospitalUntil
        ? 'Você está no hospital.'
        : current
          ? 'Termine antes o serviço em andamento.'
          : null,
    action: { label: 'Começar', run: () => start(id) },
  };
}

function Services({
  war,
  now,
  busy,
  start,
  finish,
  onRoute,
  reload,
}: Ctx & {
  start: (service: string) => unknown;
  finish: () => void;
  onRoute: () => void;
  reload: () => Promise<War | null>;
}) {
  const { items, current, hospitalUntil } = war.services;
  if (!war.me.soldier)
    return (
      <Card title="Carreira militar">
        <p className="sm">Aliste-se para prestar serviços, ganhar XP e subir de patente.</p>
        <Button block style={{ marginTop: 10 }} onClick={() => navigate('/carreiras')}>
          Ver a prova de admissão
        </Button>
      </Card>
    );
  const me = war.me.rank ?? 0;
  // A patente da pessoa primeiro, depois as que já passou e, no fim, as que ainda vêm.
  const groups = RANKS.map((_, rank) => ({ rank, list: items.filter((s) => s.minRank === rank) })).sort(
    (a, b) => (a.rank > me ? 100 + a.rank : -a.rank) - (b.rank > me ? 100 + b.rank : -b.rank),
  );
  return (
    <>
      {current ? (
        <CurrentService
          key={current.id}
          war={war}
          now={now}
          busy={busy}
          finish={finish}
          onRoute={onRoute}
          reload={reload}
        />
      ) : (
        <Art id="tropa" bleed height={170} />
      )}
      <div className="list">
        <button className="it" onClick={() => navigate('/jogos#campo')}>
          <Thumb id="campo" />
          <span className="grow">
            <span className="h">Treino: Campo Seguro</span>
            <span className="sm" style={{ display: 'block' }}>
              Abra um caminho para os civis e ganhe XP militar
            </span>
          </span>
          <ChevronRight size={18} color="var(--muted)" />
        </button>
        <button className="it" onClick={() => navigate('/jogos#radar')}>
          <Thumb id="radar" />
          <span className="grow">
            <span className="h">Treino: Vigia do Radar</span>
            <span className="sm" style={{ display: 'block' }}>
              Identifique os contatos na tela e ganhe XP militar
            </span>
          </span>
          <ChevronRight size={18} color="var(--muted)" />
        </button>
      </div>
      {hospitalUntil ? (
        <Card>
          <div className="war-line">
            <HeartPulse size={22} color="var(--danger)" />
            <p className="sm">
              No hospital. Alta em <b>{left(Date.parse(hospitalUntil) - now)}</b>.
            </p>
          </div>
        </Card>
      ) : null}
      {groups.map(({ rank, list }) => (
        <section key={rank} className="sv-group">
          <h2 className="h">
            {RANKS[rank]}
            {rank > me ? <Lock size={15} aria-label="Bloqueado" /> : null}
          </h2>
          {list.map((s) => {
            const info = serviceInfo(war, s.id, start);
            return (
              <Act
                key={s.id}
                info={info}
                className={`war-service ${s.locked ? 'locked' : ''}`}
                disabled={busy}
              >
                <img className="sv-photo" src={servicePhoto(s.id)} alt="" loading="lazy" />
                <span className="grow">
                  <b>{s.name}</b>
                  <span className="war-inline">
                    <Clock size={14} /> {left(s.minutes * 60_000)}
                    <Star size={14} /> {s.xp}
                    <Package size={14} /> {s.material.toLocaleString('pt-BR')}
                    {s.risk ? (
                      <span className="sv-risk">
                        <Dices size={14} /> {s.chancePct}%
                      </span>
                    ) : null}
                  </span>
                </span>
              </Act>
            );
          })}
        </section>
      ))}
    </>
  );
}

/** O serviço em curso: a cena, o relógio, a ajuda e o que fazer no fim. */
function CurrentService({
  war,
  now,
  busy,
  finish,
  onRoute,
  reload,
}: {
  war: War;
  now: number;
  busy: boolean;
  finish: () => void;
  onRoute: () => void;
  reload: () => Promise<War | null>;
}) {
  const toast = useToast();
  const stage = useRef<ServiceStage | null>(null);
  const [helping, setHelping] = useState(false);
  const current = war.services.current!;
  useAmbient(SERVICE_SCENES[current.service] ?? null);
  const pct = war.services.touchPct;
  const end = Date.parse(current.endsAt);
  const begun = Date.parse(current.startedAt);
  const wait = end - now;
  const code = CHALLENGE_OF[current.service];
  const helped = (passed: boolean) => {
    void reload().then((w) => {
      setHelping(false);
      const xp = w?.services.current?.xp;
      if (passed) {
        play('conquista');
        toast(xp ? `Boa! Este serviço agora vale ${xp} XP` : 'Boa! Você ajudou', 'ok');
      } else toast('Desta vez não deu. O serviço segue normal', 'info');
    });
  };
  return (
    <section className="sv-now">
      <ServiceScene id={current.service} stage={stage} />
      <div className="sv-now-head">
        <h2 className="h">{serviceById(current.service)!.name}</h2>
        <span className="war-inline">
          <Star size={15} /> {current.xp}
        </span>
      </div>
      {helping ? (
        <Touch onHit={() => stage.current?.boost()} onDone={helped} />
      ) : current.status === 'rota' ? (
        <>
          <p className="sm">
            {current.routeStarted
              ? 'Desafio em andamento. Se foi interrompido, conta como falha quando o tempo acabar.'
              : `Falta o desafio: ${challengeName(current.service)}, ${CHALLENGE_GOAL[code!]}. É uma chance só; se sair no meio, vale o que já respondeu.`}
          </p>
          {!current.routeStarted ? (
            <Button block onClick={onRoute}>
              <Route size={16} /> Começar o desafio
            </Button>
          ) : null}
        </>
      ) : wait > 0 ? (
        <>
          <ProgressBar
            value={Math.max(0, now - begun)}
            max={end - begun}
            label="Pode fechar o app"
            right={left(wait)}
          />
          {current.touch === 'acertou' ? (
            <p className="war-inline sv-ok">
              <Check size={16} /> Você ajudou: mais XP neste serviço
            </p>
          ) : !current.touch && pct > 0 ? (
            <Button block onClick={() => setHelping(true)}>
              <Hand size={16} /> Ajudar: +{pct}% de XP
            </Button>
          ) : null}
        </>
      ) : (
        <Button block disabled={busy} onClick={finish}>
          <Check size={16} /> Concluir
        </Button>
      )}
    </section>
  );
}

// ───────────── Comando ─────────────

function Command(ctx: Ctx) {
  const { war, busy, order } = ctx;
  const { rules, specs } = war.config;
  const [kind, setKind] = useState<DivisionKind>('infantaria');
  const [supports, setSupports] = useState<Support[]>([]);
  const mine = war.divisions.filter((d) => d.mine);
  const training = war.divisions.filter((d) => d.nation === HOME_NATION && d.status === 'treinando');
  const free = war.divisions.filter(
    (d) => d.nation === HOME_NATION && !d.commanded && d.status !== 'treinando',
  );
  const cost = trainCost({ rules, specs, botAggression: 0 }, kind, supports);
  const s = specs[kind];
  const Kind = KIND_ICON[kind];
  const n = (v: number) => v.toLocaleString('pt-BR');
  return (
    <>
      <Card title="Forças da nação">
        <div className="stats">
          <Stat
            icon={<Package />}
            label="Material bélico"
            value={n(Math.round(war.home.material))}
            text="Paga a formação, as obras e a manutenção das divisões. Os serviços militares aumentam."
          />
          <Stat
            icon={<Factory />}
            label="Produção por ciclo"
            value={`+${n(war.home.income)}`}
            tone="ok"
            text="Vem da indústria das províncias ligadas à capital."
          />
          <Stat
            icon={<Wrench />}
            label="Manutenção por ciclo"
            value={`−${n(war.home.upkeep)}`}
            text="O que as divisões gastam. Sem material, elas perdem força."
          />
          <Stat
            icon={<Users />}
            label="Efetivo livre"
            value={`${n(Math.round(war.home.reserve))}/${n(war.home.capacity)}`}
            text="Pontos de efetivo que a população oferece. Cada divisão, pronta ou em treinamento, ocupa uma parte."
          />
          <Stat
            icon={<Dumbbell />}
            label="Centros de treinamento"
            value={`${training.length}/${rules.trainingSlots}`}
            text="Quantas divisões se formam ao mesmo tempo."
          />
          <Stat
            icon={<Shield />}
            label="Divisões que você comanda"
            value={`${war.me.commanding}/${war.me.commandSlots}`}
            text="O limite cresce com a patente, a partir de Sargento."
          />
        </div>
      </Card>
      {mine.map((d) => (
        <DivisionCard key={d.id} {...ctx} d={d} />
      ))}
      {war.me.canStaff ? (
        <Card title="Formar divisão">
          <div className="war-picks">
            {DIVISION_KINDS.map((k) => {
              const I = KIND_ICON[k];
              return (
                <Act
                  key={k}
                  direct
                  className="war-pick"
                  pressed={k === kind}
                  info={{
                    icon: <I />,
                    title: DIVISION_NAME[k],
                    text: KIND_ABOUT[k],
                    rows: [
                      { icon: <Swords />, label: 'Ataque', value: specs[k].attack },
                      { icon: <Shield />, label: 'Defesa', value: specs[k].defense },
                      { icon: <Gauge />, label: 'Mobilidade', value: x(specs[k].mobility) },
                      { icon: <Wrench />, label: 'Manutenção por ciclo', value: n(specs[k].upkeep) },
                      { icon: <Users />, label: 'Efetivo', value: specs[k].manpower },
                    ],
                    action: { label: 'Escolher', run: () => setKind(k) },
                  }}
                >
                  <I size={26} />
                  <span>{DIVISION_NAME[k]}</span>
                </Act>
              );
            })}
          </div>
          <div className="h" style={{ marginTop: 12 }}>
            Apoios: até 2
          </div>
          <div className="war-picks five">
            {SUPPORT_IDS.map((id) => {
              const I = SUPPORT_ICON[id];
              const on = supports.includes(id);
              return (
                <Act
                  key={id}
                  direct
                  className="war-pick"
                  pressed={on}
                  info={{
                    icon: <I />,
                    title: SUPPORTS[id].name,
                    text: `${SUPPORTS[id].effect}. Aumenta o custo da divisão em ${rules.supportCostPct}%.`,
                    blocked: !on && supports.length >= 2 ? 'Uma divisão leva até 2 apoios.' : null,
                    action: {
                      label: on ? 'Tirar' : 'Escolher',
                      run: () => setSupports((l) => (on ? l.filter((q) => q !== id) : [...l, id])),
                    },
                  }}
                >
                  <I size={24} />
                </Act>
              );
            })}
          </div>
          <Act
            className="btn btn-primary btn-block war-form"
            disabled={busy}
            info={{
              icon: <Kind />,
              title: `Formar ${DIVISION_NAME[kind].toLowerCase()}`,
              text: supports.length
                ? `Com ${supports.map((q) => SUPPORTS[q].name.toLowerCase()).join(' e ')}. Fica pronta na capital.`
                : 'Sem apoios. Fica pronta na capital.',
              rows: [
                { icon: <Package />, label: 'Material', value: n(cost) },
                { icon: <Users />, label: 'Efetivo', value: s.manpower },
                { icon: <Clock />, label: 'Treinamento', value: `${s.trainHours} h` },
              ],
              blocked:
                training.length >= rules.trainingSlots
                  ? 'Todos os centros de treinamento estão ocupados.'
                  : war.home.material < cost
                    ? 'Falta material bélico.'
                    : war.home.reserve < s.manpower
                      ? 'Falta efetivo na reserva.'
                      : null,
              action: {
                label: 'Formar',
                run: () => order({ action: 'formar', kind, supports }, 'Divisão em treinamento na capital'),
              },
            }}
          >
            Formar <Package size={16} /> {n(cost)} <Clock size={16} /> {s.trainHours} h
          </Act>
        </Card>
      ) : null}
      {training.map((d) => (
        <DivisionCard key={d.id} {...ctx} d={d} />
      ))}
      {free.length ? <div className="h">Com o Estado-Maior</div> : null}
      {free.map((d) => (
        <DivisionCard key={d.id} {...ctx} d={d} />
      ))}
    </>
  );
}

// ───────────── Nações e diário ─────────────

const REL_ABOUT: Record<string, string> = {
  paz: 'Sem combates entre as duas nações.',
  mobilizacao: 'Guerra declarada. Os combates só começam no fim do prazo.',
  guerra: 'As fronteiras entre as duas podem ser atacadas.',
  tregua: 'Combates suspensos até o fim do prazo.',
};
const REL_ICON: Record<string, LucideIcon> = {
  paz: Handshake,
  mobilizacao: Megaphone,
  guerra: Swords,
  tregua: Pause,
};

function Nations({ war, now, busy, order }: Ctx) {
  return (
    <>
      {NATIONS.map((nation) => {
        const own = war.provinces.filter((p) => p.owner === nation.id).length;
        const home = nation.id === HOME_NATION;
        const rel = relationOf(war, nation.id, HOME_NATION);
        const others = war.relations.filter(
          (r) => (r.a === nation.id || r.b === nation.id) && ![r.a, r.b].includes(HOME_NATION),
        );
        const st = rel?.status ?? 'paz';
        const act = st === 'paz' ? 'guerra' : st === 'tregua' ? null : 'tregua';
        const RelIcon = REL_ICON[st]!;
        return (
          <Card key={nation.id}>
            <div className="war-head">
              <span className="war-dot" style={{ background: nation.color }} />
              <div className="grow h">{nation.name}</div>
              {war.me.highCommand && !home && act ? (
                <Act
                  disabled={busy}
                  info={
                    act === 'guerra'
                      ? {
                          icon: <Swords />,
                          title: 'Declarar guerra',
                          text: `A decisão vale para toda a nação e fica na auditoria. ${nation.name} será avisada.`,
                          rows: [
                            {
                              icon: <Clock />,
                              label: 'Combates começam em',
                              value: `${war.config.rules.mobilizationHours} h`,
                            },
                          ],
                          action: {
                            label: 'Declarar guerra',
                            danger: true,
                            run: () => order({ action: act, nation: nation.id }, 'Guerra declarada'),
                          },
                        }
                      : {
                          icon: <Handshake />,
                          title: 'Assinar trégua',
                          text: `Os combates com ${nation.name} param e cada lado fica com o território que controla.`,
                          action: {
                            label: 'Assinar trégua',
                            run: () => order({ action: act, nation: nation.id }, 'Trégua assinada'),
                          },
                        }
                  }
                />
              ) : null}
            </div>
            <div className="stats" style={{ marginTop: 8 }}>
              <Stat
                icon={<MapIcon />}
                label="Províncias"
                value={own}
                text="Territórios que a nação controla."
              />
              {home ? (
                <Stat icon={<Flag />} label="Nação" value="Sua" text="A nação dos cidadãos." />
              ) : (
                <>
                  <Stat
                    icon={<RelIcon />}
                    label={`Relação com a sua nação`}
                    value={`${REL[st]!.label}${rel?.until ? `, ${left(rel.until - now)}` : ''}`}
                    text={REL_ABOUT[st]}
                    tone={st === 'guerra' ? 'danger' : st === 'paz' ? 'ok' : undefined}
                  />
                  <Stat
                    icon={<Bot />}
                    label="Perfil"
                    value={nation.profile}
                    text="Um bot comanda esta nação, com as mesmas regras dos jogadores."
                  />
                </>
              )}
              {st === 'guerra' ? (
                <Stat
                  icon={<BatteryLow />}
                  label="Exaustão"
                  value={`${Math.round(rel!.exhaustion)}%`}
                  text="Cresce a cada ciclo de guerra. Em 100%, a trégua é obrigatória."
                />
              ) : null}
              {others.map((r) => {
                const I = REL_ICON[r.status]!;
                const other = nationById(r.a === nation.id ? r.b : r.a).name;
                return (
                  <Stat
                    key={r.a + r.b}
                    icon={<I />}
                    label={`${REL[r.status]!.label} com ${other}`}
                    value={other}
                    text={REL_ABOUT[r.status]}
                    tone={r.status === 'guerra' ? 'danger' : undefined}
                  />
                );
              })}
            </div>
          </Card>
        );
      })}
    </>
  );
}

function Diary({ war }: Ctx) {
  return (
    <>
      {war.reports.length ? <div className="h">Relatórios de batalha</div> : null}
      {war.reports.map((b) => (
        <Card key={b.id + b.endedAt}>
          <div className="h">{provinceById(b.province).name}</div>
          <p className="sm">
            {nationById(b.attacker).name} contra {nationById(b.defender).name},{' '}
            {b.winner === 'ataque'
              ? 'vitória do ataque'
              : b.winner === 'defesa'
                ? 'vitória da defesa'
                : 'cessar-fogo'}
            . {when(b.endedAt)}
          </p>
          {b.rounds.length ? (
            <details>
              <summary className="sm">Ver ciclo a ciclo ({b.rounds.length})</summary>
              {b.rounds.map((r) => (
                <div key={r.n} className="war-round">
                  <span className="sm">{r.n}</span>
                  <Balance
                    ratio={r.ratio}
                    a={nationById(b.attacker).color}
                    d={nationById(b.defender).color}
                  />
                  <span className="sm num">{r.ratio}%</span>
                </div>
              ))}
            </details>
          ) : null}
        </Card>
      ))}
      <Card title="Acontecimentos">
        {war.events.length ? (
          war.events.map((e) => (
            <div key={e.id} className="war-event">
              <div>{e.text}</div>
              <div className="sm">{when(e.at)}</div>
            </div>
          ))
        ) : (
          <p className="sm">Nada aconteceu ainda. As nações estão se organizando.</p>
        )}
      </Card>
    </>
  );
}
