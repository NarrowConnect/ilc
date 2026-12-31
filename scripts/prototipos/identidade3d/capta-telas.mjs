/* global process, console, document, history, dispatchEvent, PopStateEvent */
// Copia as telas reais do jogo para a página dos estilos (doc 64). Antes, suba o jogo local (doc 48, seção 7).
// node capta-telas.mjs <saída> <rt.txt> telas
// node capta-telas.mjs <saída> <rt.txt> mapas <fuso> <dia|tarde|noite>   (o fuso muda a hora da cidade)
import fs from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const [saida, rt, modo, fuso = 'Pacific/Auckland', luz = 'dia'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] });
  const c = await b.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: modo === 'mapas' ? 2 : 1,
    reducedMotion: 'reduce',
    timezoneId: fuso,
    locale: 'pt-BR',
  });
  await c.addCookies([
    {
      name: 'nd_rt',
      value: fs.readFileSync(rt, 'utf8').trim(),
      domain: 'localhost',
      path: '/api/v1/auth',
      httpOnly: true,
      sameSite: 'Strict',
    },
  ]);
  const p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERRO', e.message));
  await p.goto('http://localhost:5173/');
  await p.waitForTimeout(3000);
  const ir = async (u, ms = 1300) => {
    await p.evaluate((x) => {
      history.pushState({}, '', x);
      dispatchEvent(new PopStateEvent('popstate'));
    }, u);
    await p.waitForTimeout(ms);
  };
  const guarda = async (n) => {
    const h = await p.evaluate(() => {
      const d = document.body.cloneNode(true);
      d.querySelectorAll('script').forEach((x) => x.remove());
      d.querySelectorAll('canvas').forEach((x) => {
        const v = document.createElement('div');
        v.className = `cv ${x.className}`;
        x.replaceWith(v);
      });
      return d.innerHTML;
    });
    fs.writeFileSync(`${saida}/${n}.html`, h);
  };
  /** Só o 3D, sem os botões por cima. */
  const mapa = async (n) => {
    await p.addStyleTag({ content: '.zzfoto *:not(canvas):not(:has(canvas)){visibility:hidden!important}' });
    await p.evaluate(() => document.documentElement.classList.add('zzfoto'));
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${saida}/cv-${n}.png` });
    await p.evaluate(() => document.documentElement.classList.remove('zzfoto'));
  };
  const toca = async (q, ms = 1000) => {
    await p.evaluate((x) => document.querySelector(x).click(), q);
    await p.waitForTimeout(ms);
  };
  if (modo === 'telas') {
    await guarda('inicio');
    await toca('[aria-label="Mais opções"]');
    await guarda('mais');
    await p.reload();
    await p.waitForTimeout(2500);
    for (const n of ['plano', 'jogos', 'bairro', 'cidadao', 'carteira', 'carreiras', 'medalhas']) {
      await ir(`/${n}`);
      await guarda(n);
    }
    await ir('/ocorrencias');
    await guarda('chamados');
    await ir('/bairro');
    await toca('[role=tab]:nth-child(2)');
    await guarda('obra');
    await ir('/governo');
    await guarda('governo');
    for (const [i, n] of ['constituicao', 'eventos', 'ciencia', 'votacao', 'despesas'].entries()) {
      await toca(`[role=tab]:nth-child(${i + 2})`);
      await guarda(`gov-${n}`);
    }
  } else {
    await ir('/mundo', 9000);
    if (luz === 'dia') await guarda('mundo');
    await mapa(`mundo-${luz}`);
    if (luz === 'dia') {
      await toca('.city-menu-btn');
      await guarda('mundo-menu');
      await toca('.city-menu-btn');
      await toca('.map-tags [aria-label="Escola Nacional"]', 1300);
      await guarda('mundo-escola');
      await ir('/', 500);
      await ir('/mundo#terreno', 9000);
      await guarda('mundo-terreno');
      await ir('/conflito', 7000);
      await guarda('conflito');
      await mapa('conflito');
      fs.writeFileSync(
        `${saida}/todo.css`,
        await p.evaluate(() => [...document.querySelectorAll('style')].map((s) => s.textContent).join('\n')),
      );
    }
  }
  await b.close();
})();
