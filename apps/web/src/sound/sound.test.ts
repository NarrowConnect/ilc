import { describe, expect, it } from 'vitest';
import { SERVICE_IDS } from '@nd/shared';
import { cityScene, GAME_SCENES, SCENES, SERVICE_SCENES, warScene } from './ambient';
import { SOUNDS } from './effects';
import { readPrefs, type Pen } from './engine';
import { drawHit, GAME_VOICES, lift, nextRun, tickSound, VOICES, type How, type Voice } from './hits';

const store = (o: Record<string, string>) => ({ getItem: (k: string) => o[k] ?? null });
/** Anota o que cada som pede ao aparelho: valor fora do que ele aceita quebraria só no celular. */
function spy() {
  const calls: { f: number; at: number; len: number; vol: number }[] = [];
  const pen: Pen = {
    note: (f, at, len, _w, vol = 0.16, to = f) => {
      calls.push({ f, at, len, vol }, { f: to, at, len, vol });
    },
    hiss: (f, at, len, vol, o) => {
      calls.push({ f, at, len, vol }, { f: o?.to ?? f, at, len, vol });
    },
  };
  return { calls, pen };
}
const sane = (c: ReturnType<typeof spy>['calls']) => {
  expect(c.length).toBeGreaterThan(0);
  for (const x of c) {
    expect(x.f).toBeGreaterThan(20);
    expect(x.f).toBeLessThan(12_000);
    expect(x.at).toBeGreaterThanOrEqual(0);
    expect(x.len).toBeGreaterThan(0);
    expect(x.vol).toBeGreaterThan(0);
    expect(x.vol).toBeLessThanOrEqual(0.4);
  }
};

describe('som do aplicativo (doc 44)', () => {
  it('a escolha antiga do Infiltrados continua valendo', () => {
    expect(readPrefs(store({ nd_som_infiltrados: '0' })).on).toBe(false);
    expect(readPrefs(store({})).on).toBe(true);
    expect(readPrefs(store({ nd_som_infiltrados: '0', nd_som: '{"on":true}' })).on).toBe(true);
  });
  it('preferência estragada volta ao padrão', () => {
    expect(readPrefs(store({ nd_som: 'x' })).volume).toBe(0.7);
    expect(readPrefs(store({ nd_som: '{"volume":9,"ambient":"sim"}' }))).toMatchObject({
      volume: 0.7,
      ambient: true,
    });
  });
  it('todo efeito é curto e tem valores que o aparelho aceita', () => {
    for (const [id, make] of Object.entries(SOUNDS)) {
      const { calls, pen } = spy();
      make(pen);
      sane(calls);
      expect(Math.max(...calls.map((c) => c.at + c.len)), id).toBeLessThan(2.5);
    }
  });
  it('todo acontecimento do ambiente é baixo e espaçado', () => {
    for (const s of Object.values(SCENES))
      for (const e of s.events) {
        const { calls, pen } = spy();
        e.make(pen, 0);
        sane(calls);
        expect(Math.max(...calls.map((c) => c.vol))).toBeLessThanOrEqual(0.15);
        expect(e.every[0]).toBeGreaterThan(0.5);
      }
  });
  it('cada mini jogo tem um fundo que toca', () => {
    expect(Object.keys(SERVICE_SCENES).sort()).toEqual([...SERVICE_IDS].sort());
    for (const [id, scene] of Object.entries({ ...GAME_SCENES, ...SERVICE_SCENES }))
      expect(SCENES[scene].layers.length, id).toBeGreaterThan(0);
  });
  it('a cidade muda com a hora, e a guerra com o clima e as batalhas', () => {
    expect([5, 6, 12, 18, 19].map(cityScene)).toEqual([
      'cidadeNoite',
      'cidadeDia',
      'cidadeDia',
      'cidadeDia',
      'cidadeNoite',
    ]);
    expect(warScene('tempestades', 0)).toBe('guerraChuva');
    expect(warScene('tempestades', 2)).toBe('batalha');
    expect(warScene(undefined, 0)).toBe('guerra');
  });
  it('acerto de qualquer material é curto, mesmo no tom mais alto', () => {
    for (const voice of Object.keys(VOICES) as Voice[])
      for (const how of ['certo', 'perfeito', 'quase', 'bom', 'pouco'] as How[]) {
        const { calls, pen } = spy();
        drawHit(pen, voice, how, 99);
        sane(calls);
        expect(Math.max(...calls.map((c) => c.at + c.len)), `${voice} ${how}`).toBeLessThan(1);
      }
    expect(Object.keys(GAME_VOICES).sort()).toEqual(Object.keys(GAME_SCENES).sort());
  });
  it('acertos seguidos sobem de tom até uma oitava; o "bom" segura e o "foi por pouco" recomeça', () => {
    const tones = [0, 1, 2, 3, 4, 5, 6, 7].map(lift);
    expect(tones).toEqual([...tones].sort((a, b) => a - b));
    expect([lift(0), lift(7), lift(50)]).toEqual([1, 2, 2]);
    expect((['certo', 'perfeito', 'quase', 'bom', 'pouco'] as How[]).map((h) => nextRun(3, h))).toEqual([
      4, 4, 4, 3, 0,
    ]);
  });
  it('o tempo só soa no fim, e muda nos três últimos segundos', () => {
    expect([30, 11, 10, 4, 3, 1, 0].map((s) => tickSound(s, 10))).toEqual([
      null,
      null,
      'tique',
      'tique',
      'tiqueFinal',
      'tiqueFinal',
      null,
    ]);
  });
});
