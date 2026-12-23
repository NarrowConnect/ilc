import {
  ROOM_CODE_ALPHABET,
  ROOM_CODE_SIZE,
  ROOM_EMPTY_MS,
  ROOM_GRACE_MS,
  ROOM_MAX_PLAYERS,
  type RoomClientMessage,
  type RoomGone,
  startBlock,
  type RoomPlayer,
  type RoomServerMessage,
  type SpyMatchRecord,
  type SpyPrize,
} from '@nd/shared';
import { randomInt } from 'node:crypto';
import { Match } from './match.js';

/** Uma conexão, sem saber de WebSocket: os testes usam uma de mentira. */
export interface Link {
  send(m: RoomServerMessage): void;
  /** Encerra sem o celular tentar de novo. */
  end(why: RoomGone, message: string): void;
}
export interface Person {
  userId: string;
  nickname: string;
  /** Entrou por um link de teste. */
  test?: boolean;
  /** Pode usar as ferramentas de teste. */
  tools?: boolean;
}
interface Member extends Person {
  /** Jogador de teste: ocupa um lugar, sempre pronto, sem ninguém do outro lado. */
  bot?: boolean;
  seat: number;
  ready: boolean;
  link: Link | null;
  /** Quando a conexão caiu. */
  goneAt: number;
}
interface Room {
  code: string;
  host: string;
  size: number;
  members: Map<string, Member>;
  /** Retirados por quem criou a sala: não voltam com a mesma chave. */
  banned: Set<string>;
  emptyAt: number;
  /** A ronda em andamento. Nula na sala de espera. */
  match: Match | null;
  /** Partidas desta sala já enviadas para gravar. */
  settled: Set<string>;
}

const MAX_ROOMS = 300;
const TRIES = 10;
const TRIES_MS = 10 * 60_000;

/** Todas as salas deste processo, na memória. Reiniciar o serviço fecha as salas (doc 39, seção 5). */
export class Rooms {
  private rooms = new Map<string, Room>();
  /** Cada pessoa está em no máximo uma sala. */
  private where = new Map<string, string>();
  private bots = 0;
  private wrong = new Map<string, number[]>();

  constructor(
    private now: () => number = Date.now,
    /** Grava a partida e devolve o prêmio de cada cidadão. */
    private settle?: (r: SpyMatchRecord) => Promise<Map<string, SpyPrize>>,
  ) {}

  get count() {
    return this.rooms.size;
  }

  /** Cria (sem `code`) ou entra. Quem já está na sala volta ao mesmo lugar. */
  enter(p: Person, link: Link, code?: string): boolean {
    if (!code) {
      if (this.rooms.size >= MAX_ROOMS) {
        link.end('lotado', 'Há salas demais abertas agora. Tente daqui a pouco.');
        return false;
      }
      this.quit(p.userId)?.end('outro_aparelho', 'Você abriu outra sala.');
      const room: Room = {
        code: this.newCode(),
        host: p.userId,
        size: ROOM_MAX_PLAYERS,
        members: new Map(),
        banned: new Set(),
        emptyAt: 0,
        match: null,
        settled: new Set(),
      };
      this.rooms.set(room.code, room);
      this.seat(room, p, link);
      return true;
    }
    const tries = (this.wrong.get(p.userId) ?? []).filter((t) => this.now() - t < TRIES_MS);
    if (tries.length >= TRIES) {
      link.end('tentativas', 'Muitas chaves erradas. Espere alguns minutos.');
      return false;
    }
    const room = this.rooms.get(code);
    // A mesma resposta para sala que não existe e para quem foi retirado.
    if (!room || room.banned.has(p.userId)) {
      this.wrong.set(p.userId, [...tries, this.now()]);
      link.end('sala', 'Sala não encontrada. Confira a chave.');
      return false;
    }
    const back = room.members.get(p.userId);
    if (back) {
      const old = back.link;
      back.link = link;
      back.nickname = p.nickname;
      back.tools = p.tools;
      old?.end('outro_aparelho', 'Você entrou nesta sala por outro aparelho.');
      this.tell(room);
      if (room.match) link.send(room.match.view(p.userId, this.now()));
      return true;
    }
    if (room.match) {
      link.end('andamento', 'A partida já começou. Entre quando ela acabar.');
      return false;
    }
    if (room.members.size >= room.size) {
      link.end('cheia', 'A sala está cheia.');
      return false;
    }
    this.quit(p.userId)?.end('outro_aparelho', 'Você entrou em outra sala.');
    this.seat(room, p, link);
    return true;
  }

