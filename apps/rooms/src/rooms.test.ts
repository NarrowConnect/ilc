import {
  ROOM_EMPTY_MS,
  ROOM_GRACE_MS,
  SPY_LOOK,
  type RoomGone,
  type RoomServerMessage,
  type SpyAbuse,
  type SpyFrame,
  type SpyTalk,
} from '@nd/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { Rooms, type Link } from './rooms.js';

type Sala = Extract<RoomServerMessage, { t: 'sala' }>;
class Phone implements Link {
  room: Sala | null = null;
  frame: SpyFrame | null = null;
  ended: RoomGone | null = null;
  talks: SpyTalk[] = [];
  notes: string[] = [];
  send(m: RoomServerMessage) {
    if (m.t === 'sala') this.room = m;
    if (m.t === 'q') this.frame = m;
    if (m.t === 'fala') this.talks.push(m);
    if (m.t === 'aviso') this.notes.push(m.message);
  }
  end(why: RoomGone) {
    this.ended = why;
  }
}

describe('salas do jogo dos espiões', () => {
  let now: number;
  let rooms: Rooms;
  const person = (n: string) => ({ userId: `id-${n}`, nickname: n });
  const enter = (n: string, code?: string) => {
    const phone = new Phone();
    rooms.enter(person(n), phone, code);
    return phone;
  };
  beforeEach(() => {
    now = 1_000_000;
    rooms = new Rooms(() => now);
  });

  it('dez pessoas entram com a chave, cada uma com um número; a décima primeira não', () => {
    const host = enter('ana');
    const code = host.room!.code;
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    for (let i = 2; i <= 10; i++) expect(enter(`p${i}`, code).room!.you).toBe(i);
    expect(host.room!.players.map((p) => p.seat)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(enter('tarde', code).ended).toBe('cheia');
  });

  it('nunca manda o id da conta para os outros', () => {
    const host = enter('ana');
    enter('bia', host.room!.code);
    expect(JSON.stringify(host.room)).not.toContain('id-');
  });

  it('quem cai volta ao mesmo lugar dentro do prazo e perde o lugar depois dele', () => {
    const ana = enter('ana');
    const code = ana.room!.code;
    const bia = enter('bia', code);
    enter('caio', code);
    rooms.handle('id-bia', bia, { t: 'pronto', on: true });
    rooms.dropped('id-bia', bia);
    expect(ana.room!.players[1]).toMatchObject({ online: false, ready: true });
    now += ROOM_GRACE_MS - 1;
    rooms.sweep();
    const back = enter('bia', code);
    expect(back.room).toMatchObject({ you: 2 });
    expect(back.room!.players[1]).toMatchObject({ online: true, ready: true });
    rooms.dropped('id-bia', back);
    now += ROOM_GRACE_MS;
    rooms.sweep();
    expect(ana.room!.players.map((p) => p.nickname)).toEqual(['ana', 'caio']);
  });

  it('entrar por outro aparelho encerra o antigo, e a queda do antigo não derruba o novo', () => {
    const old = enter('ana');
    const fresh = enter('ana', old.room!.code);
    expect(old.ended).toBe('outro_aparelho');
    rooms.dropped('id-ana', old);
    expect(fresh.room!.players).toMatchObject([{ online: true }]);
    rooms.handle('id-ana', old, { t: 'pronto', on: true });
    expect(fresh.room!.players[0]!.ready).toBe(false);
  });

  it('abrir outra sala encerra a anterior', () => {
    const first = enter('ana');
    enter('ana');
    expect(first.ended).toBe('outro_aparelho');
    expect(rooms.count).toBe(1);
  });

  it('só quem criou muda as regras e retira; o retirado não volta', () => {
    const ana = enter('ana');
    const code = ana.room!.code;
    const bia = enter('bia', code);
    rooms.handle('id-bia', bia, { t: 'regras', size: 5 });
    rooms.handle('id-bia', bia, { t: 'retirar', seat: 1 });
    expect(ana.room).toMatchObject({ size: 10, players: [{}, {}] });
    rooms.handle('id-ana', ana, { t: 'regras', size: 6 });
    expect(bia.room!.size).toBe(6);
    rooms.handle('id-ana', ana, { t: 'retirar', seat: 2 });
    expect(bia.ended).toBe('retirado');
    expect(enter('bia', code).ended).toBe('sala');
  });

  it('regras: só na espera; sala aberta aparece na lista até encher ou começar, e a de teste nunca', () => {
    const ana = enter('ana');
    const code = ana.room!.code;
    expect(rooms.openRooms()).toEqual([]);
    rooms.handle('id-ana', ana, { t: 'regras', size: 5, rules: { open: true, tasks: 4 } });
    expect(ana.room!.rules).toMatchObject({ open: true, tasks: 4, meeting: 75 });
    expect(rooms.openRooms()).toEqual([{ code, host: 'ana', players: 1, size: 5 }]);
    for (const n of ['b', 'c', 'd', 'e']) rooms.handle(`id-${n}`, enter(n, code), { t: 'pronto', on: true });
    expect(rooms.openRooms()).toEqual([]);
    rooms.handle('id-ana', ana, { t: 'comecar' });
    rooms.handle('id-ana', ana, { t: 'regras', rules: { tasks: 8 } });
    expect(ana.room!.rules.tasks).toBe(4);

    const guest = new Phone();
    rooms.enter({ userId: 'g', nickname: 'g', test: true }, guest);
    rooms.handle('g', guest, { t: 'regras', rules: { open: true } });
    expect(guest.room!.rules.open).toBe(false);
  });

  it('aparência vai na sala, e o número preferido vale quando está livre', () => {
    const ana = new Phone();
    const look = { ...SPY_LOOK, uniform: 'veterano', head: 'bone' } as const;
    rooms.enter({ ...person('ana'), look, wants: 7 }, ana);
    expect(ana.room!.players[0]).toMatchObject({ seat: 7, look });
    const bia = new Phone();
    rooms.enter({ ...person('bia'), wants: 7 }, bia, ana.room!.code);
    expect(bia.room!.you).toBe(1);
    // Trocou a preferência na espera: o 7 é da Ana, o 4 está livre.
    const again = new Phone();
    rooms.enter({ ...person('bia'), wants: 7 }, again, ana.room!.code);
    expect(again.room!.you).toBe(1);
    rooms.enter({ ...person('bia'), wants: 4 }, again, ana.room!.code);
    expect(again.room!.you).toBe(4);
  });

  it('texto livre: passa pelo filtro, chega só a quem pode ouvir, e a denúncia leva só o que se ouviu', async () => {
    const sent: SpyAbuse[] = [];
    rooms = new Rooms(() => now, {
      blocked: (t) => t.includes('feio'),
      abuse: async (a) => void sent.push(a),
    });
    const ana = enter('ana');
    const code = ana.room!.code;
    const phones = new Map([['ana', ana]]);
    for (const n of ['bia', 'caio', 'duda', 'eva', 'fabi']) {
      const phone = new Phone();
      rooms.enter({ ...person(n), phrasesOnly: n === 'fabi' }, phone, code);
      phones.set(n, phone);
      rooms.handle(`id-${n}`, phone, { t: 'pronto', on: true });
    }
    rooms.handle('id-ana', ana, { t: 'comecar' });
    const say = (n: string, text: string) => {
      now += 5_000;
      rooms.handle(`id-${n}`, phones.get(n)!, { t: 'texto', text });
    };
    say('bia', 'cedo demais');
    expect(ana.talks).toHaveLength(0);
    // Passa o papel e a espera do sino. Todos começam ao alcance dele ou a poucos passos.
    now += 6_000;
    rooms.tick(0.1);
    now += 15_000;
    for (const [n, p] of phones) {
      for (let i = 0; i < 12; i++) {
        const [x, y] = p.frame?.me ?? [20, 12.5];
        rooms.handle(`id-${n}`, p, { t: 'andar', x: Math.sign(20 - x) * 0.7, y: Math.sign(12.5 - y) * 0.7 });
        rooms.tick(0.1);
      }
      rooms.handle(`id-${n}`, p, { t: 'sino' });
    }
    say('bia', 'você é feio');
    expect(phones.get('bia')!.notes).toHaveLength(1);
    say('fabi', 'só frases para mim');
    expect(phones.get('fabi')!.notes[0]).toContain('frases prontas');
    say('bia', 'foi a ana');
    expect(ana.talks.map((t) => t.text)).toEqual(['foi a ana']);
    const bia = ana.room!.players.find((p) => p.nickname === 'bia')!.seat;
    rooms.handle('id-ana', ana, { t: 'denunciar', seat: bia, reason: 'ofensa' });
    rooms.handle('id-ana', ana, { t: 'denunciar', seat: ana.room!.you, reason: 'ofensa' });
    await Promise.resolve();
    expect(sent).toMatchObject([
      {
        reporterId: 'id-ana',
        targetId: 'id-bia',
        reason: 'ofensa',
        excerpt: [{ who: 'bia', text: 'foi a ana', target: true }],
      },
    ]);
    expect(sent[0]!.matchId).toBeTruthy();
  });

  it('se quem criou sai, outra pessoa conectada assume', () => {
    const ana = enter('ana');
    const code = ana.room!.code;
    const bia = enter('bia', code);
    const caio = enter('caio', code);
    rooms.dropped('id-bia', bia);
    rooms.handle('id-ana', ana, { t: 'sair' });
    expect(ana.ended).toBe('saiu');
    expect(caio.room!.host).toBe(3);
  });

  it('sala vazia: some na hora se todos saíram, espera se caíram', () => {
    const a = enter('ana');
    rooms.handle('id-ana', a, { t: 'sair' });
    expect(rooms.count).toBe(0);
    const b = enter('ana');
    const code = b.room!.code;
    rooms.dropped('id-ana', b);
    now += ROOM_GRACE_MS;
    rooms.sweep();
    expect(rooms.count).toBe(1);
    expect(enter('bia', code).room).toMatchObject({ you: 1, host: 1 });
    rooms.dropped('id-bia', new Phone());
    const c = enter('caio');
    rooms.dropped('id-caio', c);
    now += ROOM_GRACE_MS;
    rooms.sweep();
    now += ROOM_EMPTY_MS;
    rooms.sweep();
    expect(rooms.count).toBe(1);
  });

  it('jogadores de teste: só com ferramenta, não caem, não assumem nem seguram a sala', () => {
    const ana = new Phone();
    rooms.enter({ ...person('ana'), tools: true }, ana);
    const code = ana.room!.code;
    const bia = enter('bia', code);
    rooms.handle('id-bia', bia, { t: 'robo' });
    expect(ana.room!.players).toHaveLength(2);
    for (let i = 0; i < 20; i++) rooms.handle('id-ana', ana, { t: 'robo' });
    expect(ana.room!.players).toHaveLength(10);
    expect(ana.room!.players[2]).toMatchObject({ seat: 3, ready: true, online: true, test: true });
    now += ROOM_GRACE_MS * 2;
    rooms.sweep();
    expect(ana.room!.players).toHaveLength(10);
    rooms.handle('id-ana', ana, { t: 'retirar', seat: 3 });
    expect(ana.room!.players).toHaveLength(9);
    rooms.handle('id-ana', ana, { t: 'sair' });
    expect(bia.room!.host).toBe(2);
    rooms.handle('id-bia', bia, { t: 'sair' });
    expect(rooms.count).toBe(0);
  });

  it('ronda: só quem criou começa, com todos prontos, e cada um recebe só o que vê', () => {
    const ana = enter('ana');
    const code = ana.room!.code;
    const phones = ['b', 'c', 'd', 'e'].map((n) => [`id-${n}`, enter(n, code)] as const);
    const [idB, bia] = phones[0]!;
    rooms.handle('id-ana', ana, { t: 'comecar' });
    expect(ana.room!.phase).toBe('espera');
    for (const [id, p] of phones) rooms.handle(id, p, { t: 'pronto', on: true });
    rooms.handle(idB, bia, { t: 'comecar' });
    expect(ana.room!.phase).toBe('espera');
    rooms.handle('id-ana', ana, { t: 'comecar' });
    expect(bia.room!.phase).toBe('ronda');
    // Primeiro cada um lê o seu papel; só depois se anda.
    now += 6000;
    rooms.tick(0.1);
    expect(ana.frame!.seen.map((s) => s[0])).toEqual([2, 3, 4, 5]);

    // Ana sai pela porta leste e segue pelo corredor: some da vista dos outros.
    const walk = (x: number, y: number, seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) {
        now += 100;
        rooms.handle('id-ana', ana, { t: 'andar', x, y });
        rooms.tick(0.1);
      }
    };
    walk(0, -1, 0.4);
    walk(1, 0, 2);
    walk(0, -1, 2.5);
    expect(ana.frame!.me[0]).toBeGreaterThan(26);
    expect(ana.frame!.seen).toEqual([]);
    expect(bia.frame!.seen.some((s) => s[0] === 1)).toBe(false);

    // Sem notícia do celular, o boneco para sozinho.
    rooms.handle('id-ana', ana, { t: 'andar', x: 0, y: 1 });
    now += 5000;
    const before = ana.frame!.me;
    rooms.tick(0.1);
    expect(ana.frame!.me).toEqual(before);

    // Cair e voltar mantém a posição; encerrar leva todos à espera.
    rooms.dropped('id-ana', ana);
    const back = enter('ana', code);
    rooms.tick(0.1);
    expect(back.frame!.me).toEqual(before);
    rooms.handle('id-ana', back, { t: 'encerrar' });
    expect(bia.room).toMatchObject({ phase: 'espera' });
    expect(bia.room!.players.every((p) => !p.ready)).toBe(true);
  });

  it('ronda: jogadores de teste andam sozinhos por salas diferentes', () => {
    const ana = new Phone();
    rooms.enter({ ...person('ana'), tools: true }, ana);
    for (let i = 0; i < 9; i++) rooms.handle('id-ana', ana, { t: 'robo' });
    rooms.handle('id-ana', ana, { t: 'comecar' });
    now += 6000;
    let left = 0;
    for (let i = 0; i < 300; i++) {
      now += 100;
      ana.frame = null;
      rooms.tick(0.1);
      if (!ana.frame) continue;
      left = Math.max(left, 9 - (ana.frame as SpyFrame).seen.length);
    }
    expect(left).toBeGreaterThan(3);
    rooms.handle('id-ana', ana, { t: 'sair' });
    expect(rooms.count).toBe(0);
  });

  it('limita as tentativas de adivinhar chaves', () => {
    const code = enter('ana').room!.code;
    for (let i = 0; i < 10; i++) expect(enter('bia', 'AAAAAA').ended).toBe('sala');
    expect(enter('bia', code).ended).toBe('tentativas');
    now += 11 * 60_000;
    expect(enter('bia', code).room!.you).toBe(2);
  });
});
