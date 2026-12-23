import {
  formatDuration,
  settingDef,
  validateSettingValue,
  type BuildLevel,
  type SettingUnit,
} from '@nd/shared';
import { ChevronRight, Copy, Download, Plus, Search, Trash2 } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../api';
import { money } from '../format';
import { exportSettings } from '../settings-export';
import { detectPlatform } from '../install';
import { TopBar } from '../shell';
import { Button, Card, Field, Pill, Sheet, Spinner, useToast } from '../ui';

/**
 * Configuração (admin): os parâmetros econômicos e de regra do jogo, guardados em `settings`.
 * Toda mudança pede motivo e vai para a auditoria com o valor anterior. O servidor valida de novo.
 */
interface SettingRow {
  key: string;
  value: unknown;
  description: string;
  status: 'aprovado' | 'ilustrativo' | 'pendente';
  ref: string;
  updatedAt: string;
}

const GROUP: Record<string, string> = {
  rewards: 'Recompensas',
  limits: 'Limites diários',
  economy: 'Economia',
  accelerators: 'Aceleradores',
  cnp: 'Terrenos e obras',
  prbc: 'Renda cidadã',
  citizen: 'Cidadania',
  bcd: 'Banco Central',
  academy: 'Academia',
  payroll: 'Salários',
  tax: 'Tributos',
  econ: 'Estabilidade',
  civic: 'Registro cívico',
  sarc: 'Responsabilização',
  srr: 'Recursos e reabilitação',
  merit: 'Mérito',
  auth: 'Acesso',
  push: 'Avisos no celular',
  events: 'Eventos da Democracia',
};
const ORDER = Object.keys(GROUP);
const groupOf = (key: string) => key.split('.')[0]!;

const STATUS_TONE = { aprovado: 'ok', ilustrativo: 'muted', pendente: 'warn' } as const;

/** Texto curto do valor, conforme a unidade. */
function show(row: SettingRow): string {
  const unit = settingDef(row.key)?.unit;
  const v = row.value;
  if (row.key === 'cnp.build_levels' && Array.isArray(v)) {
    return (v as BuildLevel[])
      .map((l) => `${l.name}: ${money(l.costCents)}, ${formatDuration(l.seconds)}`)
      .join('\n');
  }
  if (typeof v === 'number') {
    if (unit === 'money') return money(v);
    if (unit === 'seconds') return formatDuration(v);
    if (unit === 'bps') return `${(v / 100).toLocaleString('pt-BR')}%`;
    if (unit === 'pct') return `${v}%`;
    return v.toLocaleString('pt-BR');
  }
  if (typeof v === 'string') return v;
  return JSON.stringify(v);
}

