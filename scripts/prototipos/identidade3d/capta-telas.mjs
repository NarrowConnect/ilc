/* global process, console, document, history, location, dispatchEvent, PopStateEvent */
// Copia as telas reais do jogo para a página dos estilos (doc 64). Antes, suba o jogo local (doc 48, seção 7).
// node capta-telas.mjs <saída> <rt.txt> telas|mais|jogos|conflito|empresa   (cada parte num navegador, com o seu rt)
// node capta-telas.mjs <saída> - entrada   (sem entrar na conta)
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
  if (rt !== '-')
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
  /** Toca no último botão que começa com o texto (o de cima, quando há janela aberta). */
  const abre = async (t, ms = 1200) => {
    const ok = await p.evaluate((x) => {
      const l = [...document.querySelectorAll('button,a,[role=tab]')].filter((e) =>
        (e.getAttribute('aria-label') || e.innerText || '').replace(/\s+/g, ' ').trim().startsWith(x),
      );
      l.at(-1)?.click();
      return l.length;
    }, t);
    if (!ok) console.log('Não achei:', t);
    await p.waitForTimeout(ms);
  };
  /** Comemorações abertas no começo ficam por cima das telas: fecha todas. */
  const limpa = async () => {
    for (let i = 0; i < 6; i++) {
      const tem = await p.evaluate(() => {
        const e = [...document.querySelectorAll('button')].find((x) => x.innerText.trim() === 'Continuar');
        e?.click();
        return !!e;
      });
      if (!tem) break;
      await p.waitForTimeout(700);
    }
  };
  const deNovo = async () => {
    await p.evaluate(() => (location.href = '/'));
    await p.waitForTimeout(3000);
  };
  if (rt !== '-') {
    await ir('/carreiras', 2000);
    await limpa();
    await ir('/');
    await limpa();
  }
  if (modo === 'telas') {
    await guarda('inicio');
    await toca('[aria-label="Mais opções"]');
    await guarda('mais');
    await deNovo();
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
  } else if (modo === 'mais') {
    for (const n of [
      'copa',
      'projetos',
      'esquadrao',
      'infiltrados',
      'justica',
      'perfil',
      'recursos',
      'porto',
      'aeroporto',
      'enfeites',
    ]) {
      await ir(`/${n}`);
      await guarda(n);
    }
    await ir('/perfil');
    await abre('Ver meu perfil');
    await guarda('publico');
    for (const [t, n] of [
      ['Biblioteca', 'car-ler'],
      ['Habilidades', 'car-arvore'],
      ['Missões do dia', 'car-missoes'],
    ]) {
      await ir('/');
      await ir('/carreiras');
      // A primeira carreira da lista, não a última.
      await p.evaluate(
        (x) =>
          [...document.querySelectorAll('button')]
            .find((e) => (e.getAttribute('aria-label') || e.innerText).trim().startsWith(x))
            ?.click(),
        t,
      );
      await p.waitForTimeout(1300);
      await guarda(n);
    }
    await deNovo();
    await abre('Criar');
    await abre('Publicação');
    await guarda('criar');
    await deNovo();
    await abre('Comentários: 1');
    await guarda('comentarios');
    await deNovo();
    await abre('Avisos');
    await guarda('avisos');
  } else if (modo === 'jogos') {
    const jogo = async (nome, n, passos, ms, foto) => {
      if (process.argv[6] && luz !== n) return;
      await deNovo();
      await ir('/jogos');
      await abre(nome, 1800);
      await guarda(`j-${n}`);
      for (const t of passos) await abre(t, 1300);
      await p.waitForTimeout(ms);
      await guarda(`j-${n}-jogo`);
      if (foto) await mapa(`j-${n}`);
    };
    await jogo('Jogar', 'quiz', ['Começar'], 1500);
    await jogo('Despacho', 'despacho', ['Começar'], 1500);
    await jogo('Memória', 'memoria', ['Começar'], 6000);
    await jogo('Mestre de Obras', 'obras', ['Começar'], 4500, 1);
    await jogo('Feira Nacional', 'feira', ['Fase 1,', 'Jogar'], 5000);
  } else if (modo === 'conflito') {
    for (const [t, n] of [
      ['Serviços', 'servicos'],
      ['Evolução', 'evolucao'],
      ['Comando', 'comando'],
      ['Nações', 'nacoes'],
    ]) {
      await ir('/');
      await ir('/conflito', 4500);
      await abre(t, 2000);
      await guarda(`con-${n}`);
    }
  } else if (modo === 'empresa') {
    for (const n of ['producao', 'mercado', 'equipe', 'dinheiro', 'contas']) {
      await ir('/');
      await ir(`/mundo#empresa/${luz}/${n}`, 6000);
      await guarda(`emp-${n}`);
    }
  } else if (modo === 'entrada') {
    await guarda('entrar');
  } else {
    await ir('/mundo', 9000);
    await limpa();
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
