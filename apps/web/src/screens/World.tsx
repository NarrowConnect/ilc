import {
  PLACEMENT_MESSAGES,
  placementProblem,
  WORLD_CATEGORIES,
  WORLD_KINDS,
  worldKind,
  type WorldCategory,
  type WorldPlacement,
} from '@nd/shared';
import {
  ArrowLeft,
  Check,
  Gamepad2,
  Hammer,
  Info,
  MapPin,
  Minus,
  Move,
  Pencil,
  Plus,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError } from '../api';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Button, Card, Field, Pill, Spinner, Tabs, useToast } from '../ui';
import { WorldView, type Cell, type WorldObj } from '../world/scene';
import './World.css';

const MINIGAME: Record<string, string> = {
  despacho: 'Despacho de Processos',
  quiz: 'Quiz da Constituição',
  memoria: 'Memória dos Emblemas',
};

/** Ferramenta ativa: colocar um elemento novo ou mover um existente. */
type Tool =
  { mode: 'place'; kind: string; rot: number } | { mode: 'move'; obj: WorldObj; rot: number } | null;

/** Popup de ações básicas, ancorado no ponto do mapa. */
type Pop =
  { type: 'object'; obj: WorldObj } | { type: 'empty'; cell: Cell } | { type: 'confirm'; cell: Cell } | null;

/** Tela completa (abre a partir do popup). */
type Page =
  { type: 'detail'; id: string; tab: 'info' | 'edit' } | { type: 'build'; cell: Cell | null } | null;

const isSingle = (kind: string) => {
  const k = worldKind(kind);
  return !!k && k.w === 1 && k.h === 1;
};

