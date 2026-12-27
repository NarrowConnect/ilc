import * as THREE from 'three';

export * from './quality';

/**
 * Efeitos dos mapas (Mundo e Conflito) num material só: vento nas árvores e bandeiras, brilho da água,
 * janelas acesas à noite e sombra de nuvens. Tudo na placa de vídeo, sem malha nem desenho a mais.
 *
 * O atributo `fx` de cada vértice diz o que ele faz. x: 0 parado, 0 a 1 balança com o vento,
 * `FLAG + n` tremula, `WATER` e `SEA` ondulam. y: quanto acende à noite.
 */
export const FLAG = 10;
export const WATER = 20;
/** Água grande: cristas compridas e espaçadas, no lugar dos brilhos miúdos do tanque. */
export const SEA = 30;

export interface FxUniforms {
  uTime: { value: number };
  /** 0 de dia, 1 de noite fechada. */
  uNight: { value: number };
  /** Força da sombra das nuvens. */
  uClouds: { value: number };
}
export const fxUniforms = (): FxUniforms => ({
  uTime: { value: 0 },
  uNight: { value: 0 },
  uClouds: { value: 0 },
});

const VERT_HEAD = `
attribute vec2 fx;
uniform float uTime;
varying vec2 vFx;
varying vec3 vWorld;
void main() {`;
const VERT_BODY = `
#include <begin_vertex>
vFx = fx;
if (fx.x > 0.0 && fx.x < 9.0) {
  float w = sin(uTime * 1.3 + position.x * 0.9 + position.z * 1.1);
  transformed.x += w * fx.x * 0.05;
  transformed.z += cos(uTime * 1.1 + position.x) * fx.x * 0.03;
} else if (fx.x >= 9.0 && fx.x < 19.0) {
  float a = fx.x - 10.0;
  transformed.y += sin(uTime * 5.0 - a * 7.0) * a * 0.05;
}
vec4 fxWorld = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  fxWorld = instanceMatrix * fxWorld;
#endif
vWorld = (modelMatrix * fxWorld).xyz;`;
const FRAG_HEAD = `
uniform float uTime;
uniform float uNight;
uniform float uClouds;
varying vec2 vFx;
varying vec3 vWorld;
void main() {`;
const FRAG_COLOR = `
#include <color_fragment>
if (uClouds > 0.0) {
  vec2 p = vWorld.xz * 0.16 + vec2(uTime * 0.045, uTime * 0.02);
  float c = sin(p.x * 1.7 + sin(p.y * 1.3)) + sin(p.y * 2.1 + sin(p.x * 0.9) * 1.4) + 0.5 * sin((p.x + p.y) * 3.1);
  diffuseColor.rgb *= 1.0 - uClouds * smoothstep(0.75, 1.7, c);
}
if (vFx.x > 29.0) {
  float r = sin(vWorld.z * 1.5 + sin(vWorld.x * 1.1 + uTime * 0.25) * 1.3 + uTime * 0.35)
    * sin(vWorld.x * 3.1 + sin(vWorld.z * 0.8) * 1.6 - uTime * 0.5);
  diffuseColor.rgb += smoothstep(0.9, 0.99, r) * 0.2;
} else if (vFx.x > 19.0) {
  float r = sin(vWorld.x * 7.0 + uTime * 1.6) * sin(vWorld.z * 8.0 - uTime * 1.2);
  diffuseColor.rgb += smoothstep(0.62, 0.95, r) * 0.3;
}`;
const FRAG_GLOW = `
#include <emissivemap_fragment>
totalEmissiveRadiance += vec3(1.0, 0.74, 0.36) * vFx.y * uNight;`;

/** Liga os efeitos num material de luz simples (Lambert). */
export function withFx<M extends THREE.MeshLambertMaterial>(material: M, u: FxUniforms): M {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('void main() {', VERT_HEAD)
      .replace('#include <begin_vertex>', VERT_BODY);
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', FRAG_HEAD)
      .replace('#include <color_fragment>', FRAG_COLOR)
      .replace('#include <emissivemap_fragment>', FRAG_GLOW);
  };
  material.customProgramCacheKey = () => 'nd-fx';
  return material;
}

// ───────────── Hora do dia ─────────────

export interface Daylight {
  sky: THREE.Color;
  hemi: THREE.Color;
  hemiPower: number;
  sun: THREE.Color;
  sunPower: number;
  night: number;
}
/** Hora, céu, luz ambiente, força, cor do sol, força, noite. */
const KEYS: [number, string, string, number, string, number, number][] = [
  [0, '#070d1c', '#7f9ae0', 0.85, '#9db4ff', 0.5, 1],
  [5, '#0a1226', '#8aa2e2', 0.85, '#a9baff', 0.5, 1],
  [6.2, '#4a3f5e', '#e6c0c0', 1.0, '#ffb27a', 1.0, 0.45],
  [7.5, '#1c3a55', '#fff4e4', 1.2, '#ffe2b4', 1.55, 0],
  [10, '#17324c', '#ffffff', 1.25, '#fff4dc', 1.7, 0],
  [16, '#17324c', '#ffffff', 1.25, '#fff0d0', 1.7, 0],
  [17.6, '#3a3350', '#ffe6d2', 1.2, '#ffbe80', 1.5, 0.15],
  [18.6, '#2a2440', '#c0b0e0', 1.05, '#ffa880', 0.85, 0.75],
  [19.6, '#0a1226', '#8aa2e2', 0.85, '#a9baff', 0.5, 1],
  [24, '#070d1c', '#7f9ae0', 0.85, '#9db4ff', 0.5, 1],
];

/** Luz da cena numa hora do dia (0 a 24). A noite é azulada, mas nunca escura demais para tocar. */
export function daylight(hour: number): Daylight {
  const h = ((hour % 24) + 24) % 24;
  const i = Math.max(
    0,
    KEYS.findIndex((k, n) => k[0] <= h && (KEYS[n + 1]?.[0] ?? 25) > h),
  );
  const a = KEYS[i]!;
  const b = KEYS[i + 1] ?? a;
  const t = b[0] === a[0] ? 0 : (h - a[0]) / (b[0] - a[0]);
  const mix = (x: string, y: string) => new THREE.Color(x).lerp(new THREE.Color(y), t);
  const n = (x: number, y: number) => x + (y - x) * t;
  return {
    sky: mix(a[1], b[1]),
    hemi: mix(a[2], b[2]),
    hemiPower: n(a[3], b[3]),
    sun: mix(a[4], b[4]),
    sunPower: n(a[5], b[5]),
    night: n(a[6], b[6]),
  };
}
export const localHour = (d = new Date()) => d.getHours() + d.getMinutes() / 60;

/** Disco de luz que some na borda (para misturar somando). */
export function lightPool(radius: number, color: string): THREE.BufferGeometry {
  const g = new THREE.CircleGeometry(radius, 20).rotateX(-Math.PI / 2);
  const c = new THREE.Color(color);
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  // O vértice 0 é o centro; a borda fica preta, que somada não muda nada.
  a.set([c.r, c.g, c.b], 0);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** Sorte fixa por posição: a mesma decoração em todo desenho e em todo aparelho. */
export const hash2 = (a: number, b: number, k = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
