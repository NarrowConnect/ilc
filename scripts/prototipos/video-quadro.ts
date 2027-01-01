// Um quadro do vídeo: a cena (3D em movimento ou a foto de uma tela) com barra, etiqueta e legenda (video.mjs).
import '@fontsource-variable/archivo/wdth.css';
import * as THREE from 'three';

export interface Corte {
  cena: string;
  /** Largura dividida pela altura da foto do PDF: o vídeo é em pé e abre a lente para não cortar os lados. */
  asp: number;
  foto?: string;
  i: number;
  dur: number;
  /** Segundos já passados da fala quando o corte entra. */
  de: number;
  palavras: [string, number, number][];
  etiqueta?: string;
  toques?: Record<string, [number, number, number]>;
  capitulo: { n: number; nome: string; de: number; total: number; abre: boolean };
  capitulos: number;
  titulo: string;
}
const [W, H, TOPO, ALTO] = [1080, 1920, 196, 1240];
const OURO = '#f0c34e';
const fonte = (px: number, peso = 800) => `${peso} ${px}px 'Archivo Variable', sans-serif`;
const sai = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
/** Passa um pouco do ponto e volta. */
const pula = (x: number) => {
  const k = Math.min(1, Math.max(0, x)) - 1;
  return 1 + 2.7 * k ** 3 + 1.7 * k ** 2;
};
/** De que altura até que altura a foto da tela rola, de 0 a 1. */
const ROLA: Record<string, [number, number]> = {
  's-treino': [0, 0.5],
  's-aviso': [0.35, 1],
  's-arvore': [0, 0.6],
  's-convite': [0, 0.2],
  's-areas': [0, 0.5],
  's-encomenda': [0, 0.5],
  's-capacidade': [0.1, 0.9],
};
const tela = document.createElement('canvas');
tela.width = W;
tela.height = H;
const x = tela.getContext('2d')!;

