/**
 * Versão nova com o app aberto (doc 11, seção 12). O service worker troca os arquivos guardados pelos novos
 * enquanto a tela antiga ainda roda; a parte que ela ainda não baixou deixa de existir. Então a tela passa
 * para a versão nova num momento em que ninguém perde nada, e qualquer falha de arquivo recarrega uma vez.
 */
const KEY = 'nd.recarga';
/** Abaixo disso, uma segunda falha não é da troca de versão: recarregar de novo só faria um laço. */
export const RELOAD_GAP_MS = 60_000;
/** Logo ao abrir, ainda sem toque, recarregar não interrompe nada. */
const OPENING_MS = 10_000;
const CHECK_MS = 15 * 60_000;

export function mayReload(last: number, now: number) {
  return !(last > 0 && now - last < RELOAD_GAP_MS && now >= last);
}

/** Recarrega, no máximo uma vez por minuto. Devolve se vai recarregar. */
export function reloadOnce(): boolean {
  try {
    if (!mayReload(Number(sessionStorage.getItem(KEY) ?? 0), Date.now())) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // Sem onde anotar, não dá para evitar o laço: fica com o botão.
    return false;
  }
  location.reload();
  return true;
}

let stale = false;
let touched = false;
/** Troca de tela é a hora certa: a pessoa já espera algo carregar. */
export function reloadIfStale() {
  if (stale) reloadOnce();
}

export function keepFresh() {
  // Um pedaço do app não baixou.
  window.addEventListener('vite:preloadError', (e) => {
    if (navigator.onLine && reloadOnce()) e.preventDefault();
  });
  const sw = navigator.serviceWorker;
  if (!sw) return;
  window.addEventListener('pointerdown', () => (touched = true), { once: true, capture: true });
  // Diz ao service worker novo que esta tela sabe se atualizar sozinha (push-sw.js).
  sw.addEventListener('message', (e: MessageEvent<{ type?: string }>) => {
    if (e.data?.type === 'nd-versao') e.ports[0]?.postMessage('ok');
  });
  sw.startMessages?.();
  // Na primeira visita também há troca de controle, mas a tela já é a nova.
  let had = !!sw.controller;
  sw.addEventListener('controllerchange', () => {
    if (!had) {
      had = true;
      return;
    }
    stale = true;
    if (!touched && performance.now() < OPENING_MS) reloadOnce();
  });
  // O app fica dias aberto no fundo: ao voltar, pergunta se há versão nova.
  let asked = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || Date.now() - asked < CHECK_MS) return;
    asked = Date.now();
    void sw.getRegistration().then((r) => r?.update().catch(() => {}));
  });
}
