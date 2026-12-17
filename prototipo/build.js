// Monta prototipo/index.html a partir de telas.src.html: ícones Lucide embutidos e logo em base64.
// Uso: node prototipo/build.js <pasta dos ícones lucide-static>
const fs = require('fs'), path = require('path');
const iconDir = process.argv[2];
const src = fs.readFileSync(path.join(__dirname, 'telas.src.html'), 'utf8');
const logo = fs.readFileSync(path.join(__dirname, 'logo.jpg')).toString('base64');
const out = src
  .replace(/\{\{logo\}\}/g, 'data:image/jpeg;base64,' + logo)
  .replace(/<i data-i="([a-z0-9-]+)"([^>]*)><\/i>/g, (_, n, rest) => {
    const svg = fs.readFileSync(path.join(iconDir, n + '.svg'), 'utf8')
      .replace(/<!--[\s\S]*?-->/g, '').replace(/\s+class="[^"]*"/, '').trim();
    return svg.replace('<svg', `<svg class="ic"${rest}`);
  });
fs.writeFileSync(path.join(__dirname, 'index.html'), out);
console.log('ok', out.length);
