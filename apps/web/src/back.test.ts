import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBack } from './back';

/** Histórico de mentira que, como o do navegador, só recua depois de um instante. */
function browser() {
  let entries = [{ state: null as unknown, url: '/' }];
  let at = 0;
  const heard: ((e: { isTrusted: boolean }) => void)[] = [];
  const go = (n: number) =>
    void setTimeout(() => {
      if (!entries[at + n]) return;
      at += n;
      heard.forEach((f) => f({ isTrusted: true }));
    }, 5);
  const win = {
    history: {
      get state() {
        return entries[at]!.state;
      },
      pushState: (state: unknown, _: string, url = entries[at]!.url) => {
        entries = [...entries.slice(0, at + 1), { state, url }];
        at++;
      },
      replaceState: (state: unknown, _: string, url = entries[at]!.url) => (entries[at] = { state, url }),
      go,
      back: () => go(-1),
    },
    location: {
      get pathname() {
        return entries[at]!.url.split('#')[0]!;
      },
      get hash() {
        const h = entries[at]!.url.split('#')[1];
        return h ? `#${h}` : '';
      },
    },
    addEventListener: (_: string, f: (e: { isTrusted: boolean }) => void) => heard.push(f),
    dispatchEvent: () => heard.forEach((f) => f({ isTrusted: false })),
    setTimeout: (f: () => void, ms: number) => setTimeout(f, ms),
  };
  return { win: win as unknown as Window, url: () => entries[at]!.url, at: () => at };
}
const settle = () => vi.advanceTimersByTime(50);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('PopStateEvent', class {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Uma janela que se retira ao ser fechada, como as da tela. */
function layer(nav: ReturnType<typeof createBack>, name: string, log: string[]) {
  const off = nav.open(() => {
    log.push(name);
    off();
  });
  return off;
}

describe('botão voltar', () => {
  it('fecha uma janela por vez, da de cima para a de baixo, e só depois troca de tela', () => {
    const b = browser();
    const nav = createBack(b.win);
    const log: string[] = [];
    nav.navigate('/mundo');
    layer(nav, 'tela', log);
    settle();
    layer(nav, 'folha', log);
    settle();
    for (const seen of [['folha'], ['folha', 'tela']]) {
      b.win.history.back();
      settle();
      expect(log).toEqual(seen);
      expect(b.url()).toBe('/mundo');
    }
    b.win.history.back();
    settle();
    expect(b.url()).toBe('/');
  });

  it('fechar pelo X não deixa um voltar morto', () => {
    const b = browser();
    const nav = createBack(b.win);
    nav.navigate('/governo');
    const off = nav.open(() => {});
    settle();
    off();
    settle();
    expect(b.at()).toBe(1);
    b.win.history.back();
    settle();
    expect(b.url()).toBe('/');
  });

  it('abrir uma tela a partir de uma janela volta para a tela de antes', () => {
    const b = browser();
    const nav = createBack(b.win);
    const off = nav.open(() => {});
    settle();
    off();
    nav.navigate('/carteira');
    settle();
    expect(b.url()).toBe('/carteira');
    b.win.history.back();
    settle();
    expect([b.url(), b.at()]).toEqual(['/', 0]);
  });

  it('trocar de tela enquanto a janela ainda recua espera a vez', () => {
    const b = browser();
    const nav = createBack(b.win);
    const off = nav.open(() => {});
    settle();
    off();
    vi.advanceTimersByTime(1);
    nav.navigate('/perfil');
    settle();
    expect([b.url(), b.at()]).toEqual(['/perfil', 1]);
  });

  it('janela que pede confirmação continua valendo para o próximo voltar', () => {
    const b = browser();
    const nav = createBack(b.win);
    let asked = 0;
    nav.open(() => asked++);
    settle();
    for (let n = 1; n <= 2; n++) {
      b.win.history.back();
      settle();
      expect(asked).toBe(n);
    }
    expect(b.url()).toBe('/');
  });

  it('no Android: fecha a janela, volta de tela e, na raiz, sai', () => {
    const b = browser();
    const nav = createBack(b.win);
    const log: string[] = [];
    nav.navigate('/plano');
    layer(nav, 'folha', log);
    settle();
    expect(nav.press(false)).toBe('fechou');
    settle();
    expect(nav.press(false)).toBe('voltou');
    settle();
    expect(b.url()).toBe('/');
    expect(nav.press(true)).toBe('sair');
  });

  it('o atalho do endereço vale uma vez: fechar o jogo e voltar não o traz de novo', () => {
    const b = browser();
    const nav = createBack(b.win);
    nav.navigate('/conflito');
    nav.navigate('/jogos#radar');
    expect(nav.takeHash()).toBe('radar');
    layer(nav, 'jogo', []);
    settle();
    expect(nav.press(false)).toBe('fechou');
    settle();
    expect([b.url(), nav.takeHash()]).toEqual(['/jogos', '']);
    nav.press(false);
    settle();
    expect(b.url()).toBe('/conflito');
  });

  it('tela aberta direto por um aviso volta para o Início', () => {
    const b = browser();
    b.win.history.replaceState(null, '', '/justica');
    const nav = createBack(b.win);
    nav.press(false);
    settle();
    expect(b.url()).toBe('/');
  });
});