/** Corta a fala na pontuação e, se ainda sobrar muito, em partes parecidas: cada pedaço cabe em duas linhas. */
function pedacos(l: Corte['palavras']) {
  const conta = (a: Corte['palavras']) => a.reduce((s, q) => s + q[0].length + 1, -1);
  const r: Corte['palavras'][] = [[]];
  for (const p of l) {
    const a = r.at(-1)!;
    if (a.length && conta(a) > 7 && /[.,:?!]$/.test(a.at(-1)![0])) r.push([p]);
    else a.push(p);
  }
  return r.flatMap((a) => {
    const partes = Math.ceil(conta(a) / 32);
    const alvo = conta(a) / partes;
    const s: Corte['palavras'][] = [[]];
    for (const p of a) {
      const b = s.at(-1)!;
      if (b.length && s.length < partes && conta(b) + p[0].length / 2 > alvo) s.push([p]);
      else b.push(p);
    }
    return s;
  });
}
function legenda(c: Corte, t: number) {
  const l = pedacos(c.palavras);
  const a = l.findLast((p) => p[0]![1] <= t + 0.06) ?? l[0]!;
  // A maior letra que couber, em uma linha ou em duas quase iguais.
  let px = 96;
  let vao = 0;
  let linhas: { w: number; p: Corte['palavras'] }[] = [];
  for (; px > 50; px -= 4) {
    x.font = fonte(px);
    vao = x.measureText(' ').width;
    const mede = (p: Corte['palavras']) => p.reduce((s, q) => s + x.measureText(q[0]).width + vao, 0);
    const corta = (i: number) =>
      [a.slice(0, i), a.slice(i)].filter((p) => p.length).map((p) => ({ w: mede(p), p }));
    linhas = corta(a.length);
    if (linhas[0]!.w > W - 120)
      for (let i = 1; i < a.length; i++) {
        const nova = corta(i);
        if (Math.max(...nova.map((q) => q.w)) < Math.max(...linhas.map((q) => q.w))) linhas = nova;
      }
    if (Math.max(...linhas.map((q) => q.w)) < W - 70) break;
  }
  const k = 0.9 + 0.1 * pula((t - a[0]![1] + 0.06) / 0.16);
  x.save();
  x.translate(W / 2, 1655);
  x.scale(k, k);
  x.textAlign = 'left';
  linhas.forEach((ln, i) => {
    let px0 = -(ln.w - vao) / 2;
    const y = (i - (linhas.length - 1) / 2) * 112 + 32;
    for (const p of ln.p) {
      const w = x.measureText(p[0]).width;
      const agora = t >= p[1] - 0.05 && t < p[2] - 0.02;
      x.fillStyle = agora ? OURO : t < p[1] ? 'rgb(255 255 255 / 48%)' : '#fff';
      x.fillText(p[0], px0, y);
      px0 += w + vao;
    }
  });
  x.restore();
}
function caixa(a: number, b: number, w: number, h: number, r: number, cor: string) {
  x.fillStyle = cor;
  x.beginPath();
  x.roundRect(a, b, w, h, r);
  x.fill();
}
function moldura(c: Corte, t: number) {
  const k = c.capitulo;
  // Uma barrinha por capítulo, no alto.
  const w = (W - 80 - (c.capitulos - 1) * 12) / c.capitulos;
  for (let i = 0; i < c.capitulos; i++) {
    const cheio = k.n ? (i + 1 < k.n ? 1 : i + 1 === k.n ? (k.de + t) / k.total : 0) : k.de < 0 ? 0 : 1;
    caixa(40 + i * (w + 12), 50, w, 14, 7, '#2a3444');
    if (cheio > 0.03) caixa(40 + i * (w + 12), 50, w * Math.min(1, cheio), 14, 7, OURO);
  }
  x.textAlign = 'left';
  if (k.n) {
    caixa(40, 92, 78, 78, 39, OURO);
    x.fillStyle = '#1a1405';
    x.font = fonte(54, 900);
    x.textAlign = 'center';
    x.fillText(String(k.n), 79, 150);
    x.textAlign = 'left';
  }
  x.fillStyle = '#fff';
  x.font = fonte(52);
  x.fillText(k.n ? k.nome : c.titulo, k.n ? 140 : 40, 150);
  x.fillStyle = '#93a0b4';
  x.font = fonte(30, 600);
  x.textAlign = 'center';
  x.fillText('Plano em avaliação: ainda não está no jogo', W / 2, 1872);
}
function etiqueta(c: Corte, t: number) {
  if (!c.etiqueta || c.capitulo.abre) return;
  const k = pula((t - 0.12) / 0.28);
  if (t < 0.12) return;
  x.font = fonte(60, 900);
  const w = x.measureText(c.etiqueta).width + 76;
  x.save();
  x.translate(W / 2, TOPO + ALTO - 4);
  x.rotate(-0.025);
  x.scale(k, k);
  caixa(-w / 2, -54, w, 108, 26, OURO);
  x.fillStyle = '#1a1405';
  x.textAlign = 'center';
  x.fillText(c.etiqueta, 0, 21);
  x.restore();
}
/** O número do capítulo, grande, enquanto a voz diz "Etapa…". */
function abertura(c: Corte, t: number) {
  const k = c.capitulo;
  if (!k.abre || t > 1.25) return;
  const some = 1 - sai((t - 1) / 0.25);
  x.save();
  x.globalAlpha = some * 0.5;
  x.fillStyle = '#0b1018';
  x.fillRect(0, TOPO, W, ALTO);
  x.globalAlpha = some;
  x.translate(W / 2, TOPO + ALTO / 2);
  const s = pula(t / 0.3) * (1 + (1 - some) * 0.5);
  x.scale(s, s);
  x.beginPath();
  x.arc(0, -40, 230, 0, Math.PI * 2);
  x.fillStyle = OURO;
  x.fill();
  x.fillStyle = '#1a1405';
  x.textAlign = 'center';
  x.font = fonte(360, 900);
  x.fillText(String(k.n), 0, 88);
  x.fillStyle = '#fff';
  x.font = fonte(k.nome.length > 18 ? 74 : 92, 900);
  x.fillText(k.nome, 0, 320);
  x.restore();
}
function dedo(px: number, py: number, t: number) {
  if (t < -0.25 || t > 0.9) return;
  for (const d of [0, 0.18]) {
    const k = (t - d) / 0.6;
    if (k < 0 || k > 1) continue;
    x.strokeStyle = `rgb(255 255 255 / ${1 - k})`;
    x.lineWidth = 12;
    x.beginPath();
    x.arc(px, py, 20 + k * 110, 0, Math.PI * 2);
    x.stroke();
  }
  x.fillStyle = `rgb(255 255 255 / ${t > 0.6 ? (0.9 - t) * 3 : 0.9})`;
  x.beginPath();
  x.arc(px, py, t < 0 ? 34 - t * 120 : 34, 0, Math.PI * 2);
  x.fill();
}

