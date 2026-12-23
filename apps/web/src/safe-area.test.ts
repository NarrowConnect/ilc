/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = import.meta.dirname;
const read = (f: string) => readFileSync(join(SRC, f), 'utf8');
const cssFiles = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.css'));

/** Regra de um seletor exato (a última declarada vale). */
const rule = (css: string, selector: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((m) =>
      m[1]!
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split(',')
        .some((s) => s.trim() === selector),
    )
    .map((m) => m[2]!)
    .join('\n');

describe('barra de notificações do celular', () => {
  it('só tokens.css lê a altura da barra, com o valor do app Android antes do navegador', () => {
    expect(read('tokens.css')).toContain(
      '--safe-top: var(--safe-area-inset-top, env(safe-area-inset-top, 0px))',
    );
    for (const f of cssFiles.filter((f) => f !== 'tokens.css'))
      expect(read(f), f).not.toContain('safe-area-inset');
  });

  it.each([
    ['ui/ui.css', '.topbar'],
    ['ui/ui.css', '.toasts'],
    ['ui/ui.css', '.center-page'],
    ['ui/ui.css', '.center-page::before'],
    ['ui/ui.css', '.under-bar::before'],
    ['screens/World.css', '.topbar.overlay'],
    ['ui/feed.css', '.modal-head'],
    ['ui/feed.css', '.story-view'],
    ['ui/feed.css', '.sheet'],
  ])('%s %s desconta a barra', (file, selector) => {
    expect(rule(read(file), selector)).toContain('--safe-top');
  });
});

describe('barra de botões do celular', () => {
  it.each([
    ['ui/ui.css', '.bottom-nav'],
    ['ui/feed.css', '.sheet'],
    ['ui/feed.css', '.sheet-foot'],
    ['ui/feed.css', '.modal-body'],
    ['ui/feed.css', '.write'],
    ['ui/feed.css', '.story-view'],
  ])('%s %s desconta a barra', (file, selector) => {
    expect(rule(read(file), selector)).toContain('--safe-bottom');
  });
  it('janela alta rola: sem isto, o fim dela fica preso atrás da barra', () => {
    const css = read('ui/feed.css');
    expect(rule(css, '.sheet')).toContain('overflow-y: auto');
    expect(rule(css, '.sheet.tall')).not.toContain('overflow: hidden');
  });
});