  handle(userId: string, link: Link, m: Exclude<RoomClientMessage, { t: 'entrar' }>) {
    const room = this.roomOf(userId);
    const me = room?.members.get(userId);
    // Mensagem atrasada de uma conexão já trocada por outra.
    if (!room || !me || me.link !== link) return;
    if (m.t === 'sair') {
      this.quit(userId);
      link.end('saiu', 'Você saiu da sala.');
      return;
    }
    if (m.t === 'eco') {
      link.send({ t: 'eco', n: m.n });
      return;
    }
    if (m.t === 'robo') {
      if (!me.tools || room.match || room.members.size >= room.size) return;
      const n = ++this.bots;
      this.seat(room, { userId: `robo:${n}`, nickname: `Teste ${n}`, test: true }, null, true);
      return;
    }
    if (
      m.t === 'tarefa' ||
      m.t === 'feita' ||
      m.t === 'prender' ||
      m.t === 'avisar' ||
      m.t === 'sino' ||
      m.t === 'voto' ||
      m.t === 'fala'
    ) {
      room.match?.act(userId, m, this.now());
      this.share(room);
      return;
    }
    if (m.t === 'andar') {
      room.match?.steer(userId, m.x, m.y, this.now());
      return;
    }
    if (m.t === 'pronto') me.ready = m.on;
    else {
      if (room.host !== userId) return;
      if (m.t === 'regras') {
        if (m.size < room.members.size) return;
        room.size = m.size;
      } else if (m.t === 'comecar') {
        if (room.match || startBlock(this.list(room), me.seat)) return;
        room.match = new Match([...room.members.values()], this.now());
        this.tell(room);
        this.share(room);
        return;
      } else if (m.t === 'encerrar') {
        if (!room.match) return;
        this.toLobby(room);
        return;
      } else {
        const out = [...room.members.values()].find((x) => x.seat === m.seat);
        if (!out || out.userId === userId) return;
        if (!out.bot) room.banned.add(out.userId);
        this.leave(out.userId);
        out.link?.end('retirado', 'Quem criou a sala retirou você.');
        return;
      }
    }
    this.tell(room);
  }

  /** A conexão caiu: o lugar fica guardado por um tempo. */
  dropped(userId: string, link: Link) {
    const room = this.roomOf(userId);
    const me = room?.members.get(userId);
    if (!room || !me || me.link !== link) return;
    me.link = null;
    me.goneAt = this.now();
    room.match?.steer(userId, 0, 0, me.goneAt);
    this.tell(room);
  }

  /** Anda todas as rondas e manda a cada pessoa o que ela enxerga. */
  tick(seconds: number) {
    const now = this.now();
    for (const room of this.rooms.values()) {
      if (!room.match) continue;
      room.match.tick(seconds, now);
      this.share(room);
      if (room.match.finished(now)) {
        this.toLobby(room);
        continue;
      }
      for (const m of room.members.values()) {
        const f = m.link && room.match.frame(m.userId);
        if (f) m.link!.send(f);
      }
    }
  }

  private toLobby(room: Room) {
    room.match = null;
    for (const x of room.members.values()) x.ready = !!x.bot;
    this.tell(room);
  }

