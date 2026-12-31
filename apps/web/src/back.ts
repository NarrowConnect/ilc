/**
 * Botão voltar do celular (doc 35, seção 4). Cada janela aberta por cima da tela entra numa pilha, e cada
 * uma ocupa uma entrada no histórico: voltar fecha a de cima antes de trocar de tela. Assim o botão do
 * Android, o gesto e o voltar do navegador fazem a mesma coisa.
 */
type Win = Pick<Window, 'history' | 'location' | 'addEventListener' | 'dispatchEvent' | 'setTimeout'>;
/** `i`: quantas telas o app já abriu até aqui. `d`: quantas janelas estão por cima dela. */
interface Mark {
  i: number;
  d: number;
}
export type BackResult = 'fechou' | 'voltou' | 'sair';

export function createBack(win: Win) {
  const layers: { run: () => void }[] = [];
  const mark = (): Mark => {
    const s = win.history.state as Partial<Mark> | null;
    return { i: s?.i ?? 0, d: s?.d ?? 0 };
  };
  let page = mark().i;
  /** Um recuo pedido por nós está a caminho: o popstate dele não é a pessoa voltando. */
  let moving = false;
  let queued: (() => void) | null = null;
  let timer = false;

  /** Deixa o histórico com uma entrada para cada janela aberta. */
  const settle = () => {
    timer = false;
    if (moving) return;
    const { i, d } = mark();
    if (d < layers.length) {
      for (let k = d + 1; k <= layers.length; k++) win.history.pushState({ i, d: k }, '');
    } else if (d > layers.length) {
      moving = true;
      win.history.go(layers.length - d);
    }
  };
  const later = () => {
    if (timer) return;
    timer = true;
    win.setTimeout(settle, 0);
  };

  win.addEventListener('popstate', (e) => {
    // O navigate() também avisa por popstate; só os do navegador mexem na pilha.
    if (!e.isTrusted) return;
    const { i, d } = mark();
    const samePage = i === page;
    page = i;
    if (moving) {
      moving = false;
      const go = queued;
      queued = null;
      go?.();
    } else if (samePage && d < layers.length) {
      for (const l of layers.slice(d).reverse()) l.run();
    }
    later();
  });
  if (mark().d) later();

  function navigate(to: string, replace = false) {
    if (moving) {
      queued = () => navigate(to, replace);
      return;
    }
    const { location, history } = win;
    if (location.pathname === to) return;
    const { i, d } = mark();
    if (location.pathname + location.hash !== to) {
      // Com janela aberta, a entrada dela dá lugar à tela nova.
      if (replace) history.replaceState({ i, d }, '', to);
      else if (d) history.replaceState({ i: i + 1, d: 0 }, '', to);
      else history.pushState({ i: i + 1, d: 0 }, '', to);
      page = mark().i;
    }
    win.dispatchEvent(new PopStateEvent('popstate'));
    later();
  }

  return {
    navigate,
    /** Lê o `#atalho` do endereço e o apaga: voltar, fechar ou atualizar a tela não abre de novo. */
    takeHash(): string {
      const { location, history } = win;
      const hash = location.hash.slice(1);
      if (hash) history.replaceState(history.state, '', location.pathname);
      return hash;
    },
    /** Registra uma janela aberta. Devolve a função que a retira. */
    open(run: () => void) {
      const layer = { run };
      layers.push(layer);
      later();
      return () => {
        layers.splice(layers.indexOf(layer), 1);
        later();
      };
    },
    /** Botão do Android e seta do cabeçalho. `root`: daqui só dá para sair do app. */
    press(root: boolean): BackResult {
      const top = layers.at(-1);
      if (top) {
        top.run();
        return 'fechou';
      }
      if (root) return 'sair';
      if (moving) return 'voltou';
      // Tela aberta direto por um aviso ou endereço: não há de onde voltar, então vai ao Início.
      if (mark().i > 0) win.history.back();
      else navigate('/', true);
      return 'voltou';
    },
  };
}
