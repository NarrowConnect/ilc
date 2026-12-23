/** Alcance do direcional, em pixels. */
export const STICK = 46;
/** Abaixo disto o dedo só está pousado: cerca de 9 pixels. */
export const DEAD = 0.2;

/** A base acompanha o polegar que passa do limite: para inverter, basta voltar um pouco, de onde ele estiver. */
export function follow(base: { x: number; y: number }, finger: { x: number; y: number }) {
  const dx = finger.x - base.x;
  const dy = finger.y - base.y;
  const len = Math.hypot(dx, dy);
  const k = len > STICK ? STICK / len : 1;
  return {
    x: finger.x - dx * k,
    y: finger.y - dy * k,
    dx: dx * k,
    dy: dy * k,
    sx: (dx * k) / STICK,
    sy: (dy * k) / STICK,
  };
}