/** Converte o que o admin digitou de volta para o valor guardado. */
function parseNumber(text: string, unit: SettingUnit | undefined): number {
  const n = Number(text.replace(/\./g, '').replace(',', '.').trim());
  if (!text.trim() || !Number.isFinite(n)) return NaN;
  if (unit === 'money') return Math.round(n * 100);
  if (unit === 'bps') return Math.round(n * 100);
  return n;
}
function toInput(v: number, unit: SettingUnit | undefined): string {
  if (unit === 'money' || unit === 'bps')
    return (v / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  return String(v);
}
const UNIT_HINT: Record<SettingUnit, string> = {
  money: 'Valor em Đ (use vírgula para centavos)',
  seconds: 'Em segundos',
  bps: 'Em porcentagem',
  pct: 'Em porcentagem (0 a 100)',
};

export function Settings() {
  const [rows, setRows] = useState<SettingRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<SettingRow | null>(null);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(() => {
    api<{ items: SettingRow[] }>('/admin/settings')
      .then((r) => setRows(r.items))
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = (rows ?? []).filter(
      (r) => !term || r.key.toLowerCase().includes(term) || r.description.toLowerCase().includes(term),
    );
    const by = new Map<string, SettingRow[]>();
    for (const r of list) by.set(groupOf(r.key), [...(by.get(groupOf(r.key)) ?? []), r]);
    return [...by.entries()].sort(([a], [b]) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
  }, [rows, q]);

  return (
    <>
      <TopBar
        title="Configuração"
        back
        right={
          <button
            className="iconbtn"
            aria-label="Exportar"
            disabled={!rows}
            onClick={() => setExporting(true)}
          >
            <Download size={22} />
          </button>
        }
      />
      <main className="page">
        <p className="sm">
          Valores <b>ilustrativos</b> ainda precisam de balanceamento; <b>pendentes</b> esperam decisão. Toda
          mudança pede motivo e fica na auditoria.
        </p>
        <label className="row" style={{ gap: 8 }}>
          <Search size={18} color="var(--muted)" />
          <input
            style={{ flex: 1, minWidth: 0 }}
            className="input"
            placeholder="Buscar parâmetro"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        {error ? <Card>{error}</Card> : null}
        {!rows && !error ? <Spinner /> : null}
        {groups.map(([g, items]) => (
          <section key={g}>
            <div className="sec">{GROUP[g] ?? g}</div>
            <Card className="list">
              {items.map((r) => (
                <button
                  key={r.key}
                  className="it"
                  style={{ width: '100%', textAlign: 'left' }}
                  onClick={() => setEditing(r)}
                >
                  <div className="grow" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    <div className="h">{r.description || r.key}</div>
                    <div className="sm" style={{ whiteSpace: 'pre-line' }}>
                      <span className="num" style={{ color: 'var(--text)' }}>
                        {show(r)}
                      </span>
                    </div>
                    <div className="sm" style={{ fontSize: 11, opacity: 0.7 }}>
                      {r.key}
                    </div>
                  </div>
                  <Pill tone={STATUS_TONE[r.status]}>{r.status}</Pill>
                  <ChevronRight size={18} color="var(--muted)" />
                </button>
              ))}
            </Card>
          </section>
        ))}
        {rows && !groups.length ? <Card>Nenhum parâmetro encontrado.</Card> : null}
      </main>
      <Sheet open={exporting} onClose={() => setExporting(false)} title="Exportar configurações">
        {rows ? <Export rows={rows} onDone={() => setExporting(false)} /> : null}
      </Sheet>
      <Sheet open={!!editing} onClose={() => setEditing(null)}>
        {editing ? (
          <Editor
            key={editing.key}
            row={editing}
            onDone={() => {
              setEditing(null);
              load();
            }}
          />
        ) : null}
      </Sheet>
    </>
  );
}

/** Leva os valores do servidor para um arquivo, para virarem o padrão do jogo. Só valores: nenhum dado de pessoa. */
function Export({ rows, onDone }: { rows: SettingRow[]; onDone: () => void }) {
  const toast = useToast();
  const data = useMemo(() => exportSettings(rows), [rows]);
  const text = JSON.stringify(data, null, 2);
  // A janela do app ignora downloads (doc 11, seção 9): lá, só copiar.
  const native = Capacitor.isNativePlatform();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast('Configurações copiadas', 'ok');
      onDone();
    } catch {
      toast('Não foi possível copiar', 'danger');
    }
  };
  const download = async () => {
    const file = new File([text], `configuracoes-${data.exportadoEm.slice(0, 10)}.json`, {
      type: 'application/json',
    });
    // No iPhone, o app da Tela de Início não baixa arquivos: abre o compartilhar.
    if (detectPlatform() === 'ios' && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {});
      return onDone();
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    onDone();
  };

  return (
    <div className="stack">
      <p className="sm" style={{ margin: 0 }}>
        {data.mudaram.length === 0
          ? `Os ${rows.length} valores estão iguais ao padrão do jogo.`
          : `${data.mudaram.length} de ${rows.length} valores estão diferentes do padrão do jogo.`}{' '}
        O arquivo leva todos, sem nenhum dado de pessoas.
      </p>
      {data.mudaram.length ? (
        <div className="list" style={{ maxHeight: '34dvh', overflowY: 'auto' }}>
          {data.mudaram.map((m) => (
            <div className="it" key={m.chave}>
              <span className="grow sm" style={{ overflowWrap: 'anywhere' }}>
                {m.descricao || m.chave}
              </span>
            </div>
          ))}
        </div>
      ) : null}
      {native ? null : (
        <Button block onClick={download}>
          <Download size={18} /> Baixar arquivo
        </Button>
      )}
      <Button block variant={native ? 'primary' : 'secondary'} onClick={copy}>
        <Copy size={18} /> Copiar tudo
      </Button>
    </div>
  );
}

