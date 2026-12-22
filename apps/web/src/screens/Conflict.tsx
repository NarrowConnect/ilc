import {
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
  Clock,
  Eye,
  Flag,
  Footprints,
  HeartPulse,
  Info,
  Minus,
  Newspaper,
  Plus,
  RotateCw,
  Shield,
  Sparkles,
  Swords,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import { Celebration, Evolution, NextStep, nextStep, RANKS, type Done } from '../conflict/Evolution';
import { RouteGame } from '../conflict/RouteGame';
import type { War, WarDivision } from '../conflict/types';
import { WarView } from '../conflict/war-scene';
import { when } from '../format';
import { navigate } from '../router';
import { TopBar } from '../shell';
import { refreshToday } from '../today';
import { Button, Card, Pill, ProgressBar, Spinner, Tabs, useToast } from '../ui';
import { PageShell, PopAction, Popover } from './World';
import './Conflict.css';

type HqTab = 'servicos' | 'evolucao' | 'comando' | 'nacoes' | 'diario';
type Page =
  | { type: 'hq'; tab: HqTab }
  | { type: 'province'; id: string; tab: 'info' | 'tropas' }
  | { type: 'route' }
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

/** Tempo que falta, curto: "2 h 05 min", "4 min", "agora". */
function left(ms: number) {
  if (ms <= 0) return 'agora';
  const min = Math.ceil(ms / 60_000);
  const h = Math.floor(min / 60);
  if (h >= 48) return `${Math.floor(h / 24)} dias`;
  return h ? `${h} h ${String(min % 60).padStart(2, '0')} min` : `${min} min`;
}
const relationOf = (w: War, a: string, b: string) =>
  w.relations.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a)) ?? null;