export default function World() {
  const { me } = useSession();
  const isAdmin = me?.user.roles.includes('admin') ?? false;
  const toast = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<WorldView | null>(null);
  const [objects, setObjects] = useState<WorldObj[] | null>(null);
  const [pop, setPop] = useState<Pop>(null);
  const [page, setPage] = useState<Page>(null);
  const [tool, setTool] = useState<Tool>(null);
  const [cursor, setCursor] = useState<Cell | null>(null);
  const [busy, setBusy] = useState(false);
  const [, setFrame] = useState(0);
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
    const obj = viewRef.current?.objectAt(cell) ?? null;
    if (obj) setPop({ type: 'object', obj });
    else if (isAdmin) setPop({ type: 'empty', cell });
    else setPop(null);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const view = new WorldView(canvas, {
      onTap: (c) => onTapRef.current(c),
      // Cada quadro desenhado reposiciona o popup (acompanha arraste, zoom e giro).
      onFrame: () => setFrame((n) => n + 1),
    });
    viewRef.current = view;
    const ro = new ResizeObserver(() => view.resize());
    ro.observe(canvas);
    api<{ objects: WorldObj[] }>('/world')
      .then((r) => setObjects(r.objects))
      .catch(() => setObjects([]));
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
    viewRef.current?.setGrid(!!tool);
  }, [tool]);

  const selectedId = pop?.type === 'object' ? pop.obj.id : page?.type === 'detail' ? page.id : null;
  const selected = useMemo(
    () => (objects ?? []).find((o) => o.id === selectedId) ?? null,
    [objects, selectedId],
  );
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
    if (replace && !window.confirm('Substituir todo o mapa atual pelo bairro inicial?')) return;
    setBusy(true);
    try {
      await api('/admin/world/template', { body: { replace } });
      setObjects((await api<{ objects: WorldObj[] }>('/world')).objects);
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

  const toolKind = tool ? worldKind(tool.mode === 'place' ? tool.kind : tool.obj.kind) : null;

  // Âncora do popup na tela.
  const anchor: WorldPlacement | null =
    pop?.type === 'object'
      ? (selected ?? pop.obj)
      : pop?.type === 'empty'
        ? { kind: 'lote', x: pop.cell.x, y: pop.cell.y, rot: 0 }
        : pop?.type === 'confirm' && preview
          ? preview.p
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
              ? 'Movendo · toque no novo lugar'
              : isSingle(tool.kind)
                ? 'Construindo · toque nos lotes'
                : 'Construindo · toque no mapa'
            : 'Bairro piloto'
        }
        right={
          <>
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

      <div className="world">
        <canvas ref={canvasRef} className="world-canvas" aria-label="Mapa do mundo" />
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

        {pop && at ? (
          <Popover x={at.x} y={at.y} onClose={() => (pop.type === 'confirm' ? endTool() : setPop(null))}>
            {pop.type === 'object' ? objectPop(selected ?? pop.obj) : null}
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

      {page?.type === 'detail' && selected ? (
        <DetailPage
          obj={selected}
          tab={page.tab}
          isAdmin={isAdmin}
          busy={busy}
          onTab={(tab) => setPage({ ...page, tab })}
          onClose={() => setPage(null)}
          onMove={() => startMove(selected)}
          onPatch={(body) => patch(selected, body)}
          onRemove={() => remove(selected)}
        />
      ) : null}

      {page?.type === 'build' ? (
        <BuildPage
          cell={page.cell}
          busy={busy}
          onClose={() => setPage(null)}
          onPick={(k) => pick(k, page.cell)}
          onTemplate={loadTemplate}
        />
      ) : null}
    </>
  );

  /** Ações básicas de um elemento: as completas ficam na tela de detalhes. */
  function objectPop(obj: WorldObj) {
    const k = worldKind(obj.kind);
    if (!k) return null;
    const open = (tab: 'info' | 'edit') => {
      setPage({ type: 'detail', id: obj.id, tab });
      setPop(null);
    };
    return (
      <>
        <div className="pop-title">{obj.label || k.name}</div>
        <div className="pop-sub">{k.minigame ? `Mini jogo: ${MINIGAME[k.minigame]}` : k.description}</div>
        <div className="pop-actions">
          <PopAction icon={<Info size={18} />} label="Info" onClick={() => open('info')} />
          {k.minigame ? (
            <PopAction
              icon={<Gamepad2 size={18} />}
              label="Jogar"
              disabled
              onClick={() => {}}
              hint="Em breve"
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

// ───────────────────────────── Popup ─────────────────────────────

/** Popup ancorado num ponto do mapa: fica acima do elemento, ou abaixo se não couber. */
function Popover({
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
  const W = 264;
  const vw = window.innerWidth;
  const below = y < 230;
  const left = Math.min(Math.max(x - W / 2, 8), vw - W - 8);
  const arrow = Math.min(Math.max(x - left, 18), W - 18);
  return (
    <div
      className={`pop ${below ? 'below' : ''}`}
      style={{ left, top: below ? y + 14 : y - 14, width: W }}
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

function PopAction({
  icon,
  label,
  onClick,
  disabled,
  primary,
  hint,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  hint?: string;
}) {
  return (
    <button
      className={`pop-action ${primary ? 'primary' : ''}`}
      disabled={disabled}
      onClick={onClick}
      title={hint}
    >
      {icon}
      <span>{label}</span>
      {hint ? <small>{hint}</small> : null}
    </button>
  );
}

// ───────────────────────────── Telas completas ─────────────────────────────

function PageShell({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="world-page" role="dialog" aria-label={title}>
      <header className="topbar">
        <button className="iconbtn" aria-label="Voltar ao mapa" onClick={onClose}>
          <ArrowLeft size={18} />
        </button>
        <div>
          <div className="t">{title}</div>
          {subtitle ? <div className="s">{subtitle}</div> : null}
        </div>
      </header>
      <main className="page">{children}</main>
    </div>
  );
}

const ORIENTATION = [
  'Frente para o sul',
  'Frente para o leste',
  'Frente para o norte',
  'Frente para o oeste',
];

function DetailPage({
  obj,
  tab,
  isAdmin,
  busy,
  onTab,
  onClose,
  onMove,
  onPatch,
  onRemove,
}: {
  obj: WorldObj;
  tab: 'info' | 'edit';
  isAdmin: boolean;
  busy: boolean;
  onTab: (t: 'info' | 'edit') => void;
  onClose: () => void;
  onMove: () => void;
  onPatch: (body: { rot?: number; label?: string }) => Promise<WorldObj | null>;
  onRemove: () => void;
}) {
  const k = worldKind(obj.kind)!;
  const [label, setLabel] = useState(obj.label ?? '');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const category = WORLD_CATEGORIES.find((c) => c.id === k.category)?.label;

  return (
    <PageShell title={obj.label || k.name} subtitle={category} onClose={onClose}>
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
          <Card>
            <div className="between">
              <div className="h" style={{ fontSize: 18 }}>
                {k.name}
              </div>
              {k.minigame ? <Pill tone="gold">Mini jogo</Pill> : null}
            </div>
            <p className="sm" style={{ marginTop: 6 }}>
              {k.description}
            </p>
          </Card>
          {k.minigame ? (
            <Card>
              <div className="row">
                <div className="ico g">
                  <Gamepad2 size={20} />
                </div>
                <div className="grow">
                  <div className="h" style={{ fontSize: 15 }}>
                    {MINIGAME[k.minigame]}
                  </div>
                  <div className="sm">Em breve: o mini jogo deste prédio está sendo desenhado.</div>
                </div>
              </div>
            </Card>
          ) : null}
          {obj.kind === 'lote' ? (
            <Card>
              <div className="row">
                <MapPin size={18} color="var(--gold)" />
                <span className="sm">
                  Terreno livre. Em breve cada cidadão vai encontrar o próprio lote (CNP) aqui.
                </span>
              </div>
            </Card>
          ) : null}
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
                <div className="h" style={{ fontSize: 15 }}>
                  Mover
                </div>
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
                <div className="h" style={{ fontSize: 15 }}>
                  Girar
                </div>
                <div className="sm">{ORIENTATION[obj.rot]}</div>
              </div>
            </button>
          </Card>
          <Card>
            {confirmRemove ? (
              <>
                <div className="h" style={{ fontSize: 15 }}>
                  Remover {obj.label || k.name}?
                </div>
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

function BuildPage({
  cell,
  busy,
  onClose,
  onPick,
  onTemplate,
}: {
  cell: Cell | null;
  busy: boolean;
  onClose: () => void;
  onPick: (kind: string) => void;
  onTemplate: () => void;
}) {
  const [category, setCategory] = useState<WorldCategory>('instituicao');
  return (
    <PageShell
      title="Construir"
      subtitle={cell ? `Lote ${cell.x},${cell.y}` : 'Escolha e toque no mapa'}
      onClose={onClose}
    >
      <div className="world-cats" role="tablist">
        {WORLD_CATEGORIES.map((c) => (
          <button key={c.id} role="tab" aria-selected={c.id === category} onClick={() => setCategory(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="world-grid">
        {WORLD_KINDS.filter((k) => k.category === category).map((k) => (
          <button key={k.kind} onClick={() => onPick(k.kind)}>
            <span className="nm">{k.name}</span>
            <span className="ds">{k.description}</span>
            <span className="sz">
              {k.w}×{k.h}
              {'minigame' in k ? ' · mini jogo' : ''}
              {'unique' in k ? ' · único' : ''}
            </span>
          </button>
        ))}
      </div>
      <Button variant="ghost" block disabled={busy} onClick={onTemplate}>
        Carregar bairro inicial
      </Button>
    </PageShell>
  );
}
