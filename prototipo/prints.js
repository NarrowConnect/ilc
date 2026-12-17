// Gera os prints: uma imagem por tela (prints/NN.png) e a prancha completa (prints/prancha.png).
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const out = path.join(__dirname, 'prints'); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1900, height: 1200 }, deviceScaleFactor: 2 });
  await p.goto('file://' + path.join(__dirname, 'index.html'), { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  for (const id of await p.$$eval('.shot', els => els.map(e => e.id))) {
    await (await p.$('#' + id)).screenshot({ path: path.join(out, id.slice(1) + '.png') });
  }
  await p.setViewportSize({ width: 1900, height: 1200 });
  await p.screenshot({ path: path.join(out, 'prancha.png'), fullPage: true });
  await b.close(); console.log('ok');
})();
