import {
  arcade,
  baseKind,
  footprint,
  PLACEMENT_MESSAGES,
  placementProblem,
  techProp,
  techSpots,
  effectText,
  townWork,
  WORLD_CATEGORIES,
  WORLD_KINDS,
  worldKind,
  MINIGAMES,
  CALL_SERVICE_IDS,
  type CallService,
  type MinigameId,
  type WorldCategory,
  type WorldPlacement,
} from '@nd/shared';
import {
  Armchair,
  Award,
  ChevronLeft,
  Check,
  Clock,
  Factory,
  FlaskConical,
  Gamepad2,
  Hammer,
  Home as HomeIcon,
  Info,
  Map as MapIcon,
  MapPin,
  Minus,
  Move,
  Pencil,
  Plus,
  RotateCw,
  Plane,
  Shield,
  Ship,
  Siren,
  TrainFront,
  Sparkles,
  Store,
  Trash2,
  Truck,
  X,
  ShoppingBasket,
} from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import { useSession } from '../session';
import { whenAhead } from '../format';
import { localHour } from '../world/fx';
import { useBack } from '../router';
import { navigate } from '../router';
import { TopBar } from '../shell';
import { Button, Card, Field, LoadFail, Sheet, Spinner, Tabs, useToast } from '../ui';
import { Act, ConfirmButton, useExplain, useHold, type HintInfo } from '../ui/Hint';
import { VoteChip, voteOf } from '../ui/VoteCall';
import { CityMenu, CityMenuButton, useCityMenu } from './CityMenu';
import { useToday } from '../today';
import { firmKind } from '../world/models';
import { kindThumbs } from '../world/thumbs';
import { WorldView, type Cell, type LotMark, type WorldObj } from '../world/scene';
import { CompanyPanel, OpenCompany, RenameSheet, type CompanyTab, type MapCompany } from './Company';
import { Prize, worthToday } from './Games';
import { MinigamePage, rewardSummary, type AnyGame, type MinigameInfo } from './Minigame';
import { Art, GameThumb, Thumb, type ArtId } from '../ui/Art';
import { BuildingBonus, buildingText, CityPanel, type City, type Gives } from './city-parts';
import { PlotBuild } from './PlotBuild';
import { MapTags, type MapTag } from '../world/MapTags';
import { readTarget } from '../world/target';
import type { MapPort } from '../world/harbor';
import type { PlaneMessage } from '../world/plane';
import { cityScene, play as playSound, softly, useAmbient } from '../sound';
import { ServiceIcon } from './service-icon';
import './World.css';

/** Terreno (CNP) visto no mapa; o nome do dono só vem com a permissão dele. */
interface MapPlot {
  objectId: string;
  cnp: string;
  status: string;
  mine: boolean;
  ownerName: string | null;
  level: number;
  building: boolean;
}
interface MyPlot {
  cnp: string;
  status: string;
  objectId: string | null;
  x: number | null;
  y: number | null;
  freeMoves: number;
  /** A troca do mapa levou este terreno para a Recepção. */
  relocatedAt: string | null;
}
interface TownMap {
  open: boolean;
  voting: boolean;
  sewer: boolean;
  /** Índices da cidade para o painel do mapa; nulo com o bairro fechado. */
  city: City | null;
  works: { objectId: string; id: string; done: boolean; stage: number; gives: Gives | null }[];
  /** Prédio pronto que os cidadãos estão levando ao próximo nível. */
  upgrading: { objectId: string; id: string }[];
  /** Serviços da cidade: equipes na rua e chamados abertos. */
  incidents: { teams: Record<CallService, boolean>; calls: MapCall[] };
}
interface MapCall {
  id: string;
  kind: string;
  service: CallService;
  title: string;
  about: string;
  x: number;
  y: number;
  place: string;
  endsAt: string;
}
interface WorldData {
  objects: WorldObj[];
  plots: MapPlot[];
  companies: MapCompany[];
  myPlots: MyPlot[];
  freeLots: number;
  waitingPlots: number | null;
  /** Bairro vivo (doc 53): obras no mapa, votação aberta e tampas da rede de esgoto. */
  town: TownMap;
  /** Peças das pesquisas e faixas dos aviões (doc 53, etapa 4). */
  techs: MapTech[];
  planes: { minutes: number; messages: PlaneMessage[] };
  /** Porto, trem e enfeites de fora (doc 53, etapa 6). */
  port: MapPort;
  /** Quando o mapa cresceu; `canGrow`: a troca espera pela administração. */
  grownAt: string | null;
  canGrow: boolean;
}

/** Pesquisa com peça no bairro: pronta, ou ainda em andamento. */
interface MapTech {
  id: string;
  name: string;
  area: string;
  done: boolean;
  effects: Parameters<typeof effectText>[0];
}

/** Prédios de onde saem os serviços da cidade. */
const NO_TEAMS = Object.fromEntries(CALL_SERVICE_IDS.map((id) => [id, false])) as Record<
  CallService,
  boolean
>;
const TEAM_KINDS = [
  'posto_xerife',
  'delegacia',
  'bombeiros',
  'central_reciclagem',
  'pronto_socorro',
  'hospital',
  'posto_saude',
  'terminal_onibus',
  'ponto_taxi',
];

/** Ferramenta ativa: colocar um elemento novo ou mover um existente. */
type Tool =
  { mode: 'place'; kind: string; rot: number } | { mode: 'move'; obj: WorldObj; rot: number } | null;

/** Popup de ações básicas, ancorado no ponto do mapa. */
type Pop =
  | { type: 'object'; obj: WorldObj }
  | { type: 'empty'; cell: Cell }
  | { type: 'confirm'; cell: Cell }
  | { type: 'tech'; id: string }
  | null;

/** Tela completa (abre a partir do popup). */
type Page =
  | { type: 'detail'; id: string; tab: 'info' | 'edit' }
  | { type: 'build'; cell: Cell | null }
  | { type: 'game'; id: AnyGame }
  | { type: 'company'; objectId: string; tab?: CompanyTab }
  | { type: 'open-company'; objectId: string }
  | { type: 'growth' }
  | null;

/** Por que o jogo do prédio não abre agora; null = abre. */
const shut = (g: MinigameInfo | undefined) =>
  !g
    ? 'Este jogo está desligado no momento.'
    : g.locked
      ? `Este jogo é de quem está na carreira ${g.career!.name}. Entre nela em Cidadão, Carreiras.`
      : null;
const gameTitle = (id: string) => MINIGAMES[id as MinigameId]?.title ?? arcade.arcadeGame(id)?.title ?? id;

const isSingle = (kind: string) => {
  const k = worldKind(kind);
  return !!k && k.w === 1 && k.h === 1;
};

const PAGE_ICON: Record<string, ReactNode> = {
  estacao: <TrainFront size={18} />,
  aeroporto: <Plane size={18} />,
  quartel: <Shield size={18} />,
};

