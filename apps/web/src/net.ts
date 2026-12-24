/**
 * O que a interface precisa saber da rede (doc 45): o botão que pediu uma gravação mostra que está
 * trabalhando, e o carregamento que falhou oferece tentar de novo. Só o cliente da API avisa aqui.
 */
let last: Promise<unknown> | null = null;
/** A gravação que `run` começou, se começou alguma. */
export function writeStartedBy(run: () => void): Promise<unknown> | null {
  last = null;
  run();
  const w = last;
  last = null;
  return w;
}
export function noteWrite(p: Promise<unknown>) {
  last = p;
}

type Fn = () => void;
function signal() {
  const subs = new Set<Fn>();
  return {
    emit: () => [...subs].forEach((f) => f()),
    on: (f: Fn) => {
      subs.add(f);
      return () => void subs.delete(f);
    },
  };
}
/** Uma leitura falhou. */
export const loadFailed = signal();
/** Pedido para montar a tela de novo, do zero. */
export const screenRetry = signal();
