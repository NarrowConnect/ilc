import { describe, expect, it } from 'vitest';
import { movesPlan } from './net';
import { newsTarget, planNews } from './plan-news';
import type { PlanData } from './today';

const item = (id: string, done: boolean) => ({
  id,
  icon: 'livro',
  title: id,
  description: '',
  route: '/x',
  done,
});
const plan = (areas: string[], steps: string[], extra: Partial<PlanData['daily']> = {}): PlanData => ({
  next: { icon: 'jogo', title: 'Jogar', detail: '', label: 'Ir', route: '/jogos' },
  daily: {
    areas: ['estudo', 'jogo', 'economia', 'convivio'].map((a) => item(a, areas.includes(a))),
    done: Math.min(3, areas.length),
    need: 3,
    units: 1,
    claimed: false,
    ...extra,
  },
  journey: {
    steps: ['terreno', 'quiz'].map((s) => item(s, steps.includes(s))),
    units: 3,
    complete: steps.length === 2,
    claimed: false,
  },
  wins: [],
});

describe('aviso do plano', () => {
  it('abrir o app não avisa nada', () => {
    expect(planNews(null, plan(['estudo'], ['quiz']))).toBeNull();
    expect(planNews(plan(['estudo'], []), plan(['estudo'], []))).toBeNull();
  });
  it('diz a área que contou e o que vem depois', () => {
    expect(planNews(plan([], []), plan(['estudo'], []))).toMatchObject({
      id: 'area:estudo',
      detail: 'Agora: Jogar',
      done: 1,
      need: 3,
    });
  });
  it('o primeiro passo vale mais que a área, e o dia completo vale mais que tudo', () => {
    expect(planNews(plan([], []), plan(['estudo'], ['quiz']))?.id).toBe('passo:quiz');
    expect(
      planNews(plan(['jogo', 'economia'], []), plan(['jogo', 'economia', 'estudo'], ['quiz'])),
    ).toMatchObject({
      id: 'dia',
      route: '/plano',
    });
  });
  it('dia novo e área extra depois do prêmio não avisam', () => {
    expect(planNews(plan(['estudo'], []), plan([], []))).toBeNull();
    const full = plan(['estudo', 'jogo', 'economia'], []);
    expect(planNews(full, plan(['estudo', 'jogo', 'economia', 'convivio'], []))).toBeNull();
  });
  it('não leva para a tela em que a pessoa já está', () => {
    expect(newsTarget('/jogos', '/jogos')).toBe('/plano');
    expect(newsTarget('/mundo#terreno', '/mundo')).toBe('/mundo#terreno');
    expect(newsTarget('/jogos', '/')).toBe('/jogos');
  });
  it('só gravações que contam pedem o plano de novo', () => {
    for (const p of [
      '/sessions/a/finish',
      '/builds',
      '/companies/a/runs',
      '/feed/posts',
      '/feed/posts/a/comments',
    ])
      expect(movesPlan(p), p).toBe(true);
    for (const p of ['/feed/posts/a/like', '/feed/stories/a/view', '/me/profile', '/feed/notifications/read'])
      expect(movesPlan(p), p).toBe(false);
  });
});
