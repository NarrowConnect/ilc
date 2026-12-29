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
export function signal() {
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
/** O servidor voltou depois de uma parada: quem mostra "Tentar de novo" tenta sozinho (doc 51). */
export const serverBack = signal();
/** Pedido para montar a tela de novo, do zero. */
export const screenRetry = signal();
/** Algo que pode contar no plano do dia foi gravado. */
export const planMoved = signal();
/** Gravações que podem cumprir uma área do plano, um primeiro passo ou uma missão. Curtir e ler não entram. */
export const movesPlan = (path: string) =>
  /^\/(sessions\/[^/]+\/(finish|leave)|research\/sessions\/[^/]+\/finish|world\/plots\/claim|builds$|companies|missions\/|library\/|projects\/[^/]+\/contribute|town\/|port\/ships\/|careers\/|war\/services|snpp\/cycles\/[^/]+\/vote|feed\/posts$|feed\/posts\/[^/]+\/comments)/.test(
    path,
  );
