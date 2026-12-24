import { arcade } from '@nd/shared';

const { CARGA } = arcade;
export type P2 = [number, number];

/** Caminho pelas ruas até o destino, que fica sempre no meio de uma quadra de rua horizontal. */
export function cargaRoute([x, y]: P2, [tx, ty]: P2, heading = -1): P2[] {
  const B = CARGA.block;
  const onRow = Math.abs(y - Math.round(y / B) * B) <= Math.abs(x - Math.round(x / B) * B);
  const line = Math.round((onRow ? y : x) / B) * B;
  const me: P2 = onRow ? [x, line] : [line, y];
  if (onRow && line === ty) return [me, [tx, ty]];
  const cut = (v: number) =>
    [Math.floor(v / B) * B, Math.ceil(v / B) * B].map((k) => Math.max(0, Math.min(B * 5, k)));
  const exits = (onRow ? cut(x).map((k) => [k, line]) : cut(y).map((k) => [line, k])) as P2[];
  const doors = [tx - B / 2, tx + B / 2].map((k) => [k, ty] as P2);
  let best: { d: number; p: P2[] } | null = null;
  const far = (a: P2, b: P2) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  for (const a of exits)
    for (const b of doors) {
      // Sair de costas custa: só vale se o outro lado for bem mais longe.
      const ahead = Math.atan2(a[1] - me[1], a[0] - me[0]) - (heading / 2048) * Math.PI;
      const back = heading >= 0 && far(me, a) > 1 && Math.cos(ahead) < -0.3 ? 900 : 0;
      const d = far(me, a) + far(a, b) + far(b, [tx, ty]) + back;
      if (!best || d < best.d - 1) best = { d, p: [me, a, [a[0], b[1]], b, [tx, ty]] };
    }
  return best!.p.filter((p, i, l) => !i || far(p, l[i - 1]!) > 1);
}
export const routeLength = (r: P2[]) =>
  r.reduce((a, p, i) => (i ? a + Math.abs(p[0] - r[i - 1]![0]) + Math.abs(p[1] - r[i - 1]![1]) : 0), 0);
