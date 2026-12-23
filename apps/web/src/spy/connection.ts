import type { RoomClientMessage, RoomGone, RoomServerMessage, SpyFrame, SpyTalk, SpyView } from '@nd/shared';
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
  onEnd: (why: RoomGone | 'rede', message: string) => void;
}

/** Um pouco mais que o prazo do servidor para voltar ao mesmo lugar. */
const GIVE_UP_MS = 60_000;
const FINAL = 4000;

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
  let wait = 500;
  let entered = false;
  let dropUntil = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const pings = new Map<number, number>();
  let pingNo = 0;

  const finish = (why: RoomGone | 'rede', message: string) => {
    if (done) return;
    spyLog(`Fim (${why}): ${message}`);
    stop();
    on.onEnd(why, message);
  };
  const retry = () => {
    if (done) return;
    // Sem ter entrado ainda não há lugar para recuperar.
    if (!room || (lostAt && Date.now() - lostAt > GIVE_UP_MS))
      return finish('rede', 'Não foi possível conectar. Confira a internet e tente de novo.');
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

  async function open() {
    let ticket: string;
    try {
      ({ ticket } = await ticketFor());
    } catch (e) {
      // Recusa da API é resposta; sem resposta é queda de rede.
      if (e instanceof ApiError && e.status < 500 && e.status !== 429) return finish('rede', e.message);
      if (e instanceof ApiError && !room) return finish('rede', e.message);
      return retry();
    }
    if (done) return;
    const sock = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/salas`);
    ws = sock;
    sock.onopen = () => sock.send(JSON.stringify({ t: 'entrar', ticket, code: room }));
    sock.onmessage = (e) => {
      if (done || ws !== sock) return;
      const m = JSON.parse(String(e.data)) as RoomServerMessage;
      if (m.t === 'q') on.onFrame(m);
      else if (m.t === 'jogo') on.onView(m);
      else if (m.t === 'fala') on.onTalk(m);
      else if (m.t === 'aviso') on.onNotice(m.message, !!m.ok);
      else if (m.t === 'sala') {
        if (!entered || lostAt) spyLog(`${lostAt ? 'Voltou à' : 'Entrou na'} sala, lugar ${m.you}`);
        entered = true;
        room = m.code;
        lostAt = 0;
        wait = 500;
        on.onRoom(m);
      } else if (m.t === 'eco') {
        const at = pings.get(m.n);
        pings.delete(m.n);
        if (at !== undefined) setPing(Math.round(performance.now() - at));
      } else if (m.t === 'fim') finish(m.why, m.message);
      else if (m.t === 'reinicio') spyLog('O servidor vai reiniciar');
    };
    sock.onclose = (e) => {
      if (ws !== sock || done || e.code === FINAL) return;
      spyLog(`Conexão fechada, código ${e.code}`);
      retry();
    };
  }

  /** O celular congela as conexões em segundo plano: ao voltar, não espera a próxima tentativa. */
  const wake = () => {
    if (document.visibilityState !== 'visible' || done || !lostAt || Date.now() < dropUntil) return;
    clearTimeout(timer);
    wait = 500;
    timer = setTimeout(() => void open(), 0);
  };
  document.addEventListener('visibilitychange', wake);

  /** Larga a conexão sem sair da sala: o lugar fica guardado pelo prazo do servidor. */
  function stop() {
    done = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', wake);
    ws?.close();
  }

  const send = (m: Exclude<RoomClientMessage, { t: 'entrar' }>) => {
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
  };
  void open();
  return {
    send,
    /** Painel de teste: mede o tempo de ida e volta. */
    ping() {
      if (ws?.readyState !== WebSocket.OPEN) return;
      pings.clear();
      pings.set(++pingNo, performance.now());
      send({ t: 'eco', n: pingNo });
    },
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
