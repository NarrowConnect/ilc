/* global process, console, URL */
// Monta o protótipo em duas páginas prontas: node scripts/prototipos/melhorias.mjs <saída> [pasta das telas]
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const web = fileURLToPath(new URL('../../apps/web/', import.meta.url));
const here = fileURLToPath(new URL('.', import.meta.url));
const vite = createRequire(web + 'package.json').resolve('vite');
const { build } = createRequire(vite)('esbuild');
const [out, telas] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const shots = {};
if (telas)
  for (const f of readdirSync(telas))
    shots[f.split('.')[0]] = `data:image/webp;base64,${readFileSync(`${telas}/${f}`, 'base64')}`;

const font = readFileSync(
  `${web}node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2`,
  'base64',
);
const face = `@font-face{font-family:'Archivo Variable';font-weight:100 900;font-stretch:62% 125%;font-display:swap;src:url(data:font/woff2;base64,${font}) format('woff2')}`;

// Numa moldura fechada o navegador nega o armazenamento: aí ele vira memória da própria página.
const memory = `try{localStorage.length}catch{const m=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>void m.set(k,String(v)),removeItem:k=>void m.delete(k)}})}`;

async function page(entry, title, about) {
  const r = await build({
    entryPoints: [here + entry],
    bundle: true,
    write: false,
    minify: true,
    format: 'iife',
    target: 'es2022',
    jsx: 'automatic',
    outdir: out,
    nodePaths: [web + 'node_modules'],
    alias: { '@nd/shared': here + 'melhorias-regras.ts' },
    // Só o alfabeto latino da fonte; os arquivos de som gravados não entram.
    loader: { '.webp': 'dataurl', '.woff2': 'dataurl', '.mp3': 'empty', '.webm': 'empty', '.ogg': 'empty' },
    define: { TELAS: '__TELAS', 'import.meta.env': '{}', 'process.env.NODE_ENV': '"production"' },
    banner: entry === 'melhorias.tsx' ? { js: `const __TELAS=${JSON.stringify(shots)};` } : {},
    // A Feira e os Balões já foram refeitos: ficam fora do protótipo.
    plugins: [
      {
        name: 'fora',
        setup(b) {
          b.onLoad({ filter: /arcade[/](Feira|Baloes)[.]tsx$/ }, () => ({
            contents: 'export const Feira = () => null, Baloes = Feira;',
          }));
        },
      },
    ],
    logLevel: 'warning',
  });
  const js = r.outputFiles.find((f) => f.path.endsWith('.js')).text.replaceAll('</script', '<\\/script');
  const css = r.outputFiles.find((f) => f.path.endsWith('.css')).text;
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>${title}</title>
<meta name="claude:search" content="${about}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${face}${css}</style>
</head>
<body><div id="root"></div><script>${memory}</script><script>${js}</script></body>
</html>
`;
}
const lista = await page(
  'melhorias.tsx',
  'Protótipo dos jogos melhorados',
  'Protótipo jogável de 31 mini jogos em 3D, com cinco níveis cada. A pessoa vê a tela e a novidade de cada jogo, joga no nível que quiser, marca se aprova ou quer mudar e copia a avaliação. Fundo escuro com botões dourados.',
);
const jogo = await page(
  'melhorias-jogo.tsx',
  'Jogo',
  'Uma partida de um dos mini jogos do protótipo, em tela cheia.',
);
writeFileSync(`${out}/index.html`, lista);
writeFileSync(`${out}/jogo.html`, jogo);
console.log('index', lista.length >> 10, 'KB; jogo', jogo.length >> 10, 'KB');
