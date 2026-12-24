import {
  SPY_RULES,
  type RoomClientMessage,
  type RoomGone,
  type RoomServerMessage,
  type SpyFrame,
  type SpyTalk,
  type SpyView,
} from '@nd/shared';
import { ApiError } from '../api';
import { setPing, spyLog } from './debug';

export type RoomState = Extract<RoomServerMessage, { t: 'sala' }>;
export interface RoomEvents {
  onRoom: (r: RoomState) => void;
  onFrame: (f: SpyFrame) => void;
  onView: (v: SpyView) => void;
  onTalk: (t: SpyTalk) => void;
  /** Recado do servidor só para mim. */
  onNotice: (message: string, ok: boolean) => void;
  /** A conexão caiu e estamos tentando voltar. */
  onLost: () => void;
  /** Acabou: não adianta tentar de novo. */
  onEnd: (why: RoomGone | 'rede', message: string, detail?: string) => void;
}

/** Um pouco mais que o prazo do servidor para voltar ao mesmo lugar. */
const GIVE_UP_MS = 60_000;
const FINAL = 4000;
/** De quanto em quanto confere se a conexão está viva, e quanto silêncio aceita antes de trocá-la. */
const PING_MS = 2000;
const SILENCE_MS = 6000;
/** Prazo para o bilhete chegar e para a sala responder. Rede ruim pendura as duas coisas. */
const OPEN_MS = 8000;
/** Uma ação feita na queda ainda vale por este tempo. */
const KEEP_MS = 25_000;
/** O servidor não aceita a tarefa antes disto (`SPY_RULES.taskMinMs`), contado de quando ela foi aberta. */
const TASK_GAP_MS = SPY_RULES.taskMinMs + 300;
type Sent = Exclude<RoomClientMessage, { t: 'entrar' }>;
/** Podem chegar duas vezes sem mudar o resultado: por isso são reenviadas depois da queda. */
const AGAIN = new Set<Sent['t']>(['feita', 'tarefa', 'voto', 'pronto']);
/** O serviço respondeu, mas não conseguiu conferir a entrada no banco (`CLOSE_LOGIN`). */
const LOGIN = 1011;
/** Tentativas para entrar pela primeira vez, antes de dizer o que houve. */
const FIRST_TRIES = 3;

