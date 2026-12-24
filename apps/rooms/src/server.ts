import { roomClientSchema, SPY_TICK_MS, type RoomClientMessage, type RoomGone } from '@nd/shared';
import { createServer } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { Rooms, type Link, type Person } from './rooms.js';

export const ROOMS_PATH = '/salas';
const MAX_BYTES = 2048;
/** Ritmo sustentado, com folga para o que a rede móvel segura e entrega de uma vez. */
const MAX_PER_SECOND = 20;
const MAX_BURST = 300;
/** Celular que não dá conta de receber: pula retratos em vez de acumular atraso. */
const MAX_WAITING = 2048;
/** Quantas conferências seguidas sem resposta até desligar: uma só é comum ao trocar de antena. */
const MAX_MISSED = 2;
const MAX_CONNECTIONS = 2000;
/** A entrada falhou aqui dentro (banco fora do ar ou de outra versão): tentar de novo é válido. */
export const CLOSE_LOGIN = 1011;
/** Encerramento definitivo: o celular não tenta de novo. Os demais códigos valem uma nova tentativa. */
export const CLOSE_FINAL = 4000;

export interface RoomsServerOptions {
  /** Troca o bilhete pela pessoa. Nulo: inválido, vencido ou já usado. */
  login: (ticket: string) => Promise<Person | null>;
  /** Tempo para a primeira mensagem chegar. */
  helloMs?: number;
  /** De quanto em quanto conferimos se o celular ainda está do outro lado. */
  pingMs?: number;
  rooms?: Rooms;
  /** Confere o que a entrada usa no banco. Recusa quando algo falta. */
  check?: () => Promise<unknown>;
}

export function createRoomsServer(opts: RoomsServerOptions) {
  const { login, check, helloMs = 5000, pingMs = 10_000, rooms = new Rooms() } = opts;
  const http = createServer((req, res) => {
    const send = (status: number, body: object) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (req.url !== '/health') return send(404, { code: 'NOT_FOUND' });
    // Sempre 200: o Docker não deve reiniciar as salas abertas por causa do banco.
    Promise.resolve(check?.())
      .then(() => true)
      .catch((e) => {
        console.error('[salas] banco não confere:', e instanceof Error ? e.message : 'erro');
        return false;
      })
      .then((db) => send(200, { status: 'ok', rooms: rooms.count, db }));
  });
  const wss = new WebSocketServer({ server: http, path: ROOMS_PATH, maxPayload: MAX_BYTES });
  const missed = new WeakMap<WebSocket, number>();

  wss.on('connection', (ws) => {
    ws.on('pong', () => missed.set(ws, 0));
    ws.on('error', () => ws.terminate());
    const link: Link = {
      send: (m) => {
        if (m.t === 'q' && ws.bufferedAmount > MAX_WAITING) return;
        if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m));
      },
      end: (why: RoomGone, message: string) => {
        link.send({ t: 'fim', why, message });
        ws.close(CLOSE_FINAL, why);
      },
    };
    if (wss.clients.size > MAX_CONNECTIONS) return link.end('lotado', 'Há gente demais agora. Tente depois.');

    let me: Person | null = null;
    let state: 'novo' | 'entrando' | 'dentro' = 'novo';
    let credit = MAX_BURST;
    let creditAt = Date.now();
    const hello = setTimeout(() => state === 'novo' && ws.terminate(), helloMs);

    const first = async (m: Extract<RoomClientMessage, { t: 'entrar' }>) => {
      state = 'entrando';
      clearTimeout(hello);
      const p = await login(m.ticket);
      // A conexão pode ter caído enquanto o banco respondia.
      if (ws.readyState !== ws.OPEN) return;
      if (!p) return link.end('bilhete', 'Não foi possível confirmar sua entrada. Tente de novo.');
      if (rooms.enter(p, link, m.code)) {
        me = p;
        state = 'dentro';
      }
    };

    ws.on('message', (data) => {
      missed.set(ws, 0);
      const now = Date.now();
      credit = Math.min(MAX_BURST, credit + ((now - creditAt) / 1000) * MAX_PER_SECOND);
      creditAt = now;
      if (--credit < 0) return link.end('abuso', 'Mensagens demais.');
      let raw: unknown;
      try {
        raw = JSON.parse(String(data));
      } catch {
        return ws.terminate();
      }
      const parsed = roomClientSchema.safeParse(raw);
      if (!parsed.success) {
        // Chave mal escrita é engano comum; o resto só vem de um cliente alterado.
        if (state === 'novo' && parsed.error.issues.every((i) => i.path[0] === 'code'))
          return link.end('sala', 'Sala não encontrada. Confira a chave.');
        return ws.terminate();
      }
      const m = parsed.data;
      if (m.t === 'entrar') {
        if (state !== 'novo') return ws.terminate();
        first(m).catch((e) => {
          console.error('[salas] entrada falhou:', e instanceof Error ? e.message : 'erro');
          ws.close(CLOSE_LOGIN, 'entrada');
        });
        return;
      }
      if (state === 'dentro' && me) rooms.handle(me.userId, link, m);
      else if (state === 'novo') ws.terminate();
    });
    ws.on('close', () => {
      clearTimeout(hello);
      if (me) rooms.dropped(me.userId, link);
    });
  });

  // Rede móvel cai sem avisar: quem não responde ao ping é desconectado.
  const ping = setInterval(() => {
    for (const ws of wss.clients) {
      const n = missed.get(ws) ?? 0;
      if (n >= MAX_MISSED) ws.terminate();
      else {
        missed.set(ws, n + 1);
        ws.ping();
      }
    }
  }, pingMs);
  const sweep = setInterval(() => rooms.sweep(), 1000);
  let last = performance.now();
  const tick = setInterval(() => {
    const now = performance.now();
    // Uma pausa longa do processo não vira um salto dos bonecos.
    rooms.tick(Math.min(0.25, (now - last) / 1000));
    last = now;
  }, SPY_TICK_MS);

  return {
    http,
    rooms,
    listen: (port: number, host: string) =>
      new Promise<number>((done, fail) => {
        http.once('error', fail);
        http.listen(port, host, () => done((http.address() as { port: number }).port));
      }),
    async close() {
      clearInterval(ping);
      clearInterval(sweep);
      clearInterval(tick);
      rooms.closing();
      for (const ws of wss.clients) ws.close(1012);
      wss.close();
      setTimeout(() => wss.clients.forEach((ws) => ws.terminate()), 1000).unref();
      await new Promise<void>((done) => http.close(() => done()));
    },
  };
}