interface Palco {
  scene: THREE.Scene;
  cam: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  renderer: THREE.WebGLRenderer;
}
let pinta: (t: number) => void = () => {};
let corte: Corte;
async function prepara(c: Corte) {
  corte = c;
  await Promise.all([600, 800, 900].map((p) => document.fonts.load(fonte(40, p), 'Água 123')));
  if (c.foto) {
    const im = new Image();
    im.src = c.foto;
    await im.decode();
    const deitada = im.width > im.height;
    const [a, b] = ROLA[c.cena] ?? [0, 1];
    pinta = (t) => {
      const u = t / c.dur;
      x.filter = 'blur(40px) brightness(45%)';
      const f = (ALTO * 1.3) / im.height;
      x.drawImage(im, (W - im.width * f) / 2, TOPO - ALTO * 0.15, im.width * f, im.height * f);
      x.filter = 'none';
      const w = deitada ? W * (1.02 + 0.65 * sai(u * 1.4)) : 900 + 40 * u;
      const h = (w * im.height) / im.width;
      const px = deitada ? (W - w) * 0.5 : (W - w) / 2;
      const folga = ALTO - h - 60;
      const s = sai((u - 0.12) / 0.8);
      const py = deitada ? TOPO + (ALTO - h) / 2 : TOPO + 30 + folga * (a + (b - a) * s);
      x.save();
      x.beginPath();
      x.roundRect(px, py, w, h, 44);
      x.clip();
      x.drawImage(im, px, py, w, h);
      x.restore();
    };
    return;
  }
  const g = window as unknown as {
    arcadeStage: Palco;
    palcoVideo: { MEXE: ((t: number) => void)[]; alvo: [number, number, number] };
  };
  const { scene, cam, renderer } = g.arcadeStage;
  const { MEXE } = g.palcoVideo;
  const alvo = new THREE.Vector3(...g.palcoVideo.alvo);
  const reta = cam instanceof THREE.PerspectiveCamera;
  const raio = cam.position.clone().sub(alvo);
  const [lado, perto] = [c.i % 2 ? 1 : -1, c.i % 3 ? 1 : -1];
  const sol = scene.children.find((o) => o instanceof THREE.DirectionalLight) as THREE.DirectionalLight;
  if (reta) {
    sol.shadow.mapSize.set(2048, 2048);
    sol.shadow.map?.dispose();
    sol.shadow.map = null;
    const v = Math.tan((cam.fov * Math.PI) / 360) * Math.max(1, (0.62 * c.asp) / (W / ALTO));
    cam.fov = (Math.atan(v) * 360) / Math.PI;
    cam.aspect = W / ALTO;
    cam.updateProjectionMatrix();
  }
  const ponto = new THREE.Vector3();
  pinta = (t) => {
    const u = t / c.dur - 0.5;
    for (const f of MEXE) f(t);
    if (reta) {
      const giro = new THREE.Vector3().copy(raio).applyAxisAngle(THREE.Object3D.DEFAULT_UP, lado * u * 0.26);
      cam.position.copy(alvo).addScaledVector(giro, 1 - perto * u * 0.16 + 0.12 * (1 - sai(t / 0.35)));
      cam.lookAt(alvo);
    } else {
      cam.zoom = 1.15 + 0.35 * (u + 0.5);
      cam.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate = true;
    }
    renderer.render(scene, cam);
    x.drawImage(renderer.domElement, 0, TOPO, W, ALTO);
    for (const [p, onde] of Object.entries(c.toques ?? {})) {
      const q = c.palavras.find((l) => l[0].startsWith(p));
      if (!q) continue;
      cam.updateMatrixWorld();
      ponto.set(...onde).project(cam);
      dedo(((ponto.x + 1) / 2) * W, TOPO + ((1 - ponto.y) / 2) * ALTO, c.de + t - q[1] - 0.1);
    }
  };
}
function quadro(t: number) {
  x.globalAlpha = 1;
  x.fillStyle = '#0b1018';
  x.fillRect(0, 0, W, H);
  x.save();
  x.beginPath();
  x.rect(0, TOPO, W, ALTO);
  x.clip();
  pinta(t);
  // A cena entra do escuro, bem depressa.
  x.fillStyle = `rgb(11 16 24 / ${0.7 * (1 - sai(t / 0.16))})`;
  x.fillRect(0, TOPO, W, ALTO);
  x.restore();
  x.textBaseline = 'alphabetic';
  moldura(corte, t);
  abertura(corte, t);
  etiqueta(corte, t);
  legenda(corte, corte.de + t);
  return tela.toDataURL('image/jpeg', 0.92);
}
Object.assign(window, { videoQuadro: { prepara, quadro } });