function Editor({ row, onDone }: { row: SettingRow; onDone: () => void }) {
  const toast = useToast();
  const unit = settingDef(row.key)?.unit;
  const kind =
    row.key === 'cnp.build_levels'
      ? 'levels'
      : typeof row.value === 'number'
        ? 'number'
        : typeof row.value === 'string'
          ? 'text'
          : 'json';
  const [text, setText] = useState(() =>
    kind === 'number'
      ? toInput(row.value as number, unit)
      : kind === 'text'
        ? (row.value as string)
        : JSON.stringify(row.value, null, 2),
  );
  const [levels, setLevels] = useState<BuildLevel[]>(() =>
    kind === 'levels' ? (row.value as BuildLevel[]) : [],
  );
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  // Valor proposto + erro, calculados a cada tecla.
  const proposed = useMemo((): { value?: unknown; error: string | null } => {
    if (kind === 'number') return { value: parseNumber(text, unit), error: null };
    if (kind === 'text') return { value: text, error: null };
    if (kind === 'levels') return { value: levels.map((l, i) => ({ ...l, level: i + 1 })), error: null };
    try {
      return { value: JSON.parse(text) as unknown, error: null };
    } catch {
      return { error: 'JSON inválido' };
    }
  }, [kind, text, unit, levels]);
  const error =
    proposed.error ??
    (kind === 'number' && Number.isNaN(proposed.value) ? 'Número inválido' : null) ??
    validateSettingValue(row.key, proposed.value, row.value);
  const changed = JSON.stringify(proposed.value) !== JSON.stringify(row.value);
  const reasonOk = reason.trim().length >= 5;

  const save = async () => {
    setBusy(true);
    setServerError(null);
    try {
      await api(`/admin/settings/${encodeURIComponent(row.key)}`, {
        method: 'PATCH',
        body: { value: proposed.value, reason: reason.trim() },
      });
      toast('Parâmetro salvo', 'ok');
      onDone();
    } catch (e) {
      setServerError(e instanceof ApiError ? e.message : 'Não foi possível salvar');
    } finally {
      setBusy(false);
    }
  };

  const setLevel = (i: number, patch: Partial<BuildLevel>) =>
    setLevels((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  return (
    <div className="stack">
      <div>
        <div className="h" style={{ fontSize: 17 }}>
          {row.description || row.key}
        </div>
        <div className="sm">
          {row.key}
          {row.ref ? `, ref. ${row.ref}` : ''}
        </div>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <span className="sm">Atual:</span>
        <span className="num" style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere', minWidth: 0 }}>
          {show(row)}
        </span>
      </div>

      {kind === 'number' ? (
        <Field label={unit ? UNIT_HINT[unit] : 'Novo valor'}>
          <input
            className="input"
            inputMode="decimal"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
      ) : null}
      {kind === 'text' ? (
        <Field label="Novo valor">
          <input className="input" value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
      ) : null}
      {kind === 'json' ? (
        <Field label="Novo valor (JSON)">
          <textarea
            className="input"
            style={{ minHeight: 160, fontFamily: 'monospace', fontSize: 13 }}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
      ) : null}
      {kind === 'levels' ? (
        <div className="stack">
          {levels.map((l, i) => (
            <Card key={i}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <b>Nível {i + 1}</b>
                {levels.length > 1 && i === levels.length - 1 ? (
                  <button
                    className="iconbtn"
                    aria-label={`Remover nível ${i + 1}`}
                    onClick={() => setLevels((ls) => ls.slice(0, -1))}
                  >
                    <Trash2 size={16} />
                  </button>
                ) : null}
              </div>
              <Field label="Nome">
                <input
                  className="input"
                  value={l.name}
                  onChange={(e) => setLevel(i, { name: e.target.value })}
                />
              </Field>
              <div className="row" style={{ gap: 8 }}>
                <Field label="Custo (Đ)">
                  <input
                    className="input"
                    inputMode="decimal"
                    defaultValue={toInput(l.costCents, 'money')}
                    onChange={(e) => setLevel(i, { costCents: parseNumber(e.target.value, 'money') })}
                  />
                </Field>
                <Field label="Duração (horas)">
                  <input
                    className="input"
                    inputMode="decimal"
                    defaultValue={String(l.seconds / 3600).replace('.', ',')}
                    onChange={(e) =>
                      setLevel(i, { seconds: Math.round(parseNumber(e.target.value, undefined) * 3600) })
                    }
                  />
                </Field>
              </div>
              <Field label="Materiais (produto:quantidade, separados por vírgula)">
                <input
                  className="input"
                  placeholder="Ex.: tabua:100, aco:40"
                  defaultValue={Object.entries(l.materials ?? {})
                    .map(([k, v]) => `${k}:${v}`)
                    .join(', ')}
                  onChange={(e) => setLevel(i, { materials: parseMaterials(e.target.value) })}
                />
              </Field>
            </Card>
          ))}
          <Button
            variant="secondary"
            onClick={() =>
              setLevels((ls) => [
                ...ls,
                {
                  level: ls.length + 1,
                  name: `Nível ${ls.length + 1}`,
                  costCents: 0,
                  seconds: 3600,
                  materials: {},
                },
              ])
            }
          >
            <Plus size={16} /> Adicionar nível
          </Button>
        </div>
      ) : null}

      <Field label="Motivo da mudança (vai para a auditoria)">
        <input
          className="input"
          value={reason}
          placeholder="Ex.: balanceamento da semana 1"
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
      {error || serverError ? <div className="err">{serverError ?? error}</div> : null}
      <Button block disabled={busy || !!error || !changed || !reasonOk} onClick={save}>
        {busy ? 'Salvando…' : !changed ? 'Sem mudança' : !reasonOk ? 'Escreva o motivo' : 'Salvar'}
      </Button>
    </div>
  );
}

/** "tabua:100, aco:40" → { tabua: 100, aco: 40 }. Entradas inválidas ficam de fora; o servidor valida o produto. */
function parseMaterials(text: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const part of text.split(',')) {
    const [k, v] = part.split(':').map((x) => x.trim());
    const n = Number(v);
    if (k && Number.isInteger(n) && n > 0) out[k] = n;
  }
  return out;
}
