import { describe, expect, it } from 'vitest';
import { WORLD_KINDS } from '../world.js';
import {
  ALL_ARCADE,
  ARCADE_GAMES,
  ARCADE_LEVELS,
  BadPlay,
  baloes,
  baloesShoot,
  baloesStart,
  acordoReact,
  ACORDO_PLANS,
  bancoStart,
  bancoStep,
  linhaAt,
  LINHA,
  misturaCheck,
  ponteNeed,
  ponteStress,
  PONTE_BEAMS,
  radarAnswer,
  feira,
  feiraMoves,
  feiraStart,
  feiraSwap,
  seeded,
  coleta,
  coletaBest,
  coletaFar,
  coletaNext,
  plantao,
  plantaoAnswer,
  raiox,
  RAIOX_PARTS,
  separacao,
  separacaoFresh,
  separacaoTime,
  misturaMarks,
  offerLevel,
  pistas,
  pistasLeft,
  pistasMaybe,
  fumacaStart,
  fumacaBlast,
  fumacaReady,
  fumacaTick,
  FUMACA,
  cargaRisk,
  cargaStart,
  cargaTick,
  type CargaPublic,
  type FumacaPublic,
  transitoOpen,
  transitoStart,
  transitoTick,
  TRANSITO,
} from './index.js';
import { bots } from './bots.js';
import { indicacaoAnswer, indicacaoText, type IndicacaoPublic } from './indicacao.js';
import { pontoNeed, pontoOver, pontoStart, pontoTick, type PontoPublic } from './ponto.js';
import { TROCO, trocoBest, trocoDue, type TrocoPublic } from './troco.js';
import { type TrajetoPublic } from './trajeto.js';

/** Poucas partidas bastam para o teste; a tabela do doc 42 usa mais. */
const PLAYS = process.env.ARCADE_TABLE ? 100 : 8;
const run = (id: string, level: number, skill: number, seed: number) => {
  const g = ALL_ARCADE.find((x) => x.id === id)!;
  const { pub, secret } = g.setup(seeded(seed), level);
  // O que o servidor guarda passa pelo banco como JSON.
  const wire = JSON.parse(JSON.stringify({ pub, secret })) as { pub: unknown; secret: unknown };
  const moves = bots[id]!(pub as never, skill, seeded(seed * 31 + 7), secret as never);
  return { g, ...wire, moves, out: g.replay(wire.pub, wire.secret, moves) };
};
const mean = (id: string, level: number, skill: number) => {
  let sum = 0;
  for (let i = 1; i <= PLAYS; i++) sum += run(id, level, skill, i * 7919).out.score;
  return sum / PLAYS;
};

