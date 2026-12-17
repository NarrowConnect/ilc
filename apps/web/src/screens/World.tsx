import {
  PLACEMENT_MESSAGES,
  placementProblem,
  WORLD_CATEGORIES,
  WORLD_KINDS,
  worldKind,
  type PlacementProblem,
  type WorldCategory,
} from '@nd/shared';
import { Hammer, Minus, Plus, RotateCcw, RotateCw, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { Button, Card, Pill, Sheet, Spinner, useToast } from '../ui';
import { WorldView, type Cell, type WorldObj } from '../world/scene';
import './World.css';

const MINIGAME: Record<string, string> = {
  despacho: 'Despacho de Processos',
  quiz: 'Quiz da Constituição',
  memoria: 'Memória dos Emblemas',
};

/** Ferramenta do editor: colocar um elemento novo ou mover um existente. */
type Tool =
  { mode: 'place'; kind: string; rot: number } | { mode: 'move'; obj: WorldObj; rot: number } | null;

export default function World() {
  const { me } = useSession();
  const isAdmin = me?.user.roles.includes('admin') ?? false;
  const toast = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewRef = useRef<WorldView | null>(null);
  const [objects, setObjects] = useState<WorldObj[] | null>(null);
  const [selected, setSelected] = useState<WorldObj | null>(null);
  const [editing, setEditing] = useState(false);
  const [category, setCategory] = useState<WorldCategory>('instituicao');
  const [tool, setTool] = useState<Tool>(null);
  const [cursor, setCursor] = useState<Cell | null>(null);
  const [busy, setBusy] = useState(false);
  const objectsRef = useRef<WorldObj[]>([]);
  objectsRef.current = objects ?? [];

  const fail = useCallback(
    (e: unknown) => toast(e instanceof ApiError ? e.message : 'Não foi possível salvar', 'danger'),
    [toast],
  );

  // Toque no mapa: o tratamento depende do modo (visitar, selecionar, colocar ou mover).
  const onTapRef = useRef<(c: Cell | null) => void>(() => {});
  onTapRef.current = (cell) => {
    if (!cell) {
      setSelected(null);
      return;
    }
    if (tool) {
      // Elementos de 1 lote (ruas, árvores, lotes) entram direto a cada toque, como um pincel.
      const k = tool.mode === 'place' ? worldKind(tool.kind) : null;
      if (tool.mode === 'place' && k && k.w === 1 && k.h === 1) void place(tool.kind, cell, tool.rot);
      else setCursor(cell);
      return;
    }
    setSelected(viewRef.current?.objectAt(cell) ?? null);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const view = new WorldView(canvas, { onTap: (c) => onTapRef.current(c) });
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
    viewRef.current?.setGrid(editing);
    if (!editing) {
      setTool(null);
      setCursor(null);
    }
  }, [editing]);

  useEffect(() => {
    viewRef.current?.setSelection(selected);
  }, [selected]);

  // Prévia do que vai ser colocado ou movido.
  const preview = useMemo(() => {
    if (!tool || !cursor) return null;
    const kind = tool.mode === 'place' ? tool.kind : tool.obj.kind;
    const p = { kind, x: cursor.x, y: cursor.y, rot: tool.rot };
    const others = (objects ?? []).filter((o) => tool.mode !== 'move' || o.id !== tool.obj.id);
    return { p, problem: placementProblem(p, others) as PlacementProblem | null };
  }, [tool, cursor, objects]);

  useEffect(() => {
    viewRef.current?.setGhost(preview?.p ?? null, !preview?.problem);
  }, [preview]);

  async function place(kind: string, cell: Cell, rot: number) {
    const problem = placementProblem({ kind, x: cell.x, y: cell.y, rot }, objectsRef.current);
    if (problem) {
      toast(PLACEMENT_MESSAGES[problem], 'danger');
      return;
    }
    try {
      const o = await api<WorldObj>('/admin/world/objects', { body: { kind, x: cell.x, y: cell.y, rot } });
      setObjects((cur) => [...(cur ?? []), o]);
    } catch (e) {
      fail(e);
    }
  }

  async function confirmTool() {
    if (!tool || !preview || preview.problem) return;
    setBusy(true);
    try {
      if (tool.mode === 'place') {
        await place(tool.kind, cursor!, tool.rot);
        if (worldKind(tool.kind)?.unique) setTool(null);
      } else {
        const o = await api<WorldObj>(`/admin/world/objects/${tool.obj.id}`, {
          method: 'PATCH',
          body: { x: preview.p.x, y: preview.p.y, rot: tool.rot },
        });
        setObjects((cur) => (cur ?? []).map((x) => (x.id === o.id ? o : x)));
        setTool(null);
        setSelected(o);
      }
      setCursor(null);
    } finally {
      setBusy(false);
    }
  }

  async function rotateSelected() {
    if (!selected) return;
    try {
      const o = await api<WorldObj>(`/admin/world/objects/${selected.id}`, {
        method: 'PATCH',
        body: { rot: (selected.rot + 1) % 4 },
      });
      setObjects((cur) => (cur ?? []).map((x) => (x.id === o.id ? o : x)));
      setSelected(o);
    } catch (e) {
      fail(e);
    }
  }

  async function renameSelected() {
    if (!selected) return;
    const label = window.prompt('Nome exibido (vazio usa o nome padrão)', selected.label ?? '');
    if (label === null) return;
    try {
      const o = await api<WorldObj>(`/admin/world/objects/${selected.id}`, {
        method: 'PATCH',
        body: { label },
      });
      setObjects((cur) => (cur ?? []).map((x) => (x.id === o.id ? o : x)));
      setSelected(o);
    } catch (e) {
      fail(e);
    }
  }

  async function removeSelected() {
    if (!selected) return;
    try {
      await api(`/admin/world/objects/${selected.id}`, { method: 'DELETE' });
      setObjects((cur) => (cur ?? []).filter((x) => x.id !== selected.id));
      setSelected(null);
    } catch (e) {
      fail(e);
    }
  }

  async function loadTemplate() {
    const replace = (objects?.length ?? 0) > 0;
    if (replace && !window.confirm('Substituir todo o mapa atual pelo bairro inicial?')) return;
    setBusy(true);
    try {
      await api('/admin/world/template', { body: { replace } });
      const r = await api<{ objects: WorldObj[] }>('/world');
      setObjects(r.objects);
      toast('Bairro inicial carregado', 'ok');
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  const selKind = selected ? worldKind(selected.kind) : null;
  const toolKind = tool ? worldKind(tool.mode === 'place' ? tool.kind : tool.obj.kind) : null;

  return (
    <>
      <TopBar
        title="Mundo"
        subtitle={editing ? 'Modo de construção' : 'Bairro piloto'}
        right={
          isAdmin ? (
            <button
              className={`iconbtn ${editing ? 'on' : ''}`}
              aria-label={editing ? 'Sair do modo de construção' : 'Modelar o mundo'}
              aria-pressed={editing}
              onClick={() => {
                setEditing((v) => !v);
                setSelected(null);
              }}
            >
              <Hammer size={18} />
            </button>
          ) : null
        }
      />
      <div className={`world ${editing ? 'editing' : ''}`}>
        <canvas ref={canvasRef} className="world-canvas" aria-label="Mapa do mundo" />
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
                  ? 'Comece pelo bairro inicial (centro cívico, ministérios, escola, museu, moradias e lotes) e ajuste no modo de construção.'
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

        <div className="world-zoom">
          <button className="iconbtn" aria-label="Aproximar" onClick={() => viewRef.current?.zoomBy(1.25)}>
            <Plus size={18} />
          </button>
          <button className="iconbtn" aria-label="Afastar" onClick={() => viewRef.current?.zoomBy(0.8)}>
            <Minus size={18} />
          </button>
          <button
            className="iconbtn"
            aria-label="Girar à esquerda"
            onClick={() => viewRef.current?.rotate(-1)}
          >
            <RotateCcw size={18} />
          </button>
          <button className="iconbtn" aria-label="Girar à direita" onClick={() => viewRef.current?.rotate(1)}>
            <RotateCw size={18} />
          </button>
        </div>

        {editing ? (
          <div className="world-panel">
            {tool ? (
              <div className="world-toolbar">
                <div className="grow">
                  <div className="h" style={{ fontSize: 15 }}>
                    {tool.mode === 'move' ? `Mover: ${toolKind?.name}` : toolKind?.name}
                  </div>
                  <div className="sm">
                    {preview?.problem
                      ? PLACEMENT_MESSAGES[preview.problem]
                      : toolKind && toolKind.w * toolKind.h === 1 && tool.mode === 'place'
                        ? 'Toque nos lotes para colocar'
                        : cursor
                          ? 'Confira a prévia e confirme'
                          : 'Toque no mapa para posicionar'}
                  </div>
                </div>
                <button
                  className="iconbtn"
                  aria-label="Girar peça"
                  onClick={() => setTool({ ...tool, rot: (tool.rot + 1) % 4 })}
                >
                  <RotateCw size={18} />
                </button>
                {cursor && !(tool.mode === 'place' && toolKind?.w === 1 && toolKind?.h === 1) ? (
                  <Button disabled={busy || !!preview?.problem} onClick={confirmTool}>
                    {tool.mode === 'move' ? 'Mover' : 'Colocar'}
                  </Button>
                ) : null}
                <button
                  className="iconbtn"
                  aria-label="Concluir"
                  onClick={() => {
                    setTool(null);
                    setCursor(null);
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            ) : selected && selKind ? (
              <div className="world-toolbar">
                <div className="grow">
                  <div className="h" style={{ fontSize: 15 }}>
                    {selected.label || selKind.name}
                  </div>
                  <div className="sm">
                    Lote {selected.x},{selected.y} · {selKind.w}×{selKind.h}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  onClick={() => setTool({ mode: 'move', obj: selected, rot: selected.rot })}
                >
                  Mover
                </Button>
                <button className="iconbtn" aria-label="Girar" onClick={rotateSelected}>
                  <RotateCw size={18} />
                </button>
                <button className="iconbtn" aria-label="Renomear" onClick={renameSelected}>
                  Aa
                </button>
                <button className="iconbtn danger" aria-label="Remover" onClick={removeSelected}>
                  <Trash2 size={18} />
                </button>
              </div>
            ) : null}
            <div className="world-cats" role="tablist">
              {WORLD_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  role="tab"
                  aria-selected={c.id === category}
                  onClick={() => setCategory(c.id)}
                >
                  {c.label}
                </button>
              ))}
              <button onClick={loadTemplate} disabled={busy}>
                Bairro inicial
              </button>
            </div>
            <div className="world-items">
              {WORLD_KINDS.filter((k) => k.category === category).map((k) => (
                <button
                  key={k.kind}
                  className={tool?.mode === 'place' && tool.kind === k.kind ? 'on' : ''}
                  onClick={() => {
                    setSelected(null);
                    setCursor(null);
                    setTool({ mode: 'place', kind: k.kind, rot: 0 });
                  }}
                >
                  <span className="nm">{k.name}</span>
                  <span className="sz">
                    {k.w}×{k.h}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <Sheet open={!editing && !!selected && !!selKind} onClose={() => setSelected(null)}>
        {selected && selKind ? (
          <>
            <div className="between">
              <div className="h" style={{ fontSize: 20 }}>
                {selected.label || selKind.name}
              </div>
              {selKind.minigame ? <Pill tone="gold">Mini jogo</Pill> : null}
            </div>
            <p className="sm" style={{ marginTop: 8 }}>
              {selKind.description}
            </p>
            {selKind.minigame ? (
              <Card>
                <div className="h" style={{ fontSize: 15 }}>
                  {MINIGAME[selKind.minigame]}
                </div>
                <div className="sm">Em breve: o mini jogo deste prédio está sendo desenhado.</div>
              </Card>
            ) : null}
            {selected.kind === 'lote' ? (
              <Card>
                <div className="sm">
                  Terreno livre. Em breve cada cidadão vai encontrar o próprio lote (CNP) no mapa.
                </div>
              </Card>
            ) : null}
          </>
        ) : null}
      </Sheet>
    </>
  );
}