/** Depois das tentativas, descobre qual ligação está quebrada em vez de culpar a internet da pessoa. */
async function explainFailure(code: number): Promise<{ message: string; detail?: string }> {
  if (!navigator.onLine) return { message: 'Você está sem internet. Conecte e tente de novo.' };
  const message = 'As salas estão com defeito agora. A culpa não é da sua internet.';
  try {
    const r = await fetch('/salas/saude', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    const body = r.ok
      ? ((await r.json().catch(() => null)) as { status?: string; db?: boolean } | null)
      : null;
    spyLog(`Saúde das salas: ${r.status} ${JSON.stringify(body)}`);
    if (body?.status !== 'ok')
      return {
        message,
        detail: `O site não alcança o serviço de salas (resposta ${r.status}). No Easypanel, abra o serviço ilc, confira a variável ROOMS_UPSTREAM e reimplante.`,
      };
    if (body.db === false || code === LOGIN)
      return {
        message,
        detail:
          'O serviço de salas está no ar, mas falhou ao ler o banco. Reimplante a ilc-api, que atualiza o banco, e depois a ilc-salas. O motivo aparece no log da ilc-salas.',
      };
    return {
      message: 'As salas estão no ar, mas a conexão foi recusada no caminho. Tente em outra rede.',
      detail: `O site alcança as salas, mas a conexão aberta (WebSocket) caiu com o código ${code}. Confira se o proxy do domínio aceita WebSocket.`,
    };
  } catch {
    return { message: 'Não foi possível conectar. Confira a internet e tente de novo.' };
  }
}

/** Conexão com o serviço de salas (doc 39). Cai e volta sozinha, sempre com um bilhete novo. */
export function connectRoom(
  code: string | undefined,
  /** Quem pede o bilhete: a conta do cidadão ou o link de teste. */
  ticketFor: () => Promise<{ ticket: string }>,
  on: RoomEvents,
) {
  let ws: WebSocket | null = null;
  let room = code;
  let done = false;
  let lostAt = 0;
  let wait = 300;
  let entered = false;
  /** Tentativas de criar sala. */
  let tries = 0;
  let lastClose = 0;
  let dropUntil = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const pings = new Map<number, number>();
  let pingNo = 0;
  /** Última vez que algo chegou do servidor. */
  let heardAt = 0;
  /** Cada tentativa tem um número: a resposta de uma antiga não atrapalha a atual. */
  let attempt = 0;
  let guard: ReturnType<typeof setTimeout> | undefined;
  /** Ações recentes que talvez não tenham chegado. */
  let recent: { m: Sent; at: number }[] = [];
  let resend: ReturnType<typeof setTimeout>[] = [];
  /** Quando cada tarefa foi reaberta depois de uma queda. */
  const reopened = new Map<string, number>();

  const finish = (why: RoomGone | 'rede', message: string, detail?: string) => {
    if (done) return;
    spyLog(`Fim (${why}): ${detail ?? message}`);
    stop();
    on.onEnd(why, message, detail);
  };
  const giveUp = () => void explainFailure(lastClose).then((r) => finish('rede', r.message, r.detail));
  const retry = () => {
    if (done) return;
    // Sem ter entrado ainda não há lugar para recuperar: poucas tentativas e uma explicação.
    if (!room) {
      if (++tries >= FIRST_TRIES) return giveUp();
      clearTimeout(timer);
      timer = setTimeout(() => void open(), wait);
      wait *= 2;
      return;
    }
    if (lostAt && Date.now() - lostAt > GIVE_UP_MS) return giveUp();
    if (!lostAt) {
      lostAt = Date.now();
      setPing(null);
      spyLog('Conexão perdida');
      on.onLost();
    }
    clearTimeout(timer);
    timer = setTimeout(() => void open(), wait);
    wait = Math.min(wait * 2, 5000);
  };

  /** Larga a conexão atual e tenta outra, sem esperar o sistema notar que ela morreu. */
  const replace = (why: string) => {
    if (done) return;
    spyLog(why);
    const old = ws;
    ws = null;
    old?.close();
    retry();
  };

  const raw = (m: Sent) => {
    if (ws?.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(m));
    return true;
  };
  /** De volta à sala: refaz, na ordem, o que pode ter se perdido na queda. */
  const replay = () => {
    const list = recent.filter((r) => Date.now() - r.at < KEEP_MS);
    recent = list;
    resend.forEach(clearTimeout);
    resend = [];
    const opened = new Set(list.map((r) => (r.m.t === 'tarefa' ? r.m.id : '')));
    for (const { m } of list) {
      // Tarefa reaberta agora: o servidor conta o tempo mínimo de novo.
      if (m.t === 'tarefa') reopened.set(m.id, Date.now());
      if (m.t === 'feita' && opened.has(m.id)) resend.push(setTimeout(() => raw(m), TASK_GAP_MS));
      else raw(m);
    }
    if (list.length) spyLog(`Reenviadas: ${list.map((r) => r.m.t).join(', ')}`);
  };

  async function open() {
    const mine = ++attempt;
    clearTimeout(guard);
    guard = setTimeout(() => {
      if (mine !== attempt || done) return;
      attempt++;
      replace('A conexão demorou demais');
    }, OPEN_MS);
    let ticket: string;
    try {
      ({ ticket } = await ticketFor());
    } catch (e) {
      if (mine !== attempt || done) return;
      clearTimeout(guard);
      // Recusa da API é resposta; sem resposta é queda de rede.
      if (e instanceof ApiError && e.status < 500 && e.status !== 429) return finish('rede', e.message);
      if (e instanceof ApiError && !room) return finish('rede', e.message);
      return retry();
    }
    if (mine !== attempt || done) return;
    const before = ws;
    const sock = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/salas`);
    ws = sock;
    before?.close();
    sock.onopen = () => sock.send(JSON.stringify({ t: 'entrar', ticket, code: room }));
    sock.onmessage = (e) => {
      if (done || ws !== sock) return;
      const m = JSON.parse(String(e.data)) as RoomServerMessage;
      heardAt = performance.now();
      if (m.t === 'q') on.onFrame(m);
      else if (m.t === 'jogo') on.onView(m);
      else if (m.t === 'fala') on.onTalk(m);
      else if (m.t === 'aviso') on.onNotice(m.message, !!m.ok);
      else if (m.t === 'sala') {
        if (!entered || lostAt) spyLog(`${lostAt ? 'Voltou à' : 'Entrou na'} sala, lugar ${m.you}`);
        const back = lostAt > 0;
        entered = true;
        room = m.code;
        lostAt = 0;
        wait = 300;
        clearTimeout(guard);
        on.onRoom(m);
        if (back) replay();
      } else if (m.t === 'eco') {
        const at = pings.get(m.n);
        pings.delete(m.n);
        if (at !== undefined) setPing(Math.round(performance.now() - at));
      } else if (m.t === 'fim') {
        // O bilhete venceu no caminho, por lentidão: com o lugar guardado, pede outro.
        if (m.why === 'bilhete' && room && entered) replace('O bilhete venceu no caminho');
        else finish(m.why, m.message);
      } else if (m.t === 'reinicio') spyLog('O servidor vai reiniciar');
    };
    sock.onclose = (e) => {
      if (ws !== sock || done || e.code === FINAL) return;
      clearTimeout(guard);
      lastClose = e.code;
      spyLog(`Conexão fechada, código ${e.code}`);
      retry();
    };
  }

  /** O celular congela as conexões em segundo plano: ao voltar, não espera a próxima tentativa. */
  const wake = () => {
    if (document.visibilityState !== 'visible' || done || !room || Date.now() < dropUntil) return;
    if (!lostAt) return check();
    clearTimeout(timer);
    wait = 300;
    timer = setTimeout(() => void open(), 0);
  };
  const ping = () => {
    if (ws?.readyState !== WebSocket.OPEN || !entered) return;
    for (const [n, at] of pings) if (performance.now() - at > SILENCE_MS) pings.delete(n);
    pings.set(++pingNo, performance.now());
    raw({ t: 'eco', n: pingNo });
  };
  /** Trocou de rede ou voltou ao app: pergunta já, e troca a conexão se não vier resposta logo. */
  let quick: ReturnType<typeof setTimeout> | undefined;
  const check = () => {
    const asked = performance.now();
    ping();
    clearTimeout(quick);
    quick = setTimeout(() => {
      if (!done && !lostAt && heardAt < asked) replace('Sem resposta depois de trocar de rede');
    }, 2500);
  };
  const beat = setInterval(() => {
    // Congelado em segundo plano, o silêncio é do aparelho; `wake` cuida da volta.
    if (done || lostAt || !entered || document.visibilityState !== 'visible') return;
    if (performance.now() - heardAt > SILENCE_MS) replace('Conexão muda');
    else ping();
  }, PING_MS);
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', wake);

  /** Larga a conexão sem sair da sala: o lugar fica guardado pelo prazo do servidor. */
  function stop() {
    done = true;
    [timer, guard, quick, ...resend].forEach(clearTimeout);
    clearInterval(beat);
    document.removeEventListener('visibilitychange', wake);
    window.removeEventListener('online', wake);
    ws?.close();
  }

  const send = (m: Sent) => {
    if (AGAIN.has(m.t)) {
      const same = (o: Sent) => o.t === m.t && ('id' in o && 'id' in m ? o.id === m.id : true);
      recent = [...recent.filter((r) => !same(r.m)), { m, at: Date.now() }].slice(-8);
    }
    const early = m.t === 'feita' ? (reopened.get(m.id) ?? 0) + TASK_GAP_MS - Date.now() : 0;
    if (early > 0) resend.push(setTimeout(() => raw(m), early));
    else raw(m);
  };
  void open();
  return {
    send,
    /** Painel de teste: derruba a conexão e só tenta voltar depois de `ms`. */
    drop(ms: number) {
      if (done || lostAt || !room) return;
      spyLog(`Queda simulada de ${ms / 1000} segundos`);
      const old = ws;
      ws = null;
      old?.close();
      lostAt = Date.now();
      dropUntil = lostAt + ms;
      setPing(null);
      on.onLost();
      timer = setTimeout(() => void open(), ms);
    },
    /** Pega um bilhete novo sem sair do lugar, para o servidor reler a aparência. */
    refresh() {
      if (!done && !lostAt && room) void open();
    },
    stop,
  };
}
export type RoomConnection = ReturnType<typeof connectRoom>;