describe('novos mini jogos: regras (doc 41)', () => {
  it('cada jogo abre num prédio que existe no Mundo', () => {
    const kinds = new Set(WORLD_KINDS.map((k) => k.kind));
    for (const g of ALL_ARCADE) expect(kinds.has(g.building), g.id).toBe(true);
    expect(new Set(ALL_ARCADE.map((g) => g.id)).size).toBe(30);
  });

  for (const g of ALL_ARCADE) {
    it(`${g.title}: refazer os mesmos toques dá a mesma nota`, () => {
      const a = run(g.id, 2, 0.8, 42);
      expect(a.g.replay(a.pub, a.secret, JSON.parse(JSON.stringify(a.moves)))).toEqual(a.out);
      expect(a.out.playMs / 1000).toBeLessThan(g.maxSeconds);
    });

    it(`${g.title}: quem joga com atenção passa, e quem se distrai rende menos`, () => {
      // Nos jogos com fases, as primeiras são de aprender e quase todos vencem: mede no meio do mapa.
      const levels = g.phases ? [5, 20, 30] : ARCADE_LEVELS;
      const table = levels.map((l) => [mean(g.id, l, 1), mean(g.id, l, 0)]);
      if (process.env.ARCADE_TABLE)
        console.log(g.id, table.map((r) => r.map(Math.round).join('/')).join('  '));
      for (const [good, bad] of table) {
        // Folga sobre a nota mínima (60): com 8 partidas a média oscila alguns pontos.
        expect(good).toBeGreaterThanOrEqual(66);
        expect(bad).toBeLessThan(good!);
      }
    }, 90_000);

    it(`${g.title}: recusa toque impossível e formato estranho`, () => {
      const { pub, secret } = run(g.id, 1, 1, 9);
      for (const bad of [
        null,
        {},
        'x',
        [[1, 2, 3, 4, 5]],
        ['a'],
        [{ score: 100 }],
        [1e9],
        Array(5000).fill(0),
      ])
        expect(() => g.replay(pub, secret, bad), JSON.stringify(bad)?.slice(0, 30)).toThrow(BadPlay);
    });
  }

  it('Posto de Fronteira: responder sempre igual não chega à nota mínima', () => {
    const g = ARCADE_GAMES[0]!;
    for (let i = 1; i < 200; i++) {
      const { pub, secret } = g.setup(seeded(i), 3);
      for (const all of [0, 1]) expect(g.replay(pub, secret, Array(7).fill(all)).score).toBeLessThan(60);
      expect(JSON.stringify(pub)).not.toContain('broken');
    }
  });

  it('dois jogos por carreira', () => {
    const per = new Map<string, number>();
    for (const g of ALL_ARCADE) if (g.career) per.set(g.career, (per.get(g.career) ?? 0) + 1);
    expect([...per.values()]).toEqual([2, 2, 2, 2, 2, 2]);
  });

  it('três derrotas seguidas oferecem o nível anterior, sem fechar o que já abriu', () => {
    const lost = (n: number, level: number, score = 30) =>
      Array.from({ length: n }, () => ({ level, score }));
    const best = [90, 85, 40];
    expect(offerLevel(best, [])).toBe(3);
    expect(offerLevel(best, lost(2, 3))).toBe(3);
    expect(offerLevel(best, lost(3, 3))).toBe(2);
    // Passar no meio zera a conta; ir muito bem embaixo sobe de novo.
    expect(offerLevel(best, [...lost(2, 3), ...lost(1, 3, 65), ...lost(2, 3)])).toBe(3);
    expect(offerLevel(best, [...lost(3, 3), ...lost(1, 2, 90)])).toBe(3);
    expect(offerLevel([], lost(9, 1))).toBe(1);
  });

  it('Siga as Pistas: um lugar só serve, em qualquer jeito de ler a pista', () => {
    for (let i = 1; i <= 60; i++) {
      const { pub } = pistas.setup(seeded(i * 13), ((i % 5) + 1) as 1);
      for (const c of pub.cases) {
        expect(pistasLeft(pub.w, c.cells, c.clues)).toHaveLength(1);
        expect(pistasMaybe(pub.w, c.cells, c.clues)).toEqual(pistasLeft(pub.w, c.cells, c.clues));
      }
    }
  });

  it('Mistura Certa: as marcas seguem a ordem do teste', () => {
    expect(misturaMarks([0, 1, 2, 3], [0, 2, 5, 3])).toEqual([2, 1, 0, 2]);
  });

  it('Água na Fumaça: fogo apagado desliga a mangueira, e o jato forte acha o maior fogo', () => {
    const { pub } = ALL_ARCADE.find((g) => g.id === 'fumaca')!.setup(seeded(3), 3);
    const s = fumacaStart();
    s.heat[4] = 100;
    s.heat[0] = 9000;
    s.aim = 4;
    while (s.heat[4]) fumacaTick(pub as FumacaPublic, s);
    expect(s.aim).toBe(-1);
    s.charge = FUMACA.charge;
    expect(fumacaReady(s)).toBe(true);
    const before = s.heat[0]!;
    fumacaBlast(s);
    expect(s.heat[0]!).toBeLessThan(before);
  });

  it('Rota da Carga: o medidor passa de 1 quando a carga perde, e só então', () => {
    const p: CargaPublic = {
      load: 'ovos',
      start: { x: 500, y: 0, heading: 0 },
      stops: [
        [500, 0],
        [4500, 0],
      ],
    };
    for (const steer of [0, 2, 3, 4])
      for (const pedal of [-1, 0, 1])
        for (let speed = 0; speed <= 26; speed++) {
          const s = { ...cargaStart(p), stage: 1 as const, steer, pedal, speed };
          // O pedal muda a velocidade antes da curva: perto do limite, meio passo de folga.
          if (Math.abs(speed - 17) < 1.3 || speed === 14) continue;
          const risk = cargaRisk(s);
          cargaTick(p, s);
          expect(s.cargo < 1000, `${steer} ${pedal} ${speed}`).toBe(risk >= 1);
        }
  });

  it('Trânsito Livre: só passa quem já chegou à faixa', () => {
    const s = transitoStart();
    const p = { seed: 1, cars: [[1, 0, 0]] as [number, number, 0][] };
    transitoOpen(s, 0);
    while (!s.passed) transitoTick(p, s);
    expect(s.tick).toBeGreaterThanOrEqual(1 + TRANSITO.reach);
  });

  it('Mistura Certa: conta cor repetida uma vez só', () => {
    expect(misturaCheck([0, 1, 2, 3], [0, 2, 1, 5])).toEqual({ right: 1, near: 2 });
    expect(misturaCheck([0, 0, 1, 2], [0, 3, 0, 0])).toEqual({ right: 1, near: 1 });
    expect(misturaCheck([4, 4, 4, 4], [4, 4, 4, 4])).toEqual({ right: 4, near: 0 });
  });

  it('Ponte Firme: as forças respeitam o equilíbrio e a ponte mínima cabe no material', () => {
    const plain = { tops: [1.5, 1.5, 1.5, 1.5], rust: [], load: 10 };
    const s = ponteStress(plain);
    // Peso no meio: metade em cada apoio. Na ponta, a diagonal leva 0,5 / sen, e está apertada (1,3).
    const sin = 1.5 / Math.sqrt(1.5 ** 2 + 0.8 ** 2);
    expect(s[2]![7]).toBeCloseTo((0.5 / sin) * 1.3, 6);
    expect(s[2]![0]).toBeCloseTo((0.5 * 0.8) / 1.5, 6);
    // Ponte igual dos dois lados, esforço igual dos dois lados.
    PONTE_BEAMS.slice(7).forEach((_, i) => expect(s[2]![7 + i]).toBeCloseTo(s[2]![14 - i]!, 6));
    const g = ALL_ARCADE.find((x) => x.id === 'ponte')!;
    for (let i = 1; i < 60; i++) {
      const pub = g.setup(seeded(i), ((i % 3) + 1) as 1 | 2 | 3).pub as never;
      expect(g.replay(pub, null, [ponteNeed(pub)]).score).toBe(100);
      expect(() => g.replay(pub, null, [Array(15).fill(3)])).toThrow(BadPlay);
    }
  });

  it('Linha de Montagem: toda peça sai da esteira antes do fim', () => {
    const g = ALL_ARCADE.find((x) => x.id === 'linha')!;
    for (const level of ARCADE_LEVELS) {
      const pub = g.setup(seeded(level), level).pub as { pieces: unknown[] };
      expect(linhaAt(pub as never, pub.pieces.length - 1, LINHA.ms)).toBeGreaterThanOrEqual(LINHA.length);
    }
  });

  it('Coleta Nacional: sempre dá para recolher tudo, e a rua em obra não deixa passar', () => {
    for (let i = 1; i < 40; i++) {
      const pub = coleta.setup(seeded(i), ((i % 3) + 1) as 1 | 2 | 3).pub;
      expect(coletaBest(pub)).toBeLessThan(pub.fuel);
      expect(coletaFar(pub, pub.start).every((d) => d >= 0)).toBe(true);
      const [at, dir] = pub.shut[0]!;
      expect(coletaNext(pub, at, dir)).toBe(-1);
      expect(coletaNext(pub, dir === 1 ? at + 1 : at + 5, dir === 1 ? 3 : 0)).toBe(-1);
      expect(() => coleta.replay({ ...pub, start: at }, null, [dir])).toThrow(BadPlay);
    }
  });

  it('Separação Certa: a esteira acelera, e ninguém ganha tempo nem deixa passar antes da hora', () => {
    const pub = separacao.setup(seeded(4), 3).pub;
    const known = (i: number) => !separacaoFresh(pub, i);
    const late = pub.items.findLastIndex((_, i) => known(i));
    expect(separacaoTime(pub, late)).toBe(pub.floor);
    // Objeto que aparece pela primeira vez fica mais tempo: é hora de aprender o que ele é.
    expect(separacaoFresh(pub, 0)).toBe(true);
    expect(separacaoTime(pub, 0)).toBeGreaterThan(pub.first);
    expect(() => separacao.replay(pub, null, [[separacaoTime(pub, 0) + 1, 0]])).toThrow(BadPlay);
    expect(() => separacao.replay(pub, null, [[10, -1]])).toThrow(BadPlay);
    // Sempre a mesma lixeira não passa.
    const same = pub.items.slice(0, 30).map((): [number, number] => [100, 0]);
    expect(separacao.replay(pub, null, same).score).toBeLessThan(30);
  });

  it('Plantão Médico: a pressa vem antes da espera, e a espera desfaz o empate', () => {
    const who = (c: number, wait: number) => ({ name: 0, case: c, wait, look: 0 });
    expect(plantaoAnswer([who(10, 50), who(0, 5), who(5, 30)])).toBe(1);
    expect(plantaoAnswer([who(0, 10), who(1, 25), who(10, 50)])).toBe(1);
    for (let i = 1; i < 60; i++) {
      const pub = plantao.setup(seeded(i), ((i % 3) + 1) as 1 | 2 | 3).pub;
      for (const l of pub.rounds) {
        expect(new Set(l.map((p) => p.wait)).size).toBe(l.length);
        expect(new Set(l.map((p) => p.case)).size).toBe(l.length);
      }
    }
  });

  it('Raio-X: cinco partes diferentes, e tudo cabe no quadro', () => {
    const pub = raiox.setup(seeded(2), 2).pub;
    expect(new Set(pub.images.map((m) => m.part)).size).toBe(5);
    for (const p of Object.values(RAIOX_PARTS))
      for (const b of p.bones)
        for (const [x, y] of b.line) {
          expect(Math.abs(x)).toBeLessThanOrEqual(50);
          expect(Math.abs(y)).toBeLessThanOrEqual(74);
        }
  });

  it('Mesa do Banco: medida sem reserva é recusada', () => {
    const g = ALL_ARCADE.find((x) => x.id === 'banco')!;
    const pub = {
      start: { inf: 40, jobs: 940 },
      force: 10,
      rounds: Array(8).fill({ news: 0, options: [2, 3, 5] }),
    };
    expect(bancoStep(pub, bancoStart(pub), 0, 2)).toEqual({ inf: 42, jobs: 940, reserve: 2 });
    expect(() => g.replay(pub, null, [2, 2, 2, 2])).toThrow(BadPlay);
    expect(() => g.replay(pub, null, [0])).toThrow(BadPlay);
  });

  it('Acordo na Mesa: sempre há saída, e menos saídas a cada nível', () => {
    const g = ALL_ARCADE.find((x) => x.id === 'acordo')!;
    for (let i = 1; i < 60; i++) {
      const level = ((i % 3) + 1) as 1 | 2 | 3;
      const pub = g.setup(seeded(i), level).pub as never;
      expect(ACORDO_PLANS.filter((p) => acordoReact(pub, p).every((x) => x.ok))).toHaveLength(5 - level);
    }
  });

  it('Vigia do Radar: a tela mostra o mesmo que a regra, e resposta única não passa', () => {
    const g = ALL_ARCADE.find((x) => x.id === 'radar')!;
    for (let i = 1; i < 150; i++) {
      const pub = g.setup(seeded(i), ((i % 3) + 1) as 1 | 2 | 3).pub as Parameters<typeof radarAnswer>[0];
      const { ux, uy, off, half } = pub.lane;
      for (const c of pub.contacts) {
        // Dez segundos de voo sem sair da tela nem trocar de lado do corredor.
        for (const t of [0, 10]) {
          const [x, y] = [c.x + c.dx * t, c.y + c.dy * t];
          expect(Math.sqrt(x * x + y * y)).toBeLessThan(980);
          expect(Math.abs((ux * y - uy * x) / 1000 - off) < half).toBe(c.inside);
        }
      }
      expect([0, 1, 2].map((k) => pub.contacts.filter((c) => radarAnswer(pub, c) === k).length)).toEqual([
        3, 3, 4,
      ]);
    }
  });

  it('simular uma jogada não muda o resto da partida', () => {
    const p = baloes.setup(seeded(3), 2).pub;
    const s = baloesStart(p);
    const once = baloesShoot(p, s, 40);
    baloesShoot(p, s, -90);
    expect(baloesShoot(p, s, 40)).toEqual(once);
    const f = feira.setup(seeded(3), 2).pub;
    const t = feiraStart(f);
    const [cell, dir] = feiraMoves(t)[0]!;
    expect(feiraSwap(f, t, cell, dir)).toEqual(feiraSwap(f, t, cell, dir));
  });

  it('Linha do Bairro: a melhor linha fecha em todo nível, e rua em obra não passa', () => {
    const g = ALL_ARCADE.find((x) => x.id === 'trajeto')!;
    for (let i = 1; i < 60; i++) {
      const pub = g.setup(seeded(i), ((i % 3) + 1) as 1 | 2 | 3).pub as TrajetoPublic;
      expect(pub.most).toBeGreaterThanOrEqual(
        coletaBest({ start: pub.start, bags: pub.stops, shut: pub.shut }, true),
      );
    }
    const pub: TrajetoPublic = { start: 35, stops: [30, 31], shut: [[35, 1]], most: 6 };
    // A rua entre 35 e 36 está fechada: sobe, anda e volta pelo mesmo lugar.
    expect(g.replay(pub, null, [0, 1, 3, 2])).toMatchObject({ score: 100, summary: { hits: 2, closed: 1 } });
    expect(g.replay(pub, null, [0, 1])).toMatchObject({ score: 70, summary: { hits: 2, closed: 0 } });
    expect(() => g.replay(pub, null, [1])).toThrow(BadPlay);
    expect(() => g.replay(pub, null, [0, 2, 0, 2, 0, 2, 0])).toThrow(BadPlay);
  });

  it('Ponto a Ponto: frear cedo é macio, tarde dá tranco e mais tarde passa do ponto', () => {
    const pub: PontoPublic = { stops: [{ at: 60, people: 3 }], zone: 1.6, soft: 3.4, brake: 7 };
    // Acelera até precisar de `need` para parar, e daí só freia.
    const stop = (need: number) => {
      const s = pontoStart();
      while (pontoNeed(pub, s) < need) pontoTick(pub, s, 1);
      while (!s.marks.length && !pontoOver(pub, s)) pontoTick(pub, s, 2);
      return s.marks[0];
    };
    expect([stop(3.6), stop(5.5), stop(12)]).toEqual([2, 1, 0]);
  });

  it('Siga a Indicação: a resposta segue a fala, e ir sempre em frente vale zero', () => {
    const ride = (kind: 'em' | 'depois' | 'segunda' | 'dois', places: number[], turns: (0 | 2)[]) => ({
      who: 0,
      kind,
      places,
      turns,
      corners: [4, 0, 1].map((place) => ({ place, side: 0 as const })),
    });
    const say = (q: ReturnType<typeof ride>) => [indicacaoText(q), indicacaoAnswer(q)];
    expect(say(ride('em', [0], [2]))).toEqual(['Vire à direita na padaria.', [1, 2, 1]]);
    expect(say(ride('segunda', [], [0]))).toEqual(['Vire à esquerda na 2ª esquina.', [1, 0, 1]]);
    expect(say(ride('depois', [0], [0]))).toEqual([
      'Passe pela padaria e vire à esquerda na próxima esquina.',
      [1, 1, 0],
    ]);
    expect(say(ride('dois', [4, 1], [2, 0]))).toEqual([
      'Vire à direita no museu e depois à esquerda na escola.',
      [2, 1, 0],
    ]);
    const g = ALL_ARCADE.find((x) => x.id === 'indicacao')!;
    for (let i = 1; i < 90; i++) {
      const pub = g.setup(seeded(i), ((i % 3) + 1) as 1 | 2 | 3).pub as IndicacaoPublic;
      const want = pub.rides.flatMap(indicacaoAnswer);
      expect(pub.rides.length * pub.read + want.length * pub.pace).toBeLessThan(g.maxSeconds * 1000 - 3000);
      expect(
        g.replay(
          pub,
          null,
          want.map(() => 1),
        ).score,
      ).toBe(0);
      expect(g.replay(pub, null, want).score).toBe(100);
    }
  });

  it('Troco Certo: todo troco cabe na bandeja, e o errado desconta', () => {
    const g = ALL_ARCADE.find((x) => x.id === 'troco')!;
    for (let i = 1; i < 60; i++) {
      const pub = g.setup(seeded(i), ((i % 3) + 1) as 1 | 2 | 3).pub as TrocoPublic;
      for (const q of pub.rounds) {
        const best = trocoBest(trocoDue(q));
        expect(best.reduce((a, k) => a + TROCO.cash[k]!, 0)).toBe(trocoDue(q));
        expect(best.length).toBeLessThanOrEqual(6);
      }
    }
    const pub: TrocoPublic = { rounds: Array(3).fill({ fare: 700, paid: 1000 }), goal: 2 };
    const good = [0, 0, 0, 1, 1, 0, 0];
    expect(g.replay(pub, null, [good, [0, 0, 0, 0, 3, 0, 0]]).score).toBe(100);
    expect(g.replay(pub, null, [good, [0, 0, 1, 0, 0, 0, 0]])).toMatchObject({
      score: 25,
      summary: { hits: 1, wrong: 1 },
    });
    expect(() => g.replay(pub, null, [[0, 0, 0, 0, 0, 0, 0]])).toThrow(BadPlay);
  });

  it('não fazer nada não rende nota', () => {
    for (const [id, moves] of [
      ['obras', []],
      ['feira', []],
      ['baloes', []],
      ['corrida', [[7800, -1]]],
      ['carga', [[5100, 0, 9]]],
    ] as const) {
      const { g, pub, secret } = run(id, 1, 1, 5);
      expect(g.replay(pub, secret, moves).score, id).toBeLessThan(60);
    }
  });
});
