/* global Buffer, console, document, process */
// Cenas do bairro que evolui (doc 52): node scripts/prototipos/evolucao-3d.mjs <pasta> <quadros> [cena…].
// Com 1 quadro, grava uma foto de cada cena; com mais, os quadros do vídeo.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const aqui = import.meta.dirname;
const [out, qs, ...pedidas] = process.argv.slice(2);
const n = Number(qs);
const TAM = {
  capa: [1188, 520],
  mundo: [390, 844],
  obra: [1000, 420],
  empresa: [1000, 420],
  vila: [700, 340],
  movimento: [1188, 460],
  planta: [900, 900],
  esgoto: [1188, 460],
  seguranca: [1188, 340],
  'troca-1': [800, 520],
  'troca-2': [800, 520],
};
const AREAS = 'agricultura educacao energia industria infraestrutura saude computacao defesa ciencia'.split(
  ' ',
);
const todas =
  'capa vila obra-1 obra-2 obra-3 empresa-1 empresa-2 empresa-3 nivel-1 nivel-2 nivel-3 nivel-4 mundo porto navio trem aeroporto aviao obra empresa atributo-baixo atributo-alto pesquisa-antes pesquisa-depois troca-1 troca-2 planta quadra educacao seguranca ocorrencia quartel esgoto movimento porto-1 porto-2 porto-3 aeroporto-1 aeroporto-2 aeroporto-3 ' +
  'caixa posto feira coreto tratamento hospital armazem estacao porto teatro estadio aeroporto fazenda moinho padaria madeireira serraria marcenaria mineradora siderurgica maquinas agricultura educacao energia industria infraestrutura saude computacao defesa ciencia xerife delegacia bombeiros quartel creche tecnica esgoto trataesgoto'.replace(
    /(\w+)/g,
    'p-$1',
  );
const extras = (
  'a-viatura a-policial a-autobomba a-bombeiro a-ambulancia a-onibus a-crianca a-caminhao a-lixo a-jipe a-tropa a-drone ' +
  'pq-mecanizacao_agricola pq-irrigacao pq-agricultura_precisao pq-manejo_florestal pq-educacao_basica pq-formacao_tecnica pq-universidades_avancadas pq-pos_graduacao pq-rede_eletrica pq-energia_renovavel pq-hidreletrica pq-rede_inteligente pq-automacao_industrial pq-logistica_industrial pq-metalurgia_avancada pq-industria_integrada pq-rodovias_modernas pq-ferrovias_modernas pq-portos_modernos pq-cidades_inteligentes pq-saneamento pq-vacinacao_em_massa pq-medicina_avancada pq-biotecnologia pq-computacao_basica pq-redes_de_dados pq-inteligencia_artificial pq-criptografia pq-comunicacoes_seguras pq-doutrina_defesa pq-logistica_militar pq-ciberdefesa pq-inteligencia_estrategica pq-astronomia pq-satelites pq-lancadores_orbitais pq-estacao_orbital'
).split(' ');
const web = path.join(aqui, '../../apps/web');
const s = spawn(path.join(web, 'node_modules/.bin/vite'), ['--config', path.join(aqui, 'vite.config.mjs')], {
  cwd: web,
  detached: true,
});
s.stderr.on('data', (d) => console.error(String(d)));
await new Promise((ok) => s.stdout.on('data', (d) => /Local/.test(String(d)) && ok()));
try {
  const b = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const fila = pedidas.length ? pedidas : [...todas.split(' '), ...extras];
  const trabalha = async () => {
    for (let c = fila.shift(); c; c = fila.shift()) {
      const [width, height] =
        n > 1
          ? [960, 540]
          : (TAM[c] ??
            (AREAS.includes(c.slice(2))
              ? [480, 125]
              : /^(p|pq|a)-/.test(c)
                ? [360, 175]
                : c.startsWith('nivel')
                  ? [900, 412]
                  : [800, 450]));
      const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: n > 1 ? 1 : 2 });
      p.on('pageerror', (e) => console.log(c, 'ERRO', e.message));
      await p.goto(`http://localhost:5190/evolucao-3d.html?cena=${c}`);
      await p
        .waitForFunction(() => document.title === 'pronto', null, { timeout: 30000 })
        .catch(() => console.log(c, 'não terminou'));
      for (let i = 0; i < n; i++) {
        const j = await p.evaluate(
          ([i, n]) => {
            if (n > 1) globalThis.desenha(i / n);
            return document.getElementById('c').toDataURL('image/jpeg', 0.9);
          },
          [i, n],
        );
        const nome = n > 1 ? `${c}-${String(i).padStart(3, '0')}.jpg` : `${c}.jpg`;
        fs.writeFileSync(path.join(out, nome), Buffer.from(j.split(',')[1], 'base64'));
      }
      await p.close();
    }
  };
  await Promise.all([1, 2, 3].map(trabalha));
  await b.close();
} finally {
  process.kill(-s.pid);
}
