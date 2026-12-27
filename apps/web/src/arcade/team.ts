import { ball, box, C, cyl, person, put, SKINS, THREE, type Person } from './kit';

/** Pessoas e peças das equipes do bairro (doc 53, etapa 3). */
export function officer(): Person {
  const p = person({ skin: SKINS[1]!, hair: '#2a2023', shirt: '#3b69b0', pants: C.navy, hat: C.navy });
  const h = p.joints.head;
  put(cyl(0.33, 0.3, 0.09, C.navy, 24), 0, 0.24, 0, h);
  put(ball(0.05, C.gold), 0, 0.2, 0.28, h);
  put(ball(0.05, C.gold), 0.12, 0.42, 0.19, p.joints.body);
  return p;
}
export function firefighter(): Person {
  const p = person({ skin: SKINS[2]!, hair: '#2a2023', shirt: '#c8473c', pants: '#8a3a2e' });
  const h = p.joints.head;
  put(cyl(0.24, 0.31, 0.2, C.gold, 24), 0, 0.2, 0, h);
  put(cyl(0.4, 0.4, 0.04, C.gold, 28), 0, 0.12, -0.04, h).scale.z = 1.15;
  put(box(0.5, 0.07, 0.42, '#f3e27a', 0.02), 0, 0.22, 0, p.joints.body);
  return p;
}
/** Bicicleta de lado, no plano X/Y, com cerca de 1 de comprimento. */
export function bicycle(color = C.red) {
  const g = new THREE.Group();
  const wheel = (x: number) => {
    const w = new THREE.Mesh(
      new THREE.TorusGeometry(0.21, 0.028, 8, 28),
      new THREE.MeshLambertMaterial({ color: '#2c3442' }),
    );
    put(w, x, 0.23, 0, g);
  };
  wheel(-0.33);
  wheel(0.33);
  const bar = (ax: number, ay: number, bx: number, by: number, c = color) => {
    const m = cyl(0.026, 0.026, Math.hypot(bx - ax, by - ay), c, 8);
    m.rotation.z = Math.atan2(ax - bx, by - ay);
    put(m, (ax + bx) / 2, (ay + by) / 2, 0, g);
  };
  bar(-0.33, 0.23, -0.12, 0.52);
  bar(-0.33, 0.23, -0.02, 0.23);
  bar(-0.02, 0.23, -0.14, 0.58);
  bar(-0.12, 0.52, 0.24, 0.52);
  bar(-0.02, 0.23, 0.24, 0.52);
  bar(0.33, 0.23, 0.22, 0.64);
  put(box(0.2, 0.05, 0.1, '#2c3442', 0.02), -0.15, 0.6, 0, g);
  put(box(0.05, 0.04, 0.34, '#2c3442', 0.015), 0.21, 0.66, 0, g);
  return g;
}
