/* global console, process, URL */
// Monta as páginas do Claude Design: node scripts/prototipos/identidade/build.mjs <pasta de saída> [enderecos.json]
// Sem os endereços, as imagens ficam como /img/<nome>.jpg.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { main } from './telas.mjs';
import { CSS } from './css.mjs';
import { js, pecas } from './pecas.mjs';
const [saida = 'saida', enderecos] = process.argv.slice(2);
const urls = enderecos ? JSON.parse(readFileSync(enderecos)) : {};
const logica = readFileSync(new URL('./logica.txt', import.meta.url), 'utf8');
mkdirSync(saida, { recursive: true });
const FONT =
  '<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400..900&family=Courier+Prime:wght@700&family=Londrina+Solid:wght@400;900&display=swap" rel="stylesheet">';
const wrap = (title, body, js, w, h, props = {}) =>
  `<!doctype html>\n<html lang="pt-BR">\n<head>\n<meta charset="utf-8">\n<title>${title}</title>\n<script src="./support.js"></script>\n</head>\n<body>\n<x-dc>\n<helmet>\n${FONT}\n<style>${CSS}</style>\n</helmet>\n${body}\n</x-dc>\n<script type="text/x-dc" data-dc-script data-props='${JSON.stringify({ ...props, $preview: { width: w, height: h } })}'>\n${js}</script>\n</body>\n</html>\n`;
const out = {
  Main: wrap('Protótipo do jogo', main(), logica, 390, 844, {
    start: {
      editor: 'enum',
      default: 'inicio',
      options: ['inicio', 'plano', 'mundo', 'conflito', 'governo', 'cidadao', 'mais', 'jogo'],
    },
  }),
};
out.Pecas = wrap('Peças do jogo', pecas(), js, 1240, 1010);
for (const [nome, x] of Object.entries(out))
  writeFileSync(
    `${saida}/${nome}.dc.html`,
    x.replace(/%%(\w+)%%/g, (_, n) => urls[n] ?? `/img/${n}.jpg`),
  );
console.log(Object.keys(out).join(', '));