export default function World() {
  const { me } = useSession();
  const isAdmin = me?.user.roles.includes('admin') ?? false;
  const today = useToday('/mundo');
  const vote = voteOf(today);
  const menu = useCityMenu(today);
  const toast = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<WorldView | null>(null);
  const [objects, setObjects] = useState<WorldObj[] | null>(null);
  const [pop, setPop] = useState<Pop>(null);
  const [page, setPage] = useState<Page>(null);
  const [renaming, setRenaming] = useState(false);
  const [tool, setTool] = useState<Tool>(null);
  const [cursor, setCursor] = useState<Cell | null>(null);
  const [busy, setBusy] = useState(false);
  const [land, setLand] = useState<Omit<WorldData, 'objects'>>({
    plots: [],
    companies: [],
    myPlots: [],
    freeLots: 0,
    waitingPlots: null,
    town: {
      open: false,
      voting: false,
      sewer: false,
      city: null,
      works: [],
      upgrading: [],
      incidents: { teams: NO_TEAMS, calls: [] },
    },
    techs: [],
    planes: { minutes: 0, messages: [] },
    port: { open: false, level: 0, airLevel: 0, train: false, ships: [], flights: [], ornaments: [] },
    grownAt: null,
    canGrow: false,
  });
  /** Escolhendo o lote do terreno: os lotes livres ficam verdes. */
  const [choosing, setChoosing] = useState(false);
  /** Mudando de lugar um terreno ou empresa que já está no mapa. */
  const [moving, setMoving] = useState<{ cnp: string; name: string } | null>(null);
  const [news, setNews] = useState(false);
  /** Mini jogos dos prédios (Escola, Ministério, Museu), como o servidor descreve. */
  const [games, setGames] = useState<Partial<Record<AnyGame, MinigameInfo>>>({});
  const [, setFrame] = useState(0);
  /** Lista de lugares do bairro. */
  const [places, setPlaces] = useState(false);
  const tagsFrame = useRef<(() => void) | null>(null);
  // Voltar sai do modo de colocar, mover ou escolher lote antes de sair do mapa.
  useBack(!!tool, () => endTool());
  useBack(choosing, () => stopChoosing());
  const objectsRef = useRef<WorldObj[]>([]);
  objectsRef.current = objects ?? [];

  const fail = useCallback(
    (e: unknown) => toast(e instanceof ApiError ? e.message : 'Não foi possível salvar', 'danger'),
    [toast],
  );

  const upsert = (o: WorldObj) =>
    setObjects((cur) => {
      const list = cur ?? [];
      return list.some((x) => x.id === o.id) ? list.map((x) => (x.id === o.id ? o : x)) : [...list, o];
    });

  // A cidade tem som de dia e de noite; muda sozinha com a hora.
  const [hour, setHour] = useState(localHour);
  useEffect(() => {
    const t = setInterval(() => setHour(localHour()), 60_000);
    return () => clearInterval(t);
  }, []);
  useAmbient(cityScene(hour));

  // Toque no mapa: com ferramenta ativa posiciona; sem ferramenta abre o popup da parte tocada.
  const onTapRef = useRef<(c: Cell | null) => void>(() => {});
  onTapRef.current = (cell) => {
    if (!cell) {
      setPop(null);
      return;
    }
    if (tool) {
      if (tool.mode === 'place' && isSingle(tool.kind)) void place(tool.kind, cell, tool.rot);
      else {
        setCursor(cell);
        setPop({ type: 'confirm', cell });
      }
      return;
    }
    const tech = viewRef.current?.techAt(cell);
    if (tech) {
      softly('aba');
      setPop({ type: 'tech', id: tech });
      return;
    }
    const obj = viewRef.current?.objectAt(cell) ?? null;
    if (obj) softly('aba');
    if (obj) setPop({ type: 'object', obj });
    else if (isAdmin) setPop({ type: 'empty', cell });
    else setPop(null);
  };

  const onPlaneRef = useRef<(m: PlaneMessage) => void>(() => {});
  onPlaneRef.current = (m) => {
    softly('aba');
    const t = m.route?.startsWith('/mundo#') ? readTarget(m.route.slice(6)) : null;
    if (t?.tech) visitTech(t.tech);
    else if (m.route) navigate(m.route);
    else toast(m.text);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const view = new WorldView(canvas, {
      onTap: (c) => onTapRef.current(c),
      onPlane: (m) => onPlaneRef.current(m),
      // Cada quadro desenhado reposiciona o popup (acompanha arraste, zoom e giro).
      onFrame: () => {
        tagsFrame.current?.();
        setFrame((n) => n + 1);
      },
    });
    viewRef.current = view;
    // Só no desenvolvimento, para as conferências de tela.
    if (import.meta.env.DEV) (window as unknown as { __world: WorldView }).__world = view;
    const ro = new ResizeObserver(() => view.resize());
    ro.observe(canvas);
    void reload().catch(() => setObjects([]));
    void api<{ items: MinigameInfo[] }>('/minigames')
      .then((r) => setGames(Object.fromEntries(r.items.map((g) => [g.id, g]))))
      .catch(() => setGames({}));
    return () => {
      ro.disconnect();
      view.dispose();
      viewRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (objects) viewRef.current?.setObjects(objects);
  }, [objects]);
  useEffect(() => {
    if (!objects) return;
    const sites = land.town.works.filter((w) => !w.done);
    viewRef.current?.setTown(
      sites,
      land.town.sewer,
      land.town.upgrading.map((u) => u.objectId),
    );
    viewRef.current?.setCalls(land.town.incidents.teams, land.town.incidents.calls);
  }, [objects, land.town]);

  // Peças das pesquisas: o lugar sai da mesma conta em todos os aparelhos.
  const techs = useMemo(() => {
    const spots = new Map(techSpots(objects ?? []).map((s) => [s.id, s]));
    return land.techs.flatMap((t) => {
      const spot = spots.get(t.id);
      return spot ? [{ ...t, ...spot }] : [];
    });
  }, [objects, land.techs]);
  useEffect(() => {
    if (objects)
      viewRef.current?.setTechs(techs.map(({ id, x, y, w, h, done }) => ({ id, x, y, w, h, done })));
  }, [objects, techs]);
  useEffect(() => {
    if (objects) viewRef.current?.setPort(land.port);
  }, [objects, land.port, techs]);
  useEffect(() => {
    viewRef.current?.setPlanes(land.planes.minutes, land.planes.messages);
  }, [land.planes]);

  async function reload() {
    const { objects: list, ...rest } = await api<WorldData>('/world');
    setObjects(list);
    setLand(rest);
    return rest;
  }

  const plotByObject = useMemo(() => new Map(land.plots.map((p) => [p.objectId, p])), [land.plots]);
  const companyByObject = useMemo(
    () => new Map((land.companies ?? []).map((c) => [c.objectId, c])),
    [land.companies],
  );
  const workByObject = useMemo(() => new Map(land.town.works.map((w) => [w.objectId, w])), [land.town]);
  /** Chamado aberto em cada elemento do mapa. */
  const callByObject = useMemo(() => {
    const out = new Map<string, MapCall>();
    for (const c of land.town.incidents.calls) {
      const o = (objects ?? []).find((q) => {
        const { w, h } = worldKind(q.kind) ? footprint(q) : { w: 1, h: 1 };
        return c.x >= q.x && c.x < q.x + w && c.y >= q.y && c.y < q.y + h;
      });
      if (o && !out.has(o.id)) out.set(o.id, c);
    }
    return out;
  }, [objects, land.town]);
  const pending = land.myPlots.find((p) => !p.objectId) ?? null;

  // Marcas no mapa: meu terreno (pino), terrenos de outros (bandeira) e, ao escolher, lotes livres.
  useEffect(() => {
    const marks: LotMark[] = [];
    const ornaments = new Map(land.port.ornaments.map((o) => [o.objectId, o.item]));
    for (const o of objects ?? []) {
      if (o.kind !== 'lote') continue;
      const plot = plotByObject.get(o.id);
      const company = companyByObject.get(o.id);
      if (company)
        marks.push({
          x: o.x,
          y: o.y,
          tone: company.mine ? 'mine' : 'owned',
          company: firmKind(company.stages),
          building: !!company.building,
          producing: company.producing,
          ornament: ornaments.get(o.id),
        });
      else if (plot)
        marks.push({
          x: o.x,
          y: o.y,
          tone: plot.mine ? 'mine' : 'owned',
          level: plot.level,
          building: plot.building,
          ornament: ornaments.get(o.id),
        });
      else if (choosing) marks.push({ x: o.x, y: o.y, tone: 'free' });
    }
    viewRef.current?.setMarks(marks);
  }, [objects, plotByObject, companyByObject, choosing, land.port.ornaments]);

  // Obra minha que terminou desde a última visita: a câmera vai até ela e cai papel picado, uma vez só.
  useEffect(() => {
    if (!objects) return;
    for (const p of land.plots.filter((x) => x.mine)) {
      const key = `nd_obra:${p.cnp}`;
      let seen: string | null = null;
      try {
        seen = localStorage.getItem(key);
        localStorage.setItem(key, String(p.level));
      } catch {
        // Sem armazenamento, não há como saber o que já foi visto: não comemora.
      }
      const o = objects.find((x) => x.id === p.objectId);
      if (seen === null || p.level <= Number(seen) || !o) continue;
      viewRef.current?.focus(o, 1.8);
      viewRef.current?.celebrate(o, 0.9);
      playSound('obra');
      toast(`Obra concluída! Seu terreno chegou ao nível ${p.level}`, 'ok');
    }
  }, [land.plots, objects, toast]);

  // Com obra minha andando, o mapa se atualiza sozinho para mostrar a casa pronta.
  const building = land.plots.some((p) => p.mine && p.building);
  useEffect(() => {
    if (!building) return;
    const t = setInterval(() => !document.hidden && void reload().catch(() => {}), 60_000);
    return () => clearInterval(t);
  }, [building]);

  const explain = useExplain();
  async function claim(objectId: string | null) {
    setBusy(true);
    try {
      const r = await api<MyPlot>('/world/plots/claim', { body: { objectId } });
      await reload();
      stopChoosing();
      setPop(null);
      // A câmera vai até ele e o popup já oferece a primeira obra.
      const lot = objectsRef.current.find((o) => o.id === r.objectId);
      if (lot) {
        visit(lot);
        viewRef.current?.celebrate(lot, 0.9);
      }
      playSound('certo');
    } catch (e) {
      fail(e);
      if (e instanceof ApiError && (e.code === 'LOT_TAKEN' || e.code === 'NO_FREE_LOTS')) void reload();
    } finally {
      setBusy(false);
    }
  }

  function stopChoosing() {
    setChoosing(false);
    setMoving(null);
  }

  /** Muda o terreno ou a empresa para o lote tocado. */
  async function relocate(objectId: string) {
    if (!moving) return;
    setBusy(true);
    try {
      await api('/world/plots/move', { body: { cnp: moving.cnp, objectId } });
      await reload();
      stopChoosing();
      setPop(null);
      const lot = objectsRef.current.find((o) => o.id === objectId);
      if (lot) {
        viewRef.current?.focus(lot, 1.6);
        viewRef.current?.celebrate(lot, 0.9);
      }
      playSound('certo');
      toast('Mudança feita. Tudo veio junto.', 'ok');
    } catch (e) {
      fail(e);
      if (e instanceof ApiError && e.code === 'LOT_TAKEN') void reload();
    } finally {
      setBusy(false);
    }
  }

  function startMoving(objectId: string, name: string) {
    const mine = land.myPlots.find((p) => p.objectId === objectId);
    if (!mine) return;
    setPage(null);
    setPop(null);
    setMoving({ cnp: mine.cnp, name });
    startChoosing();
  }

  /** Por que não dá para mudar de lugar agora; nulo = dá. */
  function moveBlock(objectId: string) {
    const mine = land.myPlots.find((p) => p.objectId === objectId);
    if (!mine?.freeMoves) return 'A mudança grátis deste lugar já foi usada.';
    return land.freeLots ? null : 'Não há lotes livres no mapa agora.';
  }

  /** Modo de escolha: afasta a câmera e centraliza nos lotes livres. */
  function startChoosing() {
    setChoosing(true);
    const free = (objects ?? []).filter(
      (o) => o.kind === 'lote' && !plotByObject.has(o.id) && !companyByObject.has(o.id),
    );
    if (!free.length) return;
    const cx = free.reduce((a, o) => a + o.x, 0) / free.length;
    const cy = free.reduce((a, o) => a + o.y, 0) / free.length;
    viewRef.current?.focus({ x: Math.round(cx), y: Math.round(cy) }, 0.6);
  }

  /** Leva a câmera ao lugar e abre as ações dele. */
  function visit(o: WorldObj) {
    setPlaces(false);
    // Uma tela completa aberta por endereço direto mostraria outro lugar.
    setPage(null);
    viewRef.current?.focus(o, 1.6);
    setPop({ type: 'object', obj: o });
  }

  /** Leva a câmera à peça de uma pesquisa e abre a explicação. */
  function visitTech(id: string) {
    const t = techs.find((x) => x.id === id);
    if (!t) return;
    setPlaces(false);
    viewRef.current?.focus({ x: t.x + (t.w - 1) / 2, y: t.y + (t.h - 1) / 2 }, 1.9);
    setPop({ type: 'tech', id });
  }

  const myLot = useMemo(
    () => (objects ?? []).find((o) => plotByObject.get(o.id)?.mine) ?? null,
    [objects, plotByObject],
  );
  const myFirms = useMemo(() => (land.companies ?? []).filter((c) => c.mine), [land.companies]);

  // O mapa cresceu desde a última visita: conta uma vez o que aconteceu com o lugar de cada um.
  useEffect(() => {
    if (!land.grownAt || !land.myPlots.some((p) => p.objectId)) return;
    try {
      if (localStorage.getItem('nd_bairro') === land.grownAt) return;
      localStorage.setItem('nd_bairro', land.grownAt);
    } catch {
      // Sem armazenamento, não há como saber se já foi visto: não insiste.
      return;
    }
    setNews(true);
  }, [land.grownAt, land.myPlots]);
  const relocated = land.myPlots.some((p) => p.objectId && p.relocatedAt);

  // Endereço direto (doc 50): /mundo#terreno, #empresa/<id>/<aba> e #produzir abrem o lugar certo.
  const openTarget = useRef<() => void>(() => {});
  openTarget.current = () => {
    const t = readTarget(location.hash);
    if (!t || !objects) return;
    // Lido uma vez: voltar ou atualizar não abre de novo.
    history.replaceState(history.state, '', location.pathname);
    if (t.to === 'pesquisa') {
      if (t.tech) visitTech(t.tech);
      return;
    }
    if (t.to === 'obra') {
      // O prédio pode ter subido de nível ou dado lugar a outro desde a publicação: aí vale o lugar.
      const def = townWork(t.work ?? '');
      const spot = land.town.works.find((w) => w.id === (def?.upgrades ?? def?.id))?.objectId;
      const built =
        objects.find((o) => o.id === spot) ?? objects.find((o) => o.x === def?.site.x && o.y === def.site.y);
      if (built) visit(built);
      return;
    }
    const firm =
      t.to === 'terreno' ? undefined : (myFirms.find((c) => c.companyId === t.companyId) ?? myFirms[0]);
    const at = objects.find((o) => o.id === firm?.objectId) ?? (t.to === 'empresa' ? null : myLot);
    if (at) viewRef.current?.focus(at, 1.6);
    // O popup aberto mandaria na seleção da tela completa.
    setPop(null);
    if (firm) setPage({ type: 'company', objectId: firm.objectId, tab: t.tab });
    else if (t.to === 'empresa') setPlaces(true);
    else if (myLot) setPage({ type: 'detail', id: myLot.id, tab: 'info' });
  };
  useEffect(() => openTarget.current(), [objects === null]);
  useEffect(() => {
    const on = () => openTarget.current();
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);

  /** Prédios em que há o que fazer, na ordem do que ainda paga hoje. */
  const spots = useMemo(() => {
    const seen = new Set<string>();
    return (objects ?? [])
      .flatMap((obj) => {
        const k = worldKind(obj.kind);
        if (!k || (!k.minigames && !k.opens) || seen.has(obj.kind)) return [];
        const open = (k.minigames ?? [])
          .map((id) => games[id as AnyGame])
          .filter((g): g is MinigameInfo => !!g && g.ready && !g.locked);
        if (!k.opens && !open.length) return [];
        // Prédio repetido (Fábrica, Praça) entra uma vez na lista e no mapa.
        seen.add(obj.kind);
        return [{ obj, k, open, pays: open.find(worthToday) ?? null }];
      })
      .sort((a, b) => Number(!!b.pays) - Number(!!a.pays));
  }, [objects, games]);

  /** Balões do mapa: o que é meu e onde dá para jogar. */
  const tags = useMemo(() => {
    const out: MapTag[] = [];
    const plot = myLot ? plotByObject.get(myLot.id) : null;
    if (myLot && plot)
      out.push({
        obj: myLot,
        tone: plot.building || plot.level ? 'mine' : 'call',
        icon: plot.building ? (
          <Clock size={17} />
        ) : plot.level ? (
          <HomeIcon size={17} />
        ) : (
          <Hammer size={17} />
        ),
        text: plot.building ? 'Em obra' : plot.level ? null : 'Construir',
        label: 'Meu terreno',
      });
    for (const c of myFirms) {
      const obj = objects?.find((o) => o.id === c.objectId);
      if (obj)
        out.push({
          obj,
          tone: c.producing ? 'mine' : 'call',
          icon: c.producing ? <Clock size={17} /> : <Factory size={17} />,
          text: c.producing ? null : 'Parada',
          label: c.name,
        });
    }
    for (const w of land.town.works) {
      const obj = w.done || !land.town.open ? null : objects?.find((o) => o.id === w.objectId);
      if (obj)
        out.push({
          obj,
          tone: 'play',
          icon: <Hammer size={17} />,
          text: 'Obra do bairro',
          label: worldKind(obj.kind)?.name ?? 'Obra do bairro',
        });
    }
    for (const u of land.town.upgrading) {
      const obj = land.town.open && objects?.find((o) => o.id === u.objectId);
      if (obj)
        out.push({
          obj,
          tone: 'play',
          icon: <Hammer size={17} />,
          text: 'Próximo nível',
          label: `${worldKind(obj.kind)?.name ?? 'Prédio'}: próximo nível em obra`,
        });
    }
    for (const [id, c] of callByObject) {
      const obj = objects?.find((o) => o.id === id);
      if (obj)
        out.push({
          obj,
          tone: 'call',
          icon: <ServiceIcon id={c.service} size={17} />,
          text: c.title,
          label: `Chamado: ${c.title}`,
        });
    }
    for (const s of spots)
      if ((s.pays || s.k.opens) && !callByObject.has(s.obj.id))
        out.push({
          obj: s.obj,
          tone: 'play',
          icon: <Gamepad2 size={17} />,
          text: s.pays ? <Prize g={s.pays} /> : null,
          label: s.obj.label || s.k.name,
        });
    return out;
  }, [objects, myLot, myFirms, spots, plotByObject, callByObject, land.town]);

  useEffect(() => {
    viewRef.current?.setGrid(!!tool);
  }, [tool]);

  useEffect(() => {
    viewRef.current?.setPaused(!!page);
  }, [page]);
  // Nenhum avião começa a passar por cima de um popup, de uma folha ou de uma ferramenta.
  const quiet = !!(menu.open || pop || page || tool || choosing || places || news);
  useEffect(() => {
    viewRef.current?.setQuiet(quiet);
  }, [quiet]);

  const selectedId = pop?.type === 'object' ? pop.obj.id : page?.type === 'detail' ? page.id : null;
  const selected = useMemo(
    () => (objects ?? []).find((o) => o.id === selectedId) ?? null,
    [objects, selectedId],
  );
  const tech = pop?.type === 'tech' ? (techs.find((t) => t.id === pop.id) ?? null) : null;
  useEffect(() => {
    viewRef.current?.setSelection(selected);
  }, [selected]);

  const preview = useMemo(() => {
    if (!tool || !cursor) return null;
    const kind = tool.mode === 'place' ? tool.kind : tool.obj.kind;
    const p = { kind, x: cursor.x, y: cursor.y, rot: tool.rot };
    const others = (objects ?? []).filter((o) => tool.mode !== 'move' || o.id !== tool.obj.id);
    return { p, problem: placementProblem(p, others) };
  }, [tool, cursor, objects]);

  useEffect(() => {
    viewRef.current?.setGhost(preview?.p ?? null, !preview?.problem);
  }, [preview]);

  function endTool() {
    setTool(null);
    setCursor(null);
    setPop(null);
  }

  async function place(kind: string, cell: Cell, rot: number): Promise<boolean> {
    const problem = placementProblem({ kind, x: cell.x, y: cell.y, rot }, objectsRef.current);
    if (problem) {
      toast(PLACEMENT_MESSAGES[problem], 'danger');
      return false;
    }
    try {
      upsert(await api<WorldObj>('/admin/world/objects', { body: { kind, x: cell.x, y: cell.y, rot } }));
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  }

  async function confirmTool() {
    if (!tool || !preview || preview.problem) return;
    setBusy(true);
    try {
      if (tool.mode === 'place') {
        if (await place(tool.kind, preview.p, tool.rot)) {
          setCursor(null);
          setPop(null);
          if (worldKind(tool.kind)?.unique) setTool(null);
          else toast('Construído. Toque para colocar outro ou feche no X.', 'ok');
        }
      } else {
        upsert(
          await api<WorldObj>(`/admin/world/objects/${tool.obj.id}`, {
            method: 'PATCH',
            body: { x: preview.p.x, y: preview.p.y, rot: tool.rot },
          }),
        );
        endTool();
        toast('Elemento movido', 'ok');
      }
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  async function patch(obj: WorldObj, body: { rot?: number; label?: string }) {
    setBusy(true);
    try {
      const o = await api<WorldObj>(`/admin/world/objects/${obj.id}`, { method: 'PATCH', body });
      upsert(o);
      return o;
    } catch (e) {
      fail(e);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function remove(obj: WorldObj) {
    setBusy(true);
    try {
      await api(`/admin/world/objects/${obj.id}`, { method: 'DELETE' });
      setObjects((cur) => (cur ?? []).filter((x) => x.id !== obj.id));
      void reload();
      setPage(null);
      setPop(null);
      toast('Elemento removido', 'ok');
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  async function loadTemplate() {
    const replace = (objects?.length ?? 0) > 0;
    if (replace) {
      explain({
        icon: <Sparkles />,
        title: 'Trocar o mapa pelo bairro inicial?',
        text: 'Todo o mapa atual é substituído. Esta ação não pode ser desfeita.',
        action: { label: 'Substituir', danger: true, run: () => applyTemplate(true) },
      });
      return;
    }
    await applyTemplate(false);
  }

  async function applyTemplate(replace: boolean) {
    setBusy(true);
    try {
      await api('/admin/world/template', { body: { replace } });
      await reload();
      setPage(null);
      toast('Bairro inicial carregado', 'ok');
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  function startMove(obj: WorldObj) {
    setPage(null);
    setTool({ mode: 'move', obj, rot: obj.rot });
    setCursor(null);
    setPop(null);
  }

  /** Escolher um elemento na tela Construir: volta ao mapa no modo de colocar. */
  function pick(kind: string, cell: Cell | null) {
    setPage(null);
    setTool({ mode: 'place', kind, rot: 0 });
    if (cell && !isSingle(kind)) {
      setCursor(cell);
      setPop({ type: 'confirm', cell });
    } else {
      setCursor(null);
      setPop(null);
      if (cell) void place(kind, cell, 0);
    }
  }

  const freeLot = useMemo(
    () =>
      (objects ?? []).find(
        (o) => o.kind === 'lote' && !plotByObject.has(o.id) && !companyByObject.has(o.id),
      ) ?? null,
    [objects, plotByObject, companyByObject],
  );
  const toolKind = tool ? worldKind(tool.mode === 'place' ? tool.kind : tool.obj.kind) : null;

  // Âncora do popup na tela.
  const anchor: WorldPlacement | null =
    pop?.type === 'object'
      ? (selected ?? pop.obj)
      : pop?.type === 'empty'
        ? { kind: 'lote', x: pop.cell.x, y: pop.cell.y, rot: 0 }
        : pop?.type === 'confirm' && preview
          ? preview.p
          : tech
            ? { kind: 'lote', x: tech.x + (tech.w - 1) / 2, y: tech.y + (tech.h - 1) / 2, rot: 0 }
            : null;
  const at = anchor && viewRef.current ? viewRef.current.screenPoint(anchor) : null;

  return (
    <>
      <TopBar
        className="overlay"
        title={tool ? (toolKind?.name ?? 'Mundo') : 'Mundo'}
        subtitle={
          tool
            ? tool.mode === 'move'
              ? 'Movendo, toque no novo lugar'
              : isSingle(tool.kind)
                ? 'Construindo, toque nos lotes'
                : 'Construindo, toque no mapa'
            : choosing
              ? moving
                ? `Mudando ${moving.name}`
                : 'Toque num lote verde'
              : undefined
        }
        right={
          <>
            {!tool && !choosing && objects?.length ? <CityMenuButton menu={menu} /> : null}
            <button
              className="iconbtn"
              aria-label={tool ? 'Girar peça' : 'Girar a vista'}
              onClick={() =>
                tool ? setTool({ ...tool, rot: (tool.rot + 1) % 4 }) : viewRef.current?.rotate(1)
              }
            >
              <RotateCw size={18} />
            </button>
            {tool ? (
              <button className="iconbtn on" aria-label="Concluir" onClick={endTool}>
                <X size={18} />
              </button>
            ) : isAdmin ? (
              <button
                className="iconbtn"
                aria-label="Abrir construção"
                onClick={() => setPage({ type: 'build', cell: null })}
              >
                <Hammer size={18} />
              </button>
            ) : null}
          </>
        }
      />

      <div className="world under-bar">
        <canvas ref={canvasRef} className="world-canvas" aria-label="Mapa do mundo" />
        {tool || choosing || page ? null : (
          <MapTags
            tags={tags}
            hide={pop?.type === 'object' ? pop.obj.id : null}
            view={viewRef}
            frame={tagsFrame}
            onOpen={(o) => {
              softly('aba');
              setPop({ type: 'object', obj: o });
            }}
          />
        )}
        {land.town.city && objects?.length && !tool && !choosing && !page ? (
          <CityPanel city={land.town.city} />
        ) : null}
        {vote && objects?.length && !tool && !choosing && !page ? <VoteChip item={vote} /> : null}
        <div className="world-zoom">
          <button className="iconbtn" aria-label="Aproximar" onClick={() => viewRef.current?.zoomBy(1.25)}>
            <Plus size={18} />
          </button>
          <button className="iconbtn" aria-label="Afastar" onClick={() => viewRef.current?.zoomBy(0.8)}>
            <Minus size={18} />
          </button>
        </div>

        {objects === null ? (
          <div className="world-center">
            <Spinner />
          </div>
        ) : objects.length === 0 ? (
          <div className="world-center">
            <Card>
              <div className="h" style={{ fontSize: 17 }}>
                {isAdmin ? 'O mapa está vazio' : 'O Mundo está sendo construído'}
              </div>
              <div className="sm" style={{ marginTop: 6 }}>
                {isAdmin
                  ? 'Comece pelo bairro inicial e ajuste tocando em cada parte do mapa.'
                  : 'A equipe está modelando o bairro piloto. Volte em breve.'}
              </div>
              {isAdmin ? (
                <Button style={{ marginTop: 12 }} block disabled={busy} onClick={loadTemplate}>
                  Carregar bairro inicial
                </Button>
              ) : null}
            </Card>
          </div>
        ) : null}

        {moving && !pop ? (
          <div className="world-banner" role="status">
            <div className="row">
              <div className="grow">
                <div className="pop-title">Escolha um lote verde</div>
                <div className="sm">Tudo vai junto. Nada para e nada é cobrado.</div>
              </div>
              <Button variant="secondary" onClick={stopChoosing}>
                Cancelar
              </Button>
            </div>
          </div>
        ) : null}

        {objects?.length && pending && !moving && !tool && !pop ? (
          <div className="world-banner" role="status">
            <div className="row">
              <div className="grow">
                <div className="pop-title">
                  {land.freeLots === 0
                    ? 'Aguardando lote'
                    : choosing
                      ? 'Escolha um lote verde'
                      : 'Onde fica o seu terreno?'}
                </div>
                <div className="sm">
                  {land.freeLots === 0
                    ? `Os lotes livres acabaram. O terreno ${pending.cnp} continua reservado no CNP até a abertura de novos lotes.`
                    : `O terreno é seu. ${land.freeLots} lote${land.freeLots === 1 ? '' : 's'} livre${land.freeLots === 1 ? '' : 's'} no bairro.`}
                </div>
              </div>
            </div>
            {land.freeLots > 0 ? (
              <div className="row" style={{ marginTop: 10 }}>
                {choosing ? (
                  <Button variant="secondary" style={{ flex: 1 }} onClick={stopChoosing}>
                    Depois
                  </Button>
                ) : (
                  <Button variant="secondary" style={{ flex: 1 }} onClick={startChoosing}>
                    Eu escolho
                  </Button>
                )}
                <Button
                  style={{ flex: 1, whiteSpace: 'nowrap' }}
                  disabled={busy}
                  onClick={() => void claim(null)}
                >
                  Escolher por mim
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        {objects?.length && !tool && !choosing && !page ? (
          <CityMenu
            menu={menu}
            town={land.town.open}
            port={land.port.open && land.port.level > 0}
            airport={land.port.open && land.port.airLevel > 0}
            onPlaces={() => setPlaces(true)}
          />
        ) : null}

        {pop && at ? (
          <Popover x={at.x} y={at.y} onClose={() => (pop.type === 'confirm' ? endTool() : setPop(null))}>
            {pop.type === 'object' ? objectPop(selected ?? pop.obj) : null}
            {tech ? (
              <>
                <div className="pop-title">{tech.name}</div>
                <div className="pop-sub">
                  {tech.done ? techProp(tech.id)!.text : 'Pesquisa em andamento. A peça aparece aqui no fim.'}
                </div>
                <div className="pop-gives">{effectText(tech.effects, tech.id)}</div>
                <div className="pop-actions">
                  <PopAction
                    icon={<FlaskConical size={18} />}
                    label="Ver pesquisas"
                    primary
                    onClick={() => navigate('/governo#ciencia')}
                  />
                  {isAdmin ? (
                    <PopAction
                      icon={<Hammer size={18} />}
                      label="Construir"
                      onClick={() => setPage({ type: 'build', cell: { x: tech.x, y: tech.y } })}
                    />
                  ) : null}
                </div>
              </>
            ) : null}
            {pop.type === 'empty' ? (
              <>
                <div className="pop-title">Área livre</div>
                <div className="pop-sub">
                  Lote {pop.cell.x},{pop.cell.y}
                </div>
                <div className="pop-actions">
                  <PopAction
                    icon={<Hammer size={18} />}
                    label="Construir"
                    onClick={() => setPage({ type: 'build', cell: pop.cell })}
                  />
                </div>
              </>
            ) : null}
            {pop.type === 'confirm' && tool ? (
              <>
                <div className="pop-title">{toolKind?.name}</div>
                <div className={`pop-sub ${preview?.problem ? 'bad' : ''}`}>
                  {preview?.problem
                    ? PLACEMENT_MESSAGES[preview.problem]
                    : `Lote ${pop.cell.x},${pop.cell.y}`}
                </div>
                <div className="pop-actions">
                  <PopAction
                    icon={<RotateCw size={18} />}
                    label="Girar"
                    onClick={() => setTool({ ...tool, rot: (tool.rot + 1) % 4 })}
                  />
                  <PopAction
                    icon={<Check size={18} />}
                    label={tool.mode === 'move' ? 'Mover' : 'Colocar'}
                    primary
                    disabled={busy || !!preview?.problem}
                    onClick={confirmTool}
                  />
                  <PopAction
                    icon={<X size={18} />}
                    label="Cancelar"
                    onClick={() => {
                      setCursor(null);
                      setPop(null);
                    }}
                  />
                </div>
              </>
            ) : null}
          </Popover>
        ) : null}
      </div>

      <Sheet open={news} onClose={() => setNews(false)} title="O bairro cresceu">
        <p style={{ margin: 0 }}>
          O mapa agora tem 25 quadras.{' '}
          {relocated
            ? 'Onde você estava vai entrar uma obra do bairro. Seu lugar foi para a quadra da Recepção, com tudo o que tinha.'
            : 'Seu lugar continua onde estava, com tudo o que tinha.'}
        </p>
        <p className="muted">
          Se quiser, mude para outro lote livre. A primeira mudança é grátis e não tem prazo.
        </p>
        <Button
          block
          onClick={() => {
            setNews(false);
            const at = land.myPlots.find((p) => p.objectId && (!relocated || p.relocatedAt));
            const lot = objects?.find((o) => o.id === at?.objectId);
            if (lot) visit(lot);
          }}
        >
          Ver meu lugar
        </Button>
      </Sheet>

      <Sheet open={places} onClose={() => setPlaces(false)} title="Lugares do bairro">
        <div className="list">
          {land.town.open || isAdmin ? (
            <Place
              pic={<Thumb id="obras" size={52} />}
              title="Nosso bairro"
              text={
                !land.town.open
                  ? 'Fechado. Abra em Administrar'
                  : land.town.voting
                    ? 'Escolha a próxima obra'
                    : land.town.works.some((w) => !w.done) || land.town.upgrading.length
                      ? 'Ajude na obra em andamento'
                      : 'Atributos e obras prontas'
              }
              onClick={() =>
                navigate(
                  land.town.voting
                    ? '/bairro#votacao'
                    : land.town.works.some((w) => !w.done) || land.town.upgrading.length
                      ? '/bairro#obra'
                      : '/bairro',
                )
              }
            />
          ) : null}
          {techs.length ? (
            <Place
              pic={<Thumb id="ciencia" size={52} />}
              title="Pesquisas no bairro"
              text={
                techs.some((t) => t.done)
                  ? `${techs.filter((t) => t.done).length} no mapa. Veja a mais nova`
                  : 'A primeira está em andamento'
              }
              onClick={() => visitTech((techs.filter((t) => t.done).at(-1) ?? techs[0]!).id)}
            />
          ) : null}
          {myLot ? (
            <Place
              pic={<Thumb id="casas" size={52} />}
              title="Meu terreno"
              text={
                plotByObject.get(myLot.id)?.building
                  ? 'Em obra'
                  : plotByObject.get(myLot.id)?.level
                    ? `Nível ${plotByObject.get(myLot.id)!.level}`
                    : 'Vazio. Comece a sua casa'
              }
              onClick={() => visit(myLot)}
            />
          ) : null}
          {myFirms.map((c) => {
            const o = objects?.find((x) => x.id === c.objectId);
            return o ? (
              <Place
                key={c.companyId}
                pic={<Thumb id="fabrica" size={52} />}
                title={c.name}
                text={`${c.activityName}. ${c.recovering ? 'Em recuperação' : c.producing ? 'Produzindo agora' : 'Parada'}`}
                onClick={() => visit(o)}
              />
            ) : null;
          })}
          {!myFirms.length && !pending && freeLot ? (
            <Place
              pic={<Thumb id="fabrica" size={52} />}
              title="Abrir uma empresa"
              text="Veja um lote livre. Nada é cobrado agora"
              onClick={() => visit(freeLot)}
            />
          ) : null}
        </div>
        {spots.length ? (
          <>
            <h3 className="sec">Prédios para visitar</h3>
            <div className="list">
              {spots.map(({ obj, k, open, pays }) => (
                <Place
                  key={obj.id}
                  pic={<GameThumb id={pays?.id ?? open[0]?.id ?? 'infiltrados'} size={52} />}
                  title={obj.label || k.name}
                  text={k.opens ? 'Infiltrados, em grupo' : open.map((g) => g.title).join(', ')}
                  prize={pays ? <Prize g={pays} /> : null}
                  onClick={() => visit(obj)}
                />
              ))}
            </div>
          </>
        ) : null}
      </Sheet>

      {page?.type === 'detail' && selected ? (
        <DetailPage
          obj={selected}
          plot={plotByObject.get(selected.id) ?? null}
          tab={page.tab}
          isAdmin={isAdmin}
          busy={busy}
          onTab={(tab) => setPage({ ...page, tab })}
          onClose={() => setPage(null)}
          onMove={() => startMove(selected)}
          onPatch={(body) => patch(selected, body)}
          onRemove={() => remove(selected)}
          onPlay={(id) => play(id)}
          games={(worldKind(selected.kind)?.minigames ?? []).map((id) => games[id as AnyGame] ?? null)}
          onPlotChanged={() => void reload()}
          bonus={
            <BuildingBonus kind={selected.kind} city={land.town.city} work={workByObject.get(selected.id)} />
          }
          relocate={{
            blocked: moveBlock(selected.id),
            run: () => startMoving(selected.id, 'seu terreno'),
          }}
        />
      ) : null}

      {page?.type === 'game' && games[page.id] ? (
        <MinigamePage game={games[page.id]!} onClose={() => setPage(null)} />
      ) : null}

      {page?.type === 'company' && companyByObject.get(page.objectId) ? (
        <PageShell
          title={companyByObject.get(page.objectId)!.name}
          subtitle={`${companyByObject.get(page.objectId)!.activityName}, ${companyByObject.get(page.objectId)!.cne}`}
          onClose={() => setPage(null)}
          right={
            companyByObject.get(page.objectId)!.mine ? (
              <button className="iconbtn" aria-label="Editar o nome" onClick={() => setRenaming(true)}>
                <Pencil size={20} />
              </button>
            ) : null
          }
        >
          <RenameSheet
            open={renaming}
            company={companyByObject.get(page.objectId)!}
            onClose={() => setRenaming(false)}
            onDone={() => void reload()}
          />
          <CompanyPanel
            map={companyByObject.get(page.objectId)!}
            start={page.tab}
            onChanged={() => void reload()}
          />
        </PageShell>
      ) : null}

      {page?.type === 'open-company' ? (
        <PageShell title="Abrir empresa" onClose={() => setPage(null)}>
          <OpenCompany
            objectId={page.objectId}
            lotLabel={lotLabel(page.objectId)}
            onDone={() => {
              const id = page.objectId;
              void reload().then(() => setPage({ type: 'company', objectId: id }));
            }}
          />
        </PageShell>
      ) : null}

      {page?.type === 'growth' ? (
        <GrowthPage
          onClose={() => setPage(null)}
          onDone={() => {
            setPage(null);
            void reload();
            viewRef.current?.focus({ x: 25, y: 25 }, 0.45);
          }}
        />
      ) : null}

      {page?.type === 'build' ? (
        <BuildPage
          cell={page.cell}
          busy={busy}
          onClose={() => setPage(null)}
          onPick={(k) => pick(k, page.cell)}
          onTemplate={loadTemplate}
          onGrow={land.canGrow ? () => setPage({ type: 'growth' }) : null}
          objects={objects ?? []}
          freeLots={land.freeLots}
          waitingPlots={land.waitingPlots}
        />
      ) : null}
    </>
  );

  function lotLabel(objectId: string) {
    const o = (objects ?? []).find((x) => x.id === objectId);
    return o ? `lote ${o.x},${o.y}` : 'lote escolhido';
  }

  function openCompanyPage(objectId: string, type: 'company' | 'open-company') {
    setPop(null);
    setPage({ type, objectId });
  }

  function play(id: AnyGame) {
    setPop(null);
    setPage({ type: 'game', id });
  }

  /** Ações básicas de um elemento: as completas ficam na tela de detalhes. */
  function objectPop(obj: WorldObj) {
    const k = worldKind(obj.kind);
    if (!k) return null;
    const open = (tab: 'info' | 'edit') => {
      setPage({ type: 'detail', id: obj.id, tab });
      setPop(null);
    };
    const plot = obj.kind === 'lote' ? plotByObject.get(obj.id) : undefined;
    const company = obj.kind === 'lote' ? companyByObject.get(obj.id) : undefined;
    const freeLot = obj.kind === 'lote' && !plot && !company;
    const canClaim = freeLot && !!pending && !moving;
    const mine = !!plot?.mine || !!company?.mine;
    const work = workByObject.get(obj.id);
    const call = callByObject.get(obj.id);
    const gives = buildingText(obj.kind, land.town.city, work);
    const title = call
      ? call.title
      : company
        ? company.name
        : plot
          ? plotTitle(plot)
          : freeLot
            ? 'Lote livre'
            : obj.label || k.name;
    const sub = call
      ? call.about
      : company
        ? `${company.activityName}. ${company.recovering ? 'Em recuperação' : company.producing ? 'Produzindo agora' : 'Parada'}`
        : plot
          ? plot.building
            ? 'Em obra'
            : plot.level
              ? `Nível ${plot.level}`
              : 'Sem construção'
          : freeLot && moving
            ? `Lote ${obj.x},${obj.y}`
            : freeLot && !canClaim
              ? `Lote ${obj.x},${obj.y}, à venda pelo Estado para empresas`
              : canClaim
                ? `Lote ${obj.x},${obj.y}, pode ser o seu terreno`
                : work && !work.done
                  ? 'Obra dos cidadãos em andamento'
                  : k.minigames
                    ? k.minigames.map(gameTitle).join(' e ')
                    : k.description;
    return (
      <>
        <div className="pop-title">{title}</div>
        <div className="pop-sub">{sub}</div>
        {gives && !call ? <div className="pop-gives">{gives}</div> : null}
        <div className="pop-actions">
          {canClaim ? (
            <PopAction
              icon={<MapPin size={18} />}
              label="Escolher"
              primary
              disabled={busy}
              about="Este lote passa a ser o endereço do seu terreno (CNP) no mapa. É de graça e fica registrado no seu nome."
              confirm="Escolher este lote"
              onClick={() => claim(obj.id)}
            />
          ) : null}
          {freeLot && moving ? (
            <PopAction
              icon={<MapPin size={18} />}
              label="Mudar para cá"
              primary
              disabled={busy}
              about={`Este lote passa a ser o endereço de ${moving.name}. Casa, obra, produção e estoque vão junto. Esta é a mudança grátis: só há uma.`}
              confirm="Mudar para cá"
              onClick={() => relocate(obj.id)}
            />
          ) : null}
          {company ? (
            <PopAction
              icon={<Store size={18} />}
              label="Empresa"
              primary
              about="Produção, mercado, equipe e contas desta empresa."
              onClick={() => openCompanyPage(obj.id, 'company')}
            />
          ) : null}
          {freeLot && !moving ? (
            <PopAction
              icon={<Store size={18} />}
              label="Abrir empresa"
              primary={!canClaim}
              about="Compra este lote do Estado e abre uma empresa nele. Nada é cobrado antes de você confirmar na próxima tela."
              onClick={() => openCompanyPage(obj.id, 'open-company')}
            />
          ) : null}
          {call ? (
            <PopAction
              icon={<ServiceIcon id={call.service} size={18} />}
              label="Atender"
              primary
              about={`${call.title}. Qualquer cidadão atende, e vale como partida de mini jogo. Termina ${whenAhead(call.endsAt)}.`}
              onClick={() => navigate(`/ocorrencias#${call.id}`)}
            />
          ) : null}
          {!call && TEAM_KINDS.includes(obj.kind) && land.town.open && (!work || work.done) ? (
            <PopAction
              icon={<Siren size={18} />}
              label="Chamados"
              about="Os pedidos abertos na cidade e quanto eles somam nos índices hoje."
              onClick={() => navigate('/ocorrencias')}
            />
          ) : null}
          {work ? (
            <PopAction
              icon={work.done ? <Award size={18} /> : <Hammer size={18} />}
              label={work.done ? 'Quem ajudou' : 'Ajudar'}
              primary={!work.done}
              about={
                work.done
                  ? 'A placa desta obra: quem deu material e dias de trabalho.'
                  : 'O que falta para a obra e como você pode ajudar.'
              }
              onClick={() => navigate(work.done ? '/bairro#prontas' : '/bairro#obra')}
            />
          ) : null}
          <PopAction
            icon={<Info size={18} />}
            label="Info"
            about="Tudo sobre este lugar: o que é, de quem é e o que dá para fazer nele."
            onClick={() => open('info')}
          />
          {plot?.mine ? (
            <PopAction
              icon={<Armchair size={18} />}
              label="Enfeitar"
              about="Ponha no terreno os enfeites e os móveis que você tem."
              onClick={() => navigate('/enfeites')}
            />
          ) : null}
          {k.minigames?.length === 1 ? (
            <PopAction
              icon={<Gamepad2 size={18} />}
              label="Jogar"
              primary
              about="Abre o mini jogo deste prédio. As regras e o prêmio aparecem antes de começar."
              blocked={shut(games[k.minigames[0] as AnyGame])}
              onClick={() => play(k.minigames![0] as AnyGame)}
            />
          ) : null}
          {obj.kind === 'mercado' ? (
            <PopAction
              icon={<ShoppingBasket size={18} />}
              label="Recursos"
              about="Compre a sua cota diária de tábua, aço e outros recursos."
              onClick={() => navigate('/recursos')}
            />
          ) : null}
          {land.town.upgrading.some((u) => u.objectId === obj.id) ? (
            <PopAction
              icon={<Hammer size={18} />}
              label="Ajudar"
              about="Este prédio está subindo de nível. Veja o que falta para a obra."
              onClick={() => navigate('/bairro#obra')}
            />
          ) : null}
          {k.page && (!work || work.done) ? (
            <PopAction
              icon={PAGE_ICON[baseKind(obj.kind)] ?? <Ship size={18} />}
              label={k.page.label}
              primary
              about={k.page.about}
              onClick={() => navigate(k.page!.route)}
            />
          ) : null}
          {k.opens ? (
            <PopAction
              icon={<Gamepad2 size={18} />}
              label="Jogar"
              primary
              about="Abre os Infiltrados: partida em grupo, com sala aberta ou com chave."
              onClick={() => navigate(k.opens!)}
            />
          ) : null}
          {k.minigames && k.minigames.length > 1 ? (
            // Prédio com vários jogos (Escola): a escolha fica na tela completa.
            <PopAction
              icon={<Gamepad2 size={18} />}
              label="Jogos"
              primary={!call}
              about="Este prédio tem mais de um jogo. Escolha qual na próxima tela."
              onClick={() => open('info')}
            />
          ) : null}
          {plot?.mine ? (
            <PopAction
              icon={<Hammer size={18} />}
              label={plot.building ? 'Obra' : 'Construir'}
              primary={!k.minigames}
              about={
                plot.building
                  ? 'Veja quanto falta para a obra terminar e use aceleradores.'
                  : 'Veja o próximo nível da sua casa: preço, tempo e materiais.'
              }
              onClick={() => open('info')}
            />
          ) : null}
          {mine && !moving ? (
            <PopAction
              icon={<Truck size={18} />}
              label="Mudar"
              about="Leva este lugar para outro lote livre, com tudo o que há nele. A primeira mudança é grátis."
              blocked={moveBlock(obj.id)}
              onClick={() => startMoving(obj.id, company?.name ?? 'seu terreno')}
            />
          ) : null}
          {isAdmin ? (
            <>
              <PopAction icon={<Move size={18} />} label="Mover" onClick={() => startMove(obj)} />
              <PopAction
                icon={<RotateCw size={18} />}
                label="Girar"
                disabled={busy}
                onClick={() => void patch(obj, { rot: (obj.rot + 1) % 4 })}
              />
              <PopAction icon={<Pencil size={18} />} label="Editar" onClick={() => open('edit')} />
            </>
          ) : null}
        </div>
      </>
    );
  }
}

/** Linha da lista de lugares: tocar leva a câmera até lá. */
function Place({
  pic,
  title,
  text,
  prize,
  onClick,
}: {
  pic: ReactNode;
  title: string;
  text: string;
  prize?: ReactNode;
  onClick: () => void;
}) {
  return (
    <button className="it" onClick={onClick}>
      {pic}
      <span className="grow">
        <span className="h">{title}</span>
        <span className="sm" style={{ display: 'block' }}>
          {text}
        </span>
      </span>
      {prize ? <span className="place-prize num">{prize}</span> : null}
    </button>
  );
}

// ───────────────────────────── Popup ─────────────────────────────

/** Popup ancorado num ponto do mapa: fica acima do elemento, ou abaixo se não couber. */
export function Popover({
  x,
  y,
  onClose,
  children,
}: {
  x: number;
  y: number;
  onClose: () => void;
  children: ReactNode;
}) {
  useBack(true, onClose);
  const W = 264;
  const vw = window.innerWidth;
  const below = y < 330;
  const left = Math.min(Math.max(x - W / 2, 8), vw - W - 8);
  const arrow = Math.min(Math.max(x - left, 18), W - 18);
  // Popup alto não entra embaixo dos botões do alto: desce o que faltar, por cima do prédio.
  const box = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [head, setHead] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      setHeight(el.offsetHeight);
      const bar = document.querySelector('.topbar.overlay')?.getBoundingClientRect().bottom ?? 0;
      setHead(bar - (el.offsetParent?.getBoundingClientRect().top ?? 0) + 4);
    };
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return (
    <div
      ref={box}
      className={`pop ${below ? 'below' : ''}`}
      style={{ left, top: below ? y + 14 : Math.max(y - 14, head + height), width: W }}
      role="dialog"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <span className="pop-arrow" style={{ left: arrow }} />
      <button className="pop-close" aria-label="Fechar" onClick={onClose}>
        <X size={14} />
      </button>
      {children}
    </div>
  );
}

export function PopAction({
  icon,
  label,
  onClick,
  disabled,
  primary,
  hint,
  about,
  confirm,
  blocked,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => unknown;
  disabled?: boolean;
  primary?: boolean;
  hint?: string;
  /** Explicação do toque longo. */
  about?: string;
  /** Texto do botão que confirma: com ele, o toque curto também abre a explicação antes de agir. */
  confirm?: string;
  /** Por que não pode ser usada agora: o toque explica em vez de agir. */
  blocked?: string | null;
}) {
  const info: HintInfo | null = about
    ? { icon, title: label, text: about, blocked, action: { label: confirm ?? label, run: onClick } }
    : null;
  const explain = useExplain();
  const hold = useHold(info);
  return (
    <button
      className={`pop-action hintable ${primary && !blocked ? 'primary' : ''} ${blocked ? 'blocked' : ''}`}
      disabled={disabled}
      {...hold}
      onClick={() => (info && (confirm || blocked) ? explain(info) : void onClick())}
      title={hint}
    >
      {icon}
      <span>{label}</span>
      {hint ? <small>{hint}</small> : null}
    </button>
  );
}

// ───────────────────────────── Telas completas ─────────────────────────────

export function PageShell({
  title,
  subtitle,
  onClose,
  right,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  right?: ReactNode;
  children: ReactNode;
}) {
  useBack(true, onClose);
  return (
    <div className="world-page" role="dialog" aria-label={title}>
      <header className="topbar back">
        <button className="iconbtn" aria-label="Voltar ao mapa" onClick={onClose}>
          <ChevronLeft size={26} />
        </button>
        <div>
          <h1 className="t">{title}</h1>
          {subtitle ? <div className="s">{subtitle}</div> : null}
        </div>
        {right ? <div className="r">{right}</div> : null}
      </header>
      <main className="page">{children}</main>
    </div>
  );
}

const KIND_ART: Record<string, ArtId> = {
  escola: 'escola',
  museu: 'museu',
  ministerio: 'ministerio',
  congresso: 'congresso',
  banco_central: 'tesouro',
  laboratorio: 'ciencia',
  universidade: 'ciencia',
  praca: 'praca',
  fabrica: 'fabrica',
  arquivo: 'tropa',
};

const ORIENTATION = [
  'Frente para o sul',
  'Frente para o leste',
  'Frente para o norte',
  'Frente para o oeste',
];

function plotTitle(p: MapPlot) {
  return p.mine ? 'Meu terreno' : p.ownerName ? `Terreno de ${p.ownerName}` : 'Terreno de cidadão';
}

function DetailPage({
  obj,
  plot,
  tab,
  isAdmin,
  busy,
  onTab,
  onClose,
  onMove,
  onPatch,
  onRemove,
  onPlay,
  games,
  onPlotChanged,
  bonus,
  relocate,
}: {
  obj: WorldObj;
  plot: MapPlot | null;
  tab: 'info' | 'edit';
  isAdmin: boolean;
  busy: boolean;
  onTab: (t: 'info' | 'edit') => void;
  onClose: () => void;
  onMove: () => void;
  onPatch: (body: { rot?: number; label?: string }) => Promise<WorldObj | null>;
  onRemove: () => void;
  onPlay: (id: AnyGame) => void;
  games: (MinigameInfo | null)[];
  onPlotChanged: () => void;
  /** O que o prédio soma nos índices e o que cada evolução traz. */
  bonus: ReactNode;
  relocate: { blocked: string | null; run: () => void };
}) {
  const k = worldKind(obj.kind)!;
  const [label, setLabel] = useState(obj.label ?? '');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const category = WORLD_CATEGORIES.find((c) => c.id === k.category)?.label;

  return (
    <PageShell
      title={plot ? plotTitle(plot) : obj.label || k.name}
      subtitle={plot ? plot.cnp : category}
      onClose={onClose}
    >
      {isAdmin ? (
        <Tabs
          tabs={[
            { id: 'info', label: 'Informações' },
            { id: 'edit', label: 'Editar' },
          ]}
          value={tab}
          onChange={onTab}
        />
      ) : null}

      {tab === 'info' || !isAdmin ? (
        <>
          {KIND_ART[obj.kind] ? <Art id={KIND_ART[obj.kind]!} bleed height={200} /> : null}
          <p className="muted" style={{ margin: 0 }}>
            {plot?.mine ? 'Seu endereço na nação.' : k.description}
          </p>
          {bonus}
          {(k.minigames ?? []).map((id, n) => {
            const game = games[n] ?? null;
            return (
              <Card key={id}>
                <div className="row">
                  <GameThumb id={id} size={56} />
                  <div className="grow">
                    <div className="h">{gameTitle(id)}</div>
                    <div className="sm">{game ? rewardSummary(game) : 'Carregando…'}</div>
                  </div>
                </div>
                <Button
                  block
                  style={{ marginTop: 12 }}
                  disabled={!game || game.locked}
                  onClick={() => onPlay(id as AnyGame)}
                >
                  Jogar
                </Button>
              </Card>
            );
          })}
          {k.opens ? (
            <Button block onClick={() => navigate(k.opens!)}>
              Jogar Infiltrados
            </Button>
          ) : null}
          {plot?.mine ? (
            <>
              <PlotBuild
                cnp={plot.cnp}
                mapBuilding={plot.building}
                mapLevel={plot.level}
                onChanged={onPlotChanged}
              />
              <Button block variant="secondary" onClick={() => navigate('/enfeites')}>
                <Armchair size={20} /> Enfeitar o terreno
              </Button>
              <ConfirmButton
                variant="secondary"
                info={{
                  icon: <Truck />,
                  title: 'Mudar de lugar',
                  text: 'Leva o terreno para outro lote livre, com casa e obra. A primeira mudança é grátis.',
                  blocked: relocate.blocked,
                  action: { label: 'Escolher o lote', run: relocate.run },
                }}
              >
                Mudar de lugar
              </ConfirmButton>
              <p className="sm" style={{ margin: 0 }}>
                Para mostrar seu nome a quem visitar o terreno, ative em Perfil.
              </p>
            </>
          ) : obj.kind === 'lote' && !plot ? (
            <p className="sm" style={{ margin: 0 }}>
              Lote livre: pode receber o terreno (CNP) de um cidadão.
            </p>
          ) : null}
          {plot ? (
            <Card className="list">
              <div className="it">
                <div className="grow sm">Registro</div>
                <span className="num">{plot.cnp}</span>
              </div>
              <div className="it">
                <div className="grow sm">Titular</div>
                <span>{plot.mine ? 'Você' : (plot.ownerName ?? 'Cidadão (nome privado)')}</span>
              </div>
              <div className="it">
                <div className="grow sm">Construção</div>
                <span>
                  {plot.building ? 'Em obra' : plot.level ? `Nível ${plot.level}` : 'Sem construção'}
                </span>
              </div>
            </Card>
          ) : null}
          {/* Medidas do mapa: só servem a quem o monta. */}
          {isAdmin ? (
            <Card className="list">
              <div className="it">
                <div className="grow sm">Posição</div>
                <span className="num">
                  Lote {obj.x},{obj.y}
                </span>
              </div>
              <div className="it">
                <div className="grow sm">Tamanho</div>
                <span className="num">
                  {k.w}×{k.h} lotes
                </span>
              </div>
              <div className="it">
                <div className="grow sm">Orientação</div>
                <span>{ORIENTATION[obj.rot]}</span>
              </div>
              {k.unique ? (
                <div className="it">
                  <div className="grow sm">Exclusividade</div>
                  <span>Único no mapa</span>
                </div>
              ) : null}
            </Card>
          ) : null}
        </>
      ) : (
        <>
          <Card>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const o = await onPatch({ label });
                if (o) onTab('info');
              }}
            >
              <Field label="Nome exibido (vazio usa o nome padrão)">
                <input
                  className="input"
                  value={label}
                  maxLength={60}
                  placeholder={k.name}
                  onChange={(e) => setLabel(e.target.value)}
                />
              </Field>
              <Button type="submit" block disabled={busy} style={{ marginTop: 12 }}>
                Salvar nome
              </Button>
            </form>
          </Card>
          <Card className="list">
            <button className="it world-row" onClick={onMove}>
              <Move size={18} />
              <div className="grow">
                <div className="h">Mover</div>
                <div className="sm">Volta ao mapa para escolher o novo lugar</div>
              </div>
            </button>
            <button
              className="it world-row"
              disabled={busy}
              onClick={() => void onPatch({ rot: (obj.rot + 1) % 4 })}
            >
              <RotateCw size={18} />
              <div className="grow">
                <div className="h">Girar</div>
                <div className="sm">{ORIENTATION[obj.rot]}</div>
              </div>
            </button>
          </Card>
          <Card>
            {plot ? (
              <div className="sm">
                Este lote é o terreno de um cidadão: pode ser movido, mas não removido.
              </div>
            ) : confirmRemove ? (
              <>
                <div className="h">Remover {obj.label || k.name}?</div>
                <div className="sm">A remoção fica registrada na auditoria.</div>
                <div className="row" style={{ marginTop: 12 }}>
                  <Button variant="ghost" style={{ flex: 1 }} onClick={() => setConfirmRemove(false)}>
                    Cancelar
                  </Button>
                  <Button variant="danger" style={{ flex: 1 }} disabled={busy} onClick={onRemove}>
                    Remover
                  </Button>
                </div>
              </>
            ) : (
              <Button variant="danger" block onClick={() => setConfirmRemove(true)}>
                <Trash2 size={16} /> Remover do mapa
              </Button>
            )}
          </Card>
        </>
      )}
    </PageShell>
  );
}

interface Growth {
  plots: number;
  companies: number;
  moved: number;
  runs: number;
  builds: number;
  newLots: number;
  removed: number;
  added: number;
}

/** Conferência da troca do mapa: mostra o que fica, o que muda e o que entra antes de confirmar. */
function GrowthPage({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [g, setG] = useState<Growth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    setError(null);
    api<Growth>('/admin/world/growth')
      .then(setG)
      .catch((e: unknown) =>
        setError(e instanceof ApiError ? e.message : 'Não foi possível conferir o mapa'),
      );
  }, []);
  useEffect(load, [load]);

  async function grow() {
    try {
      await api('/admin/world/growth', { method: 'POST', body: {} });
      toast('Mapa novo no ar. Nada dos jogadores foi perdido.', 'ok');
      onDone();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível trocar o mapa', 'danger');
    }
  }

  const row = (label: string, value: number) => (
    <div className="it" key={label}>
      <div className="grow sm">{label}</div>
      <span className="num">{value}</span>
    </div>
  );
  return (
    <PageShell title="Mapa novo" subtitle="50 × 50 lotes, 25 quadras" onClose={onClose}>
      {error ? <LoadFail text={error} retry={load} /> : !g ? <Spinner /> : null}
      {g ? (
        <>
          <p style={{ margin: 0 }}>
            Terrenos, empresas, obras e produções continuam como estão. Só muda de lugar quem está onde vai
            entrar uma obra do bairro.
          </p>
          <h3 className="sec">O que fica</h3>
          <Card className="list">
            {row('Terrenos de cidadãos', g.plots)}
            {row('Empresas', g.companies)}
            {row('Produções em andamento', g.runs)}
            {row('Obras em andamento', g.builds)}
          </Card>
          <h3 className="sec">O que muda</h3>
          <Card className="list">
            {row('Vão para a Recepção', g.moved)}
            {row('Lotes livres novos', g.newLots)}
            {row('Ruas, lotes e árvores que entram', g.added)}
            {row('Árvores e lotes vazios que saem', g.removed)}
          </Card>
          <ConfirmButton
            info={{
              icon: <MapIcon />,
              title: 'Trocar o mapa agora?',
              text: 'A troca é feita de uma vez. Se algo dos jogadores não bater na conferência, nada muda. Depois de feita, não há botão para desfazer.',
              action: { label: 'Trocar o mapa', run: grow },
            }}
          >
            Trocar o mapa
          </ConfirmButton>
        </>
      ) : null}
    </PageShell>
  );
}

function BuildPage({
  cell,
  busy,
  onClose,
  onPick,
  onTemplate,
  onGrow,
  objects,
  freeLots,
  waitingPlots,
}: {
  cell: Cell | null;
  busy: boolean;
  onClose: () => void;
  onPick: (kind: string) => void;
  onTemplate: () => void;
  onGrow: (() => void) | null;
  objects: readonly WorldObj[];
  freeLots: number;
  waitingPlots: number | null;
}) {
  const [category, setCategory] = useState<WorldCategory>('instituicao');
  const kinds = useMemo(
    () => WORLD_KINDS.filter((k) => k.category === category && !('work' in k)),
    [category],
  );
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  // Depois de a tela aparecer: a primeira foto de cada categoria leva um instante.
  useEffect(() => {
    const t = setTimeout(() => {
      const made = kindThumbs(kinds.map((k) => k.kind));
      setThumbs((old) => ({ ...old, ...made }));
    }, 30);
    return () => clearTimeout(t);
  }, [kinds]);
  const counts = useMemo(() => {
    const n = new Map<string, number>();
    for (const o of objects) n.set(o.kind, (n.get(o.kind) ?? 0) + 1);
    return n;
  }, [objects]);
  return (
    <PageShell
      title="Construir"
      subtitle={cell ? `Lote ${cell.x},${cell.y}` : 'Escolha e toque no mapa'}
      onClose={onClose}
    >
      <Card className={waitingPlots && waitingPlots > freeLots ? 'warn' : ''}>
        <div className="row">
          <MapPin size={18} color="var(--gold)" />
          <span className="sm">
            {freeLots} lote{freeLots === 1 ? '' : 's'} livre{freeLots === 1 ? '' : 's'}, {waitingPlots ?? 0}{' '}
            cidad{waitingPlots === 1 ? 'ão' : 'ãos'} sem lote ainda
            {waitingPlots && waitingPlots > freeLots ? '. Abra mais lotes em Ruas e lotes.' : ''}
          </span>
        </div>
      </Card>
      {onGrow ? (
        <Card>
          <div className="h">O mapa novo está pronto</div>
          <div className="sm">Passa de 40 × 40 para 50 × 50 lotes, sem tirar nada de ninguém.</div>
          <Button block style={{ marginTop: 12 }} onClick={onGrow}>
            Conferir a troca
          </Button>
        </Card>
      ) : null}
      <div className="world-cats" role="tablist">
        {WORLD_CATEGORIES.map((c) => (
          <button key={c.id} role="tab" aria-selected={c.id === category} onClick={() => setCategory(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="world-grid">
        {kinds.map((k) => {
          const n = counts.get(k.kind) ?? 0;
          const taken = 'unique' in k && n > 0;
          const info: HintInfo = {
            icon: <Hammer />,
            title: k.name,
            text: k.description,
            rows: [
              { icon: <MapPin />, label: 'No bairro', value: n },
              { icon: <Move />, label: 'Tamanho', value: `${k.w}×${k.h} lotes` },
            ],
            blocked: taken ? 'Só pode existir um, e ele já está no bairro.' : null,
            action: { label: 'Escolher', run: () => onPick(k.kind) },
          };
          return (
            <Act key={k.kind} direct info={info} className="world-kind">
              <span className="ph">
                {thumbs[k.kind] ? <img src={thumbs[k.kind]} alt="" /> : null}
                <span className={`qt ${n ? '' : 'zero'}`}>{n}</span>
              </span>
              <span className="nm">{k.name}</span>
              <span className="sz">
                {taken
                  ? 'Único, já está no bairro'
                  : k.kind === 'lote' && n
                    ? `${n - freeLots} em uso, ${freeLots} livre${freeLots === 1 ? '' : 's'}`
                    : n
                      ? `${n} no bairro`
                      : 'Ainda não tem'}
              </span>
            </Act>
          );
        })}
      </div>
      <Button variant="ghost" block disabled={busy} onClick={onTemplate}>
        Carregar bairro inicial
      </Button>
    </PageShell>
  );
}