/** Conflito (Fase 7, doc 33): mapa da guerra, comando de divisões e serviços da carreira militar. */
export default function Conflict() {
  const toast = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<WarView | null>(null);
  const [war, setWar] = useState<War | null>(null);
  const [failed, setFailed] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  /** Divisão esperando o destino da marcha. */
  const [moving, setMoving] = useState<string | null>(null);
  const [page, setPage] = useState<Page>(
    location.hash === '#servicos' ? { type: 'hq', tab: 'servicos' } : null,
  );
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const beforeRoute = useRef<War | null>(null);
  const [, setFrame] = useState(0);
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
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const view = new WarView(canvas, {
      onTap: (p) => onTap.current(p),
      onFrame: () => setFrame((n) => n + 1),
    });
    viewRef.current = view;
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
    void run(
      () => api('/war/services', { body: { service } }),
      `${serviceById(service)!.name}: serviço iniciado`,
    ).then((ok) => {
      if (ok) setDone(null);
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
      else if (r.result === 'rota') toast('Caminho aberto. Falta o desafio de rota', 'info');
      else {
        const after = await load();
        if (after) setDone({ before, after, service });
      }
    }, '');
  };
  const openRoute = () => {
    beforeRoute.current = war;
    setPage({ type: 'route' });
  };
  const promote = () => {
    const before = war;
    void run(async () => {
      await api('/careers/militar/promote', { body: {} });
      const after = await load();
      if (before && after) setDone({ before, after, service: null });
    }, '');
  };
  const step = war
    ? nextStep(war, now, {
        finish,
        start,
        promote,
        route: openRoute,
        tab: (tab) => setPage({ type: 'hq', tab }),
      })
    : null;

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

  return (
    <>
      <TopBar
        className="overlay"
        title={mover ? mover.name : 'Conflito'}
        subtitle={
          mover
            ? 'Toque no destino destacado'
            : war
              ? `${war.me.rankName ?? 'Civil'} · próximo ciclo em ${left(Date.parse(war.nextCycleAt) - now)}`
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
      <div className="world">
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
              {(
                [
                  ['servicos', 'Serviços', <Footprints key="i" size={18} />],
                  ['evolucao', 'Evolução', <Sparkles key="i" size={18} />],
                  ['comando', 'Comando', <Shield key="i" size={18} />],
                  ['nacoes', 'Nações', <Flag key="i" size={18} />],
                  ['diario', 'Diário', <Newspaper key="i" size={18} />],
                ] as [HqTab, string, ReactNode][]
              ).map(([tab, label, icon]) => (
                <button key={tab} onClick={() => setPage({ type: 'hq', tab })}>
                  {icon}
                  {label}
                </button>
              ))}
            </nav>
          </div>
        )}

        {war && sel && at && province ? (
          <Popover x={at.x} y={at.y} onClose={() => setSel(null)}>
            <div className="pop-title">{provinceById(sel).name}</div>
            <div className="pop-sub">
              {TERRAIN[provinceById(sel).terrain].name} · {nationById(province.owner).name}
              {isCapital(sel) ? ' · capital' : ''}
            </div>
            {mover && target ? (
              <>
                <div className="pop-sub">
                  Chegada em{' '}
                  {left(
                    marchMs(
                      { rules: war.config.rules, specs: war.config.specs, botAggression: 0 },
                      mover,
                      sel,
                    ) *
                      (1 - war.me.marchPct / 100),
                  )}
                  {target.hostile
                    ? province.details
                      ? ` · sua força ${mover.attack}, defesa ${province.details.defense}`
                      : ' · defesa desconhecida'
                    : ''}
                </div>
                <div className="pop-actions">
                  <PopAction
                    icon={target.hostile ? <Swords size={18} /> : <Footprints size={18} />}
                    label={target.hostile ? 'Atacar' : 'Marchar'}
                    primary
                    disabled={busy}
                    onClick={() =>
                      void order(
                        { action: 'marchar', division: mover.id, to: sel },
                        'Ordem dada. A tropa está em marcha',
                      ).then((ok) => {
                        if (ok) {
                          setMoving(null);
                          setSel(null);
                        }
                      })
                    }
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
          <Tabs<HqTab>
            tabs={[
              { id: 'servicos', label: 'Serviços' },
              { id: 'evolucao', label: 'Evolução' },
              { id: 'comando', label: 'Comando' },
              { id: 'nacoes', label: 'Nações' },
              { id: 'diario', label: 'Diário' },
            ]}
            value={page.tab}
            onChange={(tab) => setPage({ type: 'hq', tab })}
          />
          {page.tab === 'servicos' ? (
            <Services {...ctx} start={start} finish={finish} onRoute={openRoute} />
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
      {page?.type === 'route' ? (
        <PageShell
          title="Desafio de rota"
          subtitle="Escolha o caminho de menor risco"
          onClose={() => setPage({ type: 'hq', tab: 'servicos' })}
        >
          <RouteGame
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
        onRepeat={start}
        onSkills={() => {
          setDone(null);
          setPage({ type: 'hq', tab: 'evolucao' });
        }}
      />
    </>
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

function ProvincePage({
  war,
  now,
  busy,
  order,
  startMove,
  id,
  tab,
  onTab,
  onClose,
}: Ctx & {
  id: string;
  tab: 'info' | 'tropas';
  onTab: (t: 'info' | 'tropas') => void;
  onClose: () => void;
}) {
  const def = provinceById(id);
  const p = war.provinces.find((x) => x.id === id)!;
  const battle = war.battles.find((b) => b.province === id);
  const troops = war.divisions.filter(
    (d) => (d.at === id || d.battle === battle?.id) && (d.at === id || !!battle),
  );
  const { rules } = war.config;
  const hidden = (
    <Card>
      <div className="war-line">
        <Eye size={18} color="var(--muted)" />
        <p className="sm">
          Fora do alcance da sua patente. Ao subir na carreira militar, você enxerga mais longe.
        </p>
      </div>
    </Card>
  );
  return (
    <PageShell
      title={def.name}
      subtitle={`${TERRAIN[def.terrain].name} · ${nationById(p.owner).name}`}
      onClose={onClose}
    >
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
          <Card title="Terreno e produção">
            <Row k="Efeito na defesa" v={`×${TERRAIN[def.terrain].defense.toLocaleString('pt-BR')}`} />
            <Row k="Velocidade de marcha" v={`×${TERRAIN[def.terrain].speed.toLocaleString('pt-BR')}`} />
            <Row k="Indústria" v={`${def.industry * rules.materialPerIndustry} de material por ciclo`} />
            <Row k="Suprimento" v={p.supplied ? 'Ligada à capital' : 'Cortado'} />
            <Row
              k="Fronteiras"
              v={neighborsOf(id)
                .map((n) => provinceById(n).name)
                .join(', ')}
            />
          </Card>
          {p.details ? (
            <Card title="Defesa">
              <Row k="Força estimada" v={p.details.defense} />
              <Row k="Guarnição local" v={`${p.details.garrison}%`} />
              <Row
                k="Fortificação"
                v={`Nível ${p.details.fort} de ${rules.fortMax}${p.details.fortReadyAt ? ` · obra pronta em ${left(p.details.fortReadyAt - now)}` : ''}`}
              />
              {p.owner === HOME_NATION &&
              war.me.canStaff &&
              !p.details.fortReadyAt &&
              p.details.fort < rules.fortMax ? (
                <Button
                  block
                  style={{ marginTop: 10 }}
                  disabled={busy || war.home.material < rules.fortCost}
                  onClick={() =>
                    void order({ action: 'fortificar', province: id }, 'Obra de fortificação iniciada')
                  }
                >
                  Fortificar · {rules.fortCost} de material · {rules.fortHours} h
                </Button>
              ) : null}
            </Card>
          ) : (
            hidden
          )}
        </>
      ) : p.details ? (
        troops.length ? (
          troops.map((d) => <DivisionCard key={d.id} d={d} {...{ war, now, busy, order, startMove }} />)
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

const Row = ({ k, v }: { k: string; v: ReactNode }) => (
  <div className="war-row">
    <span>{k}</span>
    <b>{v}</b>
  </div>
);

function BattleCard({ war, b, now }: { war: War; b: War['battles'][number]; now: number }) {
  const last = b.rounds.at(-1);
  return (
    <Card title="Batalha em curso">
      <p className="sm">
        {nationById(b.attacker).name} ataca {nationById(b.defender).name}. Próximo ciclo em{' '}
        {left(Date.parse(war.nextCycleAt) - now)}.
      </p>
      {last ? (
        <>
          <Balance ratio={last.ratio} a={nationById(b.attacker).color} d={nationById(b.defender).color} />
          <Row k="Ataque" v={`${last.attack.divisions} divisão(ões) · organização ${last.attack.org}%`} />
          <Row
            k="Defesa"
            v={`${last.defense.divisions} divisão(ões) · guarnição ${last.defense.garrison}%`}
          />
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
  return (
    <Card>
      <div className="war-head">
        <span className="war-dot" style={{ background: nationById(d.nation).color }} />
        <div className="grow">
          <div className="h" style={{ fontSize: 15 }}>
            {d.name}
          </div>
          <div className="sm">
            {provinceById(d.at).name} · {VETERANCY[veterancy(d.xp)]}
            {d.supports.length ? ` · ${d.supports.map((s) => SUPPORTS[s].name).join(', ')}` : ''}
          </div>
        </div>
        {d.mine ? <Pill>Sua</Pill> : null}
      </div>
      <p className="sm" style={{ margin: '6px 0' }}>
        {STATUS[d.status]}
        {d.status === 'marchando'
          ? ` para ${provinceById(d.to!).name} · chega em ${left(d.arriveAt! - now)}`
          : ''}
        {d.status === 'treinando' ? ` · pronta em ${left(d.readyAt! - now)}` : ''}
      </p>
      <ProgressBar value={d.integrity} label="Integridade" right={`${Math.round(d.integrity)}%`} />
      <ProgressBar value={d.org} label="Organização" right={`${Math.round(d.org)}%`} />
      {d.mine ? (
        <div className="grid2" style={{ marginTop: 10 }}>
          {d.status === 'pronta' ? (
            <Button disabled={busy || besieged} onClick={() => startMove(d)}>
              <Footprints size={16} /> Marchar
            </Button>
          ) : (
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => void order({ action: 'recuar', division: d.id }, 'A divisão recuou')}
            >
              <Undo2 size={16} /> Recuar
            </Button>
          )}
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              void order({ action: 'liberar', division: d.id }, 'Comando devolvido ao Estado-Maior')
            }
          >
            Entregar
          </Button>
        </div>
      ) : own && !d.commanded && d.status !== 'treinando' && war.me.commanding < war.me.commandSlots ? (
        <Button
          block
          style={{ marginTop: 10 }}
          disabled={busy}
          onClick={() => void order({ action: 'assumir', division: d.id }, `Você comanda a ${d.name}`)}
        >
          Assumir comando
        </Button>
      ) : own ? (
        <p className="sm" style={{ marginTop: 6 }}>
          {d.commanded ? 'No comando de outro militar.' : 'Com o Estado-Maior, que só defende.'}
        </p>
      ) : null}
    </Card>
  );
}

// ───────────── Serviços ─────────────

function Services({
  war,
  now,
  busy,
  start,
  finish,
  onRoute,
}: Ctx & { start: (service: string) => void; finish: () => void; onRoute: () => void }) {
  const { items, current, hospitalUntil } = war.services;
  if (!war.me.soldier)
    return (
      <>
        <Card title="Carreira militar">
          <p className="sm">
            Aliste-se para prestar serviços, ganhar XP e subir de patente. Quem não é militar acompanha o mapa
            daqui.
          </p>
          <Button block style={{ marginTop: 10 }} onClick={() => navigate('/carreiras')}>
            Ver a prova de admissão
          </Button>
        </Card>
      </>
    );
  const wait = current ? Date.parse(current.endsAt) - now : 0;
  return (
    <>
      {hospitalUntil ? (
        <Card>
          <div className="war-line">
            <HeartPulse size={22} color="var(--danger)" />
            <p className="sm">
              Você está no hospital. Alta em <b>{left(Date.parse(hospitalUntil) - now)}</b>. Seu XP e seus Đ
              não mudam.
            </p>
          </div>
        </Card>
      ) : null}
      {current ? (
        <Card title={serviceById(current.service)!.name}>
          {current.status === 'rota' ? (
            <>
              <p className="sm">
                {current.routeStarted
                  ? 'Desafio de rota em andamento. Se foi interrompido, ele conta como falha quando o tempo acabar.'
                  : 'Você passou pelo trecho perigoso. Agora escolha as rotas certas: 3 acertos em 5. É uma chance só, e sair no meio conta como falha.'}
              </p>
              {!current.routeStarted ? (
                <Button block style={{ marginTop: 10 }} onClick={onRoute}>
                  Começar o desafio
                </Button>
              ) : null}
            </>
          ) : (
            <>
              <p className="sm">
                <Clock size={14} style={{ verticalAlign: '-2px' }} />{' '}
                {wait > 0 ? `Termina em ${left(wait)}. Pode fechar o app.` : 'O tempo terminou.'}
              </p>
              <Button block style={{ marginTop: 10 }} disabled={busy || wait > 0} onClick={finish}>
                Concluir serviço
              </Button>
            </>
          )}
        </Card>
      ) : null}
      {items.map((s) => (
        <Card key={s.id}>
          <div className="war-head">
            <div className="grow">
              <div className="h" style={{ fontSize: 15 }}>
                {s.name}
              </div>
              <div className="sm">{s.description}</div>
            </div>
            <Pill tone={s.risk ? 'danger' : 'ok'}>{s.risk ? 'De risco' : 'Suave'}</Pill>
          </div>
          <p className="sm" style={{ margin: '6px 0 10px' }}>
            {left(s.minutes * 60_000)} · {s.xp} XP · {s.material.toLocaleString('pt-BR')} de material para a
            nação
            {s.risk
              ? ` · ${s.chancePct}% de passar no sorteio · ${s.hospitalHours} h de hospital se falhar`
              : ''}
          </p>
          <Button
            block
            variant="ghost"
            disabled={busy || s.locked || !!current || !!hospitalUntil}
            onClick={() => start(s.id)}
          >
            {s.locked ? `A partir de ${rankName(s.minRank)}` : 'Começar'}
          </Button>
        </Card>
      ))}
    </>
  );
}

const rankName = (i: number) => RANKS[i]!;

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
  return (
    <>
      <Card title="Forças da Democracia Gerenciada">
        <Row k="Material bélico" v={Math.round(war.home.material).toLocaleString('pt-BR')} />
        <Row
          k="Produção e manutenção"
          v={`+${war.home.income.toLocaleString('pt-BR')} / −${war.home.upkeep.toLocaleString('pt-BR')} por ciclo`}
        />
        <Row k="Efetivo na reserva" v={Math.round(war.home.reserve)} />
        <Row k="Centros de treinamento" v={`${training.length} de ${rules.trainingSlots} em uso`} />
        <Row k="Você comanda" v={`${war.me.commanding} de ${war.me.commandSlots}`} />
      </Card>
      {mine.map((d) => (
        <DivisionCard key={d.id} {...ctx} d={d} />
      ))}
      {!war.me.commandSlots ? (
        <Card>
          <p className="sm">O comando de divisões começa na patente Sargento.</p>
        </Card>
      ) : null}
      {war.me.canStaff ? (
        <Card title="Formar divisão">
          <div className="world-cats" style={{ margin: 0, padding: 0 }}>
            {DIVISION_KINDS.map((k) => (
              <button key={k} aria-selected={k === kind} role="tab" onClick={() => setKind(k)}>
                {DIVISION_NAME[k]}
              </button>
            ))}
          </div>
          <Row k="Ataque / defesa" v={`${s.attack} / ${s.defense}`} />
          <Row k="Mobilidade" v={`×${s.mobility.toLocaleString('pt-BR')}`} />
          <Row k="Manutenção" v={`${s.upkeep.toLocaleString('pt-BR')} por ciclo`} />
          <Row k="Efetivo" v={s.manpower} />
          <div className="lbl" style={{ marginTop: 8 }}>
            Apoios (até 2, +{rules.supportCostPct}% cada)
          </div>
          <div className="war-supports">
            {SUPPORT_IDS.map((id) => (
              <button
                key={id}
                aria-pressed={supports.includes(id)}
                disabled={!supports.includes(id) && supports.length >= 2}
                onClick={() => setSupports((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))}
              >
                {SUPPORTS[id].name}
                <small>{SUPPORTS[id].effect}</small>
              </button>
            ))}
          </div>
          <Button
            block
            style={{ marginTop: 10 }}
            disabled={busy || war.home.material < cost || training.length >= rules.trainingSlots}
            onClick={() =>
              void order({ action: 'formar', kind, supports }, 'Divisão em treinamento na capital')
            }
          >
            Formar · {cost} de material · {s.trainHours} h
          </Button>
        </Card>
      ) : null}
      {training.map((d) => (
        <DivisionCard key={d.id} {...ctx} d={d} />
      ))}
      {free.length ? <div className="lbl">Com o Estado-Maior</div> : null}
      {free.map((d) => (
        <DivisionCard key={d.id} {...ctx} d={d} />
      ))}
    </>
  );
}

// ───────────── Nações e diário ─────────────

function Nations({ war, now, busy, order }: Ctx) {
  const [confirm, setConfirm] = useState<string | null>(null);
  return (
    <>
      <Card>
        <p className="sm">
          As outras nações são comandadas por bots, com as mesmas regras de vocês. Guerra e trégua são
          decisões do Alto Comando.
        </p>
      </Card>
      {NATIONS.map((n) => {
        const own = war.provinces.filter((p) => p.owner === n.id).length;
        const rel = relationOf(war, n.id, HOME_NATION);
        const others = war.relations.filter(
          (r) => (r.a === n.id || r.b === n.id) && ![r.a, r.b].includes(HOME_NATION),
        );
        const st = rel?.status ?? 'paz';
        const act = st === 'paz' ? 'guerra' : st === 'tregua' ? null : 'tregua';
        return (
          <Card key={n.id}>
            <div className="war-head">
              <span className="war-dot" style={{ background: n.color }} />
              <div className="grow">
                <div className="h" style={{ fontSize: 15 }}>
                  {n.name}
                </div>
                <div className="sm">
                  {own} província{own === 1 ? '' : 's'} · nação {n.profile}
                </div>
              </div>
              {n.id === HOME_NATION ? (
                <Pill>Sua nação</Pill>
              ) : (
                <Pill tone={REL[st]!.tone}>{REL[st]!.label}</Pill>
              )}
            </div>
            {rel?.until ? (
              <p className="sm">
                {st === 'mobilizacao' ? 'Os combates começam em' : 'Termina em'} {left(rel.until - now)}
              </p>
            ) : null}
            {st === 'guerra' ? (
              <ProgressBar
                value={rel!.exhaustion}
                label="Exaustão (em 100%, trégua)"
                right={`${Math.round(rel!.exhaustion)}%`}
              />
            ) : null}
            {others.map((r) => (
              <p key={r.a + r.b} className="sm">
                {REL[r.status]!.label} com {nationById(r.a === n.id ? r.b : r.a).name}
              </p>
            ))}
            {war.me.highCommand && n.id !== HOME_NATION && act ? (
              <Button
                block
                variant={act === 'guerra' ? 'danger' : 'ghost'}
                style={{ marginTop: 10 }}
                disabled={busy}
                onClick={() => {
                  if (confirm !== n.id) return setConfirm(n.id);
                  setConfirm(null);
                  void order(
                    { action: act, nation: n.id },
                    act === 'guerra' ? 'Guerra declarada' : 'Trégua assinada',
                  );
                }}
              >
                {confirm === n.id
                  ? 'Toque de novo para confirmar'
                  : act === 'guerra'
                    ? `Declarar guerra (combates em ${war.config.rules.mobilizationHours} h)`
                    : 'Assinar trégua'}
              </Button>
            ) : null}
          </Card>
        );
      })}
    </>
  );
}

function Diary({ war }: Ctx) {
  return (
    <>
      {war.reports.length ? <div className="lbl">Relatórios de batalha</div> : null}
      {war.reports.map((b) => (
        <Card key={b.id + b.endedAt}>
          <div className="h" style={{ fontSize: 15 }}>
            {provinceById(b.province).name}
          </div>
          <p className="sm">
            {nationById(b.attacker).name} contra {nationById(b.defender).name} ·{' '}
            {b.winner === 'ataque'
              ? 'vitória do ataque'
              : b.winner === 'defesa'
                ? 'vitória da defesa'
                : 'cessar-fogo'}{' '}
            · {when(b.endedAt)}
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
