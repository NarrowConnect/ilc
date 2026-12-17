// Gera Prototipo_Nacao_Digital_Telas.pdf a partir dos prints (rode prints.js antes).
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const img = f => 'data:image/' + (f.endsWith('.jpg') ? 'jpeg' : 'png') + ';base64,' + fs.readFileSync(path.join(__dirname, f)).toString('base64');
const J = [
  ['A', 'Entrada na nação', 'Cadastro livre, sem prova e sem obrigação de carreira', ['01','02','03']],
  ['B', 'Dia a dia: jogar, ganhar e acompanhar', 'Renda em Democratas; mérito e moeda permanecem separados', ['04','05','06','07']],
  ['C', 'Identidade e carreira', 'Indicadores independentes · carreira opcional por prova e XP', ['08','09','10']],
  ['D', 'Mundo e economia', 'Mapa compartilhado, mercado gerenciado e empresas de jogadores', ['11','12','13']],
  ['E', 'Nação: participação, pesquisa e defesa', 'Voto livre, ciência coletiva e defesa opcional', ['14','15','16']],
  ['F', 'Justiça e mérito', 'Advertência com defesa, recurso independente e reconhecimento', ['17','18','19']],
];
const css = `@page{size:A4 landscape;margin:0}*{margin:0;padding:0;box-sizing:border-box}
body{font-family:Inter,Arial,sans-serif;color:#F1F5F9;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pg{width:297mm;height:210mm;background:#050B14;padding:11mm 14mm 9mm;display:flex;flex-direction:column;page-break-after:always;position:relative}
.pg:last-child{page-break-after:auto}
.hd{display:flex;align-items:center;gap:10px;border-bottom:1px solid #1E3459;padding-bottom:6mm;margin-bottom:6mm}
.hd b{font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:26px;background:#D4AF37;color:#050B14;border-radius:5px;padding:0 9px;line-height:1.25}
.hd h2{font-family:'Barlow Condensed',sans-serif;font-size:24px;letter-spacing:1.5px;text-transform:uppercase;color:#D4AF37}
.hd span{margin-left:auto;font-size:11px;color:#94A3B8}
.shots{flex:1;display:flex;justify-content:center;gap:9mm;min-height:0}
.shots img{height:100%;width:auto}
.ft{font-size:9px;color:#64748B;display:flex;justify-content:space-between;margin-top:4mm}
.cover{justify-content:center;align-items:center;text-align:center;background:radial-gradient(circle at 50% 35%,#12223f 0%,#050B14 70%)}
.cover img{width:46mm;height:46mm;border-radius:50%;box-shadow:0 0 0 2px #997A15}
.cover h1{font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:58px;letter-spacing:2px;color:#F3E5AB;margin-top:8mm;line-height:1}
.cover .sub{font-family:'Barlow Condensed',sans-serif;font-size:22px;letter-spacing:3px;text-transform:uppercase;color:#D4AF37;margin-top:3mm}
.cover p{max-width:190mm;color:#CBD5E1;font-size:13px;margin-top:7mm;line-height:1.55}
.idx{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm;margin-top:9mm;width:240mm;text-align:left}
.idx div{border:1px solid #1E3459;background:#0B1629;border-radius:8px;padding:3.5mm 4mm}
.idx strong{font-family:'Barlow Condensed',sans-serif;font-size:15px;color:#F3E5AB;display:block}
.idx em{font-style:normal;font-size:10px;color:#94A3B8}
.idx i{font-style:normal;font-family:'Bebas Neue',sans-serif;color:#D4AF37;font-size:17px;margin-right:5px}`;
let html = `<!DOCTYPE html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Barlow+Condensed:wght@600;700&family=Inter:wght@400;600&display=swap" rel="stylesheet"><style>${css}</style></head><body>
<section class="pg cover"><img src="${img('logo.jpg')}"><h1>Projeto Nação Digital</h1><div class="sub">Protótipo de telas · jornada do cidadão</div>
<p>19 telas do aplicativo do ILC organizadas em seis jornadas, do cadastro à participação popular. Em cada tela, o ponto dourado indica a ação do usuário; abaixo, a regra do planejamento que ela aplica e a seção correspondente na compilação. Personagem de exemplo: Helena Vargas · DG-000142. Universo fictício; Democratas são moeda exclusivamente virtual e todos os valores são ilustrativos.</p>
<div class="idx">${J.map(([l,t,s,n]) => `<div><strong><i>${l}</i>${t}</strong><em>Telas ${n[0]}–${n[n.length-1]} · ${s}</em></div>`).join('')}</div></section>`;
J.forEach(([l,t,s,n], k) => {
  html += `<section class="pg"><div class="hd"><b>${l}</b><h2>${t}</h2><span>${s}</span></div>
<div class="shots">${n.map(x => `<img src="${img('prints/' + x + '.png')}">`).join('')}</div>
<div class="ft"><span>Projeto Nação Digital · Protótipo de telas · 17/12/2026</span><span>${k + 2} / ${J.length + 1}</span></div></section>`;
});
html += '</body></html>';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent(html, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
  const out = path.join(__dirname, 'Prototipo_Nacao_Digital_Telas.pdf');
  await p.pdf({ path: out, format: 'A4', landscape: true, printBackground: true });
  await b.close(); console.log(out, fs.statSync(out).size);
})();
