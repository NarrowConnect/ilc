import type { RoomClientMessage, RoomGone, RoomServerMessage } from '@nd/shared';
import { api, ApiError } from '../api';

export type RoomState = Extract<RoomServerMessage, { t: 'sala' }>;
export interface RoomEvents {
  onRoom: (r: RoomState) => void;
  /** A conexão caiu e estamos tentando voltar. */
  onLost: () => void;
  /** Acabou: não adianta tentar de novo. */
  onEnd: (why: RoomGone | 'rede', message: string) => void;
}

/** Um pouco mais que o prazo do servidor para voltar ao mesmo lugar. */
const GIVE_UP_MS = 60_000;
const FINAL = 4000;

/** Conexão com o serviço de salas (doc 39). Cai e volta sozinha, sempre com um bilhete novo. */
export function connectRoom(code: string | undefined, on: RoomEvents) {
  let ws: WebSocket | null = null;
  let room = code;
  let done = false;
  let lostAt = 0;
  let wait = 500;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const finish = (why: RoomGone | 'rede', message: string) => {
    if (done) return;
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
      on.onLost();
    }
    clearTimeout(timer);
    timer = setTimeout(() => void open(), wait);
    wait = Math.min(wait * 2, 5000);
  };

  async function open() {
    let ticket: string;
    try {
      ({ ticket } = await api<{ ticket: string }>('/spy/ticket', { body: {} }));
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
      if (m.t === 'sala') {
        room = m.code;
        lostAt = 0;
        wait = 500;
        on.onRoom(m);
      } else if (m.t === 'fim') finish(m.why, m.message);
    };
    sock.onclose = (e) => {
      if (ws === sock && e.code !== FINAL) retry();
    };
  }

  /** O celular congela as conexões em segundo plano: ao voltar, não espera a próxima tentativa. */
  const wake = () => {
    if (document.visibilityState !== 'visible' || done || !lostAt) return;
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

  void open();
  return {
    send(m: Exclude<RoomClientMessage, { t: 'entrar' }>) {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
    },
    stop,
  };
}
export type RoomConnection = ReturnType<typeof connectRoom>;