  /** Leva a cada um o que mudou na partida e, no fim, manda gravar e premiar. */
  private share(room: Room) {
    const match = room.match;
    if (!match) return;
    for (const talk of match.talks.splice(0))
      for (const m of room.members.values()) if (match.hears(m.userId, talk)) m.link?.send(talk);
    if (!match.dirty) return;
    match.dirty = false;
    for (const m of room.members.values()) m.link?.send(match.view(m.userId, this.now()));
    if (match.over && !room.settled.has(match.id)) {
      room.settled.add(match.id);
      const r = match.record()!;
      const give = (prizes: Map<string, SpyPrize>) => {
        match.prizes = prizes;
        match.dirty = true;
      };
      if (r.test) {
        const none: SpyPrize = { accelerators: 0, cents: 0, note: 'teste' };
        give(new Map([...room.members.keys()].map((id) => [id, none])));
      }
      void this.settle?.(r).then(
        (prizes) => (r.test ? undefined : give(prizes)),
        () => {
          const none: SpyPrize = { accelerators: 0, cents: 0, note: 'falha' };
          give(new Map([...room.members.keys()].map((id) => [id, none])));
        },
      );
    }
  }

  /** De tempos em tempos: solta os lugares de quem não voltou e fecha salas vazias. */
  sweep() {
    const now = this.now();
    for (const room of [...this.rooms.values()]) {
      for (const m of [...room.members.values()])
        if (!m.bot && !m.link && now - m.goneAt >= ROOM_GRACE_MS) this.leave(m.userId);
      if (!room.members.size && now - room.emptyAt >= ROOM_EMPTY_MS) this.rooms.delete(room.code);
    }
    for (const [id, times] of this.wrong) if (times.every((t) => now - t >= TRIES_MS)) this.wrong.delete(id);
  }

  /** Avisa todos de que o serviço vai reiniciar. */
  closing() {
    for (const r of this.rooms.values()) for (const m of r.members.values()) m.link?.send({ t: 'reinicio' });
  }

  private roomOf(userId: string) {
    return this.rooms.get(this.where.get(userId) ?? '');
  }

  private seat(room: Room, p: Person, link: Link | null, bot = false) {
    const taken = new Set([...room.members.values()].map((m) => m.seat));
    let seat = 1;
    while (taken.has(seat)) seat++;
    // Sala que tinha esvaziado: quem chega assume.
    if (!room.members.size) room.host = p.userId;
    room.members.set(p.userId, { ...p, seat, ready: bot, link, goneAt: 0, bot });
    this.where.set(p.userId, room.code);
    this.tell(room);
  }

  /** Saída por vontade própria: a sala que fica vazia se fecha na hora. Devolve a conexão que a pessoa tinha. */
  private quit(userId: string): Link | null {
    const room = this.roomOf(userId);
    const link = room?.members.get(userId)?.link ?? null;
    this.leave(userId);
    if (room && !room.members.size) this.rooms.delete(room.code);
    return link;
  }

  private leave(userId: string) {
    const room = this.roomOf(userId);
    this.where.delete(userId);
    if (!room?.members.delete(userId)) return;
    room.match?.remove(userId, this.now());
    // Jogadores de teste não seguram a sala aberta.
    if ([...room.members.values()].every((m) => m.bot)) {
      for (const m of room.members.values()) this.where.delete(m.userId);
      room.members.clear();
    }
    if (!room.members.size) {
      room.emptyAt = this.now();
      room.match = null;
      return;
    }
    if (room.host === userId) {
      const rest = [...room.members.values()].filter((m) => !m.bot);
      room.host = (rest.find((m) => m.link) ?? rest[0]!).userId;
    }
    this.tell(room);
  }

  private list(room: Room): RoomPlayer[] {
    return [...room.members.values()]
      .sort((a, b) => a.seat - b.seat)
      .map((m) => ({
        seat: m.seat,
        nickname: m.nickname,
        ready: m.ready,
        online: !!m.link || !!m.bot,
        test: !!m.test,
      }));
  }

  private tell(room: Room) {
    const base = {
      t: 'sala' as const,
      code: room.code,
      host: room.members.get(room.host)!.seat,
      size: room.size,
      phase: room.match ? ('ronda' as const) : ('espera' as const),
      players: this.list(room),
    };
    for (const m of room.members.values()) m.link?.send({ ...base, you: m.seat, tools: !!m.tools });
  }

  private newCode(): string {
    for (;;) {
      const code = Array.from(
        { length: ROOM_CODE_SIZE },
        () => ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)],
      ).join('');
      if (!this.rooms.has(code)) return code;
    }
  }
}
