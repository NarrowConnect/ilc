import { ROOM_EMPTY_MS, ROOM_GRACE_MS, type RoomGone, type RoomServerMessage } from '@nd/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { Rooms, type Link } from './rooms.js';

type Sala = Extract<RoomServerMessage, { t: 'sala' }>;
class Phone implements Link {
  room: Sala | null = null;
  ended: RoomGone | null = null;
  send(m: RoomServerMessage) {
    if (m.t === 'sala') this.room = m;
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

  it('limita as tentativas de adivinhar chaves', () => {
    const code = enter('ana').room!.code;
    for (let i = 0; i < 10; i++) expect(enter('bia', 'AAAAAA').ended).toBe('sala');
    expect(enter('bia', code).ended).toBe('tentativas');
    now += 11 * 60_000;
    expect(enter('bia', code).room!.you).toBe(2);
  });
});
