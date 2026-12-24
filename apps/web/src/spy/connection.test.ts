import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connectRoom } from './connection';

/** Um servidor de mentira: `mute` é a rede que morreu sem avisar. */
class Sock {
  static OPEN = 1;
  static all: Sock[] = [];
  static mute = false;
  readyState = 0;
  got: { t: string; id?: string }[] = [];
  onopen?: () => void;
  onmessage?: (e: { data: string }) => void;
  onclose?: (e: { code: number }) => void;
  constructor() {
    Sock.all.push(this);
    setTimeout(() => {
      if (Sock.mute) return;
      this.readyState = 1;
      this.onopen?.();
    }, 20);
  }
  send(text: string) {
    if (Sock.mute) return;
    const m = JSON.parse(text) as { t: string; n?: number };
    this.got.push(m);
    if (m.t === 'entrar') this.say({ t: 'sala', code: 'ABCDE', you: 1, players: [] });
    if (m.t === 'eco') this.say({ t: 'eco', n: m.n });
  }
  say(m: object) {
    setTimeout(() => this.readyState === 1 && this.onmessage?.({ data: JSON.stringify(m) }), 20);
  }
  close() {
    this.readyState = 3;
  }
}

describe('conexão dos Infiltrados', () => {
  const page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const win = new EventTarget();
  const on = {
    onRoom: vi.fn(),
    onFrame: vi.fn(),
    onView: vi.fn(),
    onTalk: vi.fn(),
    onNotice: vi.fn(),
    onLost: vi.fn(),
    onEnd: vi.fn(),
  };
  beforeEach(() => {
    vi.useFakeTimers();
    Sock.all = [];
    Sock.mute = false;
    vi.stubGlobal('WebSocket', Sock);
    vi.stubGlobal('document', page);
    vi.stubGlobal('window', win);
    vi.stubGlobal('location', { protocol: 'https:', host: 'x' });
    Object.values(on).forEach((f) => f.mockClear());
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const join = async (ticket = async () => ({ ticket: 't' })) => {
    const c = connectRoom('ABCDE', ticket, on);
    await vi.advanceTimersByTimeAsync(100);
    expect(on.onRoom).toHaveBeenCalledTimes(1);
    return c;
  };

  it('parada na sala de espera, a conexão boa não é trocada', async () => {
    const c = await join();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(Sock.all).toHaveLength(1);
    expect(on.onLost).not.toHaveBeenCalled();
    c.stop();
  });

  it('percebe sozinha a rede que morreu calada, volta e refaz a tarefa e o voto', async () => {
    const c = await join();
    Sock.mute = true;
    c.send({ t: 'tarefa', id: 'x' });
    c.send({ t: 'feita', id: 'x' });
    c.send({ t: 'voto', seat: 3 });
    c.send({ t: 'andar', x: 1, y: 0 });
    await vi.advanceTimersByTimeAsync(9000);
    expect(on.onLost).toHaveBeenCalledTimes(1);
    Sock.mute = false;
    await vi.advanceTimersByTimeAsync(14_000);
    expect(on.onRoom).toHaveBeenCalledTimes(2);
    const sent = Sock.all
      .at(-1)!
      .got.map((m) => m.t)
      .filter((t) => t !== 'eco');
    expect(sent).toEqual(['entrar', 'tarefa', 'voto', 'feita']);
    expect(on.onEnd).not.toHaveBeenCalled();
    c.stop();
  });

  it('trocou de rede: confere na hora, sem esperar os seis segundos', async () => {
    const c = await join();
    Sock.mute = true;
    win.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(2600);
    expect(on.onLost).toHaveBeenCalledTimes(1);
    c.stop();
  });

  it('pedido de bilhete pendurado não trava a volta', async () => {
    let n = 0;
    const c = await join(() => (++n === 2 ? new Promise(() => {}) : Promise.resolve({ ticket: 't' })));
    const s = Sock.all[0]!;
    s.readyState = 3;
    s.onclose!({ code: 1006 });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(on.onRoom).toHaveBeenCalledTimes(2);
    c.stop();
  });

  it('sem volta depois de um minuto, desiste e explica', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    await join();
    Sock.mute = true;
    await vi.advanceTimersByTimeAsync(90_000);
    expect(on.onEnd).toHaveBeenCalledWith('rede', expect.stringContaining('sem internet'), undefined);
  });
});
