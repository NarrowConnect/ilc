import { useEffect, useRef, useState } from 'react';
import { createBack } from './back';
import { reloadIfStale } from './fresh';

const nav = createBack(window);

/** Roteador mínimo por history API (o nginx devolve index.html para qualquer rota). */
export function navigate(to: string, replace = false) {
  const before = location.pathname;
  nav.navigate(to, replace);
  if (location.pathname === before) return;
  window.scrollTo(0, 0);
  reloadIfStale();
}

/** Volta como o botão do celular: fecha a janela de cima ou vai à tela anterior. */
export const pressBack = nav.press;

/** Atalho do endereço (`/jogos#radar`), lido uma vez só. Chame ao montar a tela, antes de abrir janelas. */
export const takeHash = nav.takeHash;

/** Enquanto `open`, o botão voltar chama `onBack` em vez de trocar de tela. Toda janela por cima usa isto. */
export function useBack(open: boolean, onBack: () => void) {
  const run = useRef(onBack);
  useEffect(() => {
    run.current = onBack;
  });
  useEffect(() => (open ? nav.open(() => run.current()) : undefined), [open]);
}

export function usePath(): string {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const on = () => setPath(location.pathname);
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  return path;
}
