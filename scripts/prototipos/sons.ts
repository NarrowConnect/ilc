// Página para ouvir os sons dos jogos, antes e agora (doc 44, seção 8). Montada por sons.mjs.
import { startScene, type SceneId } from '../../apps/web/src/sound/ambient';
import { SOUNDS } from '../../apps/web/src/sound/effects';
import { makeBus, pen, type Bus } from '../../apps/web/src/sound/engine';
import { drawHit, GAME_VOICES, nextRun, type How, type Voice } from '../../apps/web/src/sound/hits';
import { SOUNDS as OLD } from './sons-antes'; // a versão anterior, trazida por sons.mjs

type Id = keyof typeof GAME_VOICES;
let bus: (Bus & { ctx: AudioContext }) | null = null;
async function ready() {
  if (!bus) {
    const ctx = new AudioContext();
    bus = { ...makeBus(ctx, 0.7), ctx };
  }
  if (bus.ctx.state !== 'running') await bus.ctx.resume();
  return bus;
}
const now = async (s: keyof typeof SOUNDS) => {
  const b = await ready();
  SOUNDS[s](pen(b, b.fx));
};
const old = async (s: keyof typeof OLD) => {
  const b = await ready();
  OLD[s](pen(b, b.fx));
};
const hit = async (voice: Voice, how: How, run = 0) => {
  const b = await ready();
  drawHit(pen(b, b.fx), voice, how, run);
};

const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
const HOWS: [How | 'erro' | 'porPouco', string, string][] = [
  ['erro', 'Errou', 'Longe do certo'],
  ['porPouco', 'Quase!', 'Errou, mas faltou pouco'],
  ['pouco', 'Foi por pouco', 'Acertou no limite'],
  ['bom', 'Bom!', 'Acertou'],
  ['quase', 'Quase perfeito!', 'A melodia para antes do fim'],
  ['perfeito', 'Perfeito!', 'A melodia fecha no alto'],
];
const FIX: [keyof typeof OLD & keyof typeof SOUNDS, string, string][] = [
  ['carimbo', 'Carimbo', 'Fronteira, Banco, Acordo, Despacho'],
  ['erro', 'Erro', 'Todos os jogos'],
  ['pasta', 'Peça que encaixa', 'Mestre de Obras, Campo, Memória'],
  ['chave', 'Peça que gira', 'Rede da Cidade e Carga Encaixada'],
  ['racha', 'Desabamento', 'Ponte Firme, Água na Fumaça'],
];
const GAMES: [Id, string, SceneId?, SceneId?][] = [
  ['obras', 'Mestre de Obras'],
  ['banco', 'Mesa do Banco'],
  ['bau', 'Carga Encaixada', 'fabrica', 'doca'],
  ['carga', 'Rota da Carga', 'rua', 'estrada'],
  ['contradicao', 'Contradição'],
  ['coleta', 'Coleta Nacional', 'rua', 'madrugada'],
  ['dados', 'Dados da Nação'],
  ['fronteira', 'Posto de Fronteira'],
  ['fumaca', 'Água na Fumaça', 'agua', 'incendio'],
  ['indicacao', 'Siga a Indicação', 'rua', 'taxi'],
  ['linha', 'Linha de Montagem'],
  ['pistas', 'Siga as Pistas'],
  ['plantao', 'Plantão Médico', 'sala', 'hospital'],
  ['ponto', 'Ponto a Ponto', 'rua', 'onibus'],
  ['preco', 'Preço Justo'],
  ['radar', 'Vigia do Radar'],
  ['raiox', 'Raio-X'],
  ['rede', 'Rede da Cidade'],
  ['separacao', 'Separação Certa'],
  ['trajeto', 'Linha do Bairro', 'rua', 'praca'],
  ['transito', 'Trânsito Livre', 'rua', 'cruzamento'],
  ['troco', 'Troco Certo', 'rua', 'taxi'],
  ['vistoria', 'Vistoria Segura'],
];

$('#hows').innerHTML = HOWS.map(
  ([id, t, s]) =>
    `<button id="how-${id}" class="pad ${id}" data-how="${id}"><b>${t}</b><small>${s}</small></button>`,
).join('');
$('#fix').innerHTML = FIX.map(
  ([id, t, s]) =>
    `<li><div><b>${t}</b><small>${s}</small></div><button data-old="${id}" aria-label="${t}, antes">Antes</button><button data-now="${id}" aria-label="${t}, agora">Agora</button></li>`,
).join('');
$('#games').innerHTML = GAMES.map(
  ([id, t, a, b]) =>
    `<li><div><b>${t}</b></div>${id === 'bau' ? '' : `<button data-hit="${id}" aria-label="Acerto em ${t}">Acerto</button>`}${
      a
        ? `<button data-scene="${a}" aria-pressed="false" aria-label="Fundo de ${t}, antes">Fundo antes</button><button data-new data-scene="${b}" aria-pressed="false" aria-label="Fundo de ${t}, agora">Fundo agora</button>`
        : ''
    }</li>`,
).join('');

// Um fundo por vez, como no jogo.
let scene: { el: HTMLElement; stop: () => void } | null = null;
const hush = () => {
  scene?.stop();
  scene?.el.setAttribute('aria-pressed', 'false');
  scene = null;
};
async function background(el: HTMLElement, id: SceneId) {
  const same = scene?.el === el;
  hush();
  if (same) return;
  const b = await ready();
  const s = startScene(b, id);
  s.fill(1.6);
  const t = setInterval(() => s.fill(1.6), 1000);
  el.setAttribute('aria-pressed', 'true');
  scene = {
    el,
    stop: () => {
      clearInterval(t);
      s.stop();
    },
  };
}
document.addEventListener('visibilitychange', () => document.hidden && hush());

let run = 0;
const dots = () => {
  $('#run').innerHTML = Array.from(
    { length: 8 },
    (_, i) => `<i style="height:${12 + i * 4.8}px" class="${i < run ? 'on' : ''}"></i>`,
  ).join('');
};
dots();
let left = 0;
let timer = 0;
const second = () => {
  $('#left').textContent = `0:${String(left).padStart(2, '0')}`;
  $('#left').classList.toggle('low', left <= 3);
  if (!left) {
    clearInterval(timer);
    timer = 0;
    $('#time').textContent = 'Ouvir de novo';
    return;
  }
  void now(left <= 3 ? 'tiqueFinal' : 'tique');
  left--;
};

document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('button');
  if (!b) return;
  const d = b.dataset;
  if (d.how) void (d.how === 'erro' || d.how === 'porPouco' ? now(d.how) : hit('madeira', d.how as How));
  else if (d.old) void old(d.old as keyof typeof OLD);
  else if (d.now) void now(d.now as keyof typeof SOUNDS);
  else if (d.hit) void hit(GAME_VOICES[d.hit as Id], 'certo');
  else if (d.scene) void background(b, d.scene as SceneId);
  else if (b.id === 'right') {
    void hit('madeira', 'certo', run);
    run = Math.min(8, nextRun(run, 'certo'));
    dots();
  } else if (b.id === 'wrong') {
    void now('erro');
    run = 0;
    dots();
  } else if (b.id === 'time') {
    clearInterval(timer);
    left = 10;
    b.textContent = 'Recomeçar';
    void ready().then(second);
    timer = window.setInterval(second, 1000);
  }
});
