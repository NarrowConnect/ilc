/** Sorteios das tarefas (doc 39, seção 0.7). Contas puras, para o teste garantir que toda tarefa tem solução. */
type Rnd = () => number;
export const pick = (n: number, rnd: Rnd = Math.random) => Math.floor(rnd() * n);
export function shuffled<T>(list: readonly T[], rnd: Rnd = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = pick(i + 1, rnd);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export const PAPERS = 4;
/** `flaw`: 0 em ordem; 1 e 2 são os dois defeitos possíveis. */
export interface Paper {
  flaw: 0 | 1 | 2;
  no: number;
  /** Livro pedido e livro entregue, nos empréstimos. */
  book: number;
  got: number;
}
export function newPaper(ok: boolean, rnd: Rnd = Math.random): Paper {
  const flaw = ok ? 0 : ((1 + pick(2, rnd)) as 1 | 2);
  const book = pick(4, rnd);
  return { flaw, no: 1000 + pick(9000, rnd), book, got: ok ? book : (book + 1 + pick(3, rnd)) % 4 };
}
/** Sempre há o que aprovar e o que recusar: apertar um botão só nunca resolve. */
export const paperPlan = (rnd: Rnd = Math.random): boolean[] =>
  shuffled([true, false, rnd() < 0.5, rnd() < 0.5], rnd).slice(0, PAPERS);

export const SWITCHES = 5;
/** Mexer numa chave ligada por cabo mexe também na da direita. */
export const flip = (now: readonly boolean[], i: number, linked: boolean): boolean[] =>
  now.map((v, k) => (k === i || (linked && k === i + 1) ? !v : v));
export const PRESSES = 3;
/** Parte da solução e desfaz três toques: tem sempre saída, e nunca começa pronta. */
export function powerPuzzle(linked: boolean, rnd: Rnd = Math.random) {
  const goal = shuffled([true, true, true, false, false], rnd);
  let now: boolean[] = goal;
  for (const i of shuffled([0, 1, 2, 3, 4], rnd).slice(0, PRESSES)) now = flip(now, i, linked);
  return { goal, now };
}
