/**
 * Jogadores automáticos: medem se cada nível é possível e quanto rende (`arcade.test.ts`).
 * `skill` vai de 0 (distraído) a 1 (atento). Não entram no aplicativo.
 */
import {
  baloesDone,
  baloesPick,
  baloesShoot,
  baloesStart,
  type BaloesPublic,
  type BaloesState,
} from './baloes.js';
import type { Rand } from './base.js';
import { roll } from './base.js';
import { cargaStart, cargaTick, type CargaPublic } from './carga.js';
import {
  CORRIDA,
  corridaAct,
  corridaStart,
  corridaTick,
  type CorridaAction,
  type CorridaPublic,
} from './corrida.js';
import { feiraDone, feiraMoves, feiraStart, feiraSwap, type FeiraPublic, type FeiraState } from './feira.js';
import { BAU_VIEW, bauDrop, bauFill, bauStart, type BauPublic } from './bau.js';
import { campoCan, campoOpen, campoSafe, campoStart, type CampoPublic } from './campo.js';
import { contradicaoAnswer, type ContradicaoPublic } from './contradicao.js';
import { dadosAnswer, type DadosPublic } from './dados.js';
import { fronteiraCheck, type FronteiraPublic } from './fronteira.js';
import { OBRAS, obrasDrop, obrasHook, obrasStart, type ObrasPublic } from './obras.js';
import { PRECO, precoSell, type PrecoPublic } from './preco.js';
import {
  ACORDO_PLANS,
  ACORDO_STORIES,
  acordoReact,
  acordoSum,
  acordoTries,
  type AcordoPublic,
} from './acordo.js';
import { bancoBest, bancoCan, bancoStart, bancoStep, type BancoPublic } from './banco.js';
import type { LinhaPublic } from './linha.js';
import { MISTURA, misturaCheck, misturaTries, type MisturaPublic } from './mistura.js';
import { PONTE, ponteCost, ponteWorst, type PontePublic } from './ponte.js';
import { radarAnswer, type RadarPublic } from './radar.js';
import { pistasAnswer, pistasTries, type PistasPublic } from './pistas.js';
import { TRANSITO, transitoOpen, transitoStart, transitoTick, type TransitoPublic } from './transito.js';
import {
  FUMACA_BLAST,
  fumacaBlast,
  fumacaReady,
  fumacaStart,
  fumacaTick,
  type FumacaPublic,
} from './fumaca.js';
import { vistoriaRisks, type VistoriaPublic } from './vistoria.js';
import { COLETA, coletaFar, coletaNext, coletaTo, type ColetaPublic } from './coleta.js';
import { SEPARACAO, separacaoBin, separacaoTime, type SeparacaoPublic } from './separacao.js';
import { plantaoAnswer, type PlantaoPublic } from './plantao.js';
import { type TrajetoPublic } from './trajeto.js';
import {
  PONTO,
  pontoNeed,
  pontoOver,
  pontoStart,
  pontoTick,
  type PontoPedal,
  type PontoPublic,
} from './ponto.js';
import { indicacaoAnswer, type IndicacaoPublic } from './indicacao.js';
import { TROCO, trocoBest, trocoDue, type TrocoPublic } from './troco.js';
import { RAIOX_PARTS, raioxTries, type RaioxPublic } from './raiox.js';
import { redeTurn, type RedePublic, type RedeSecret } from './rede.js';

export const bots: Record<string, (pub: never, skill: number, r: Rand, secret: never) => unknown[]> = {
  dados: (p: DadosPublic, skill, r) =>
    p.rounds.map((q) => (r() < 0.35 + skill * 0.6 ? dadosAnswer(q) : roll(r, q.bars.length))),

  rede(p: RedePublic, skill, r, secret: RedeSecret) {
    const out: number[] = [];
    p.pipes.forEach((m, c) => {
      if (r() > 0.75 + skill * 0.25) return;
      for (; m !== secret.solved[c]; m = redeTurn(m)) out.push(c);
    });
    return out;
  },

  bau(p: BauPublic, skill, r) {
    let s = bauStart(p);
    const out: number[][] = [];
    for (;;) {
      const all: { m: number[]; v: number; n: typeof s }[] = [];
      for (let slot = 0; slot < BAU_VIEW; slot++)
        for (const turn of [0, 1])
          for (let x = 0; x < p.w; x++) {
            const n = bauDrop(p, s, slot, turn, x);
            if (!n) continue;
            // Buraco tapado não volta; degrau atrapalha a próxima; frágil fica para o fim.
            const holes = n.top.reduce((a, b) => a + b, 0) - n.placed.reduce((a, o) => a + o.w * o.h, 0);
            const steps = n.top.slice(1).reduce((a, t, i) => a + Math.abs(t - n.top[i]!), 0);
            const last = n.placed.at(-1)!;
            const soft = p.boxes[last.box]!.fragile && last.y + last.h < p.h ? 6 : 0;
            const v = bauFill(p, n) * 20 - holes * 6 - steps - Math.max(...n.top) - soft;
            all.push({ m: [slot, turn, x], v, n });
          }
      if (!all.length) return out;
      all.sort((a, b) => b.v - a.v);
      const go = r() < 0.4 + skill * 0.6 ? all[0]! : all[roll(r, all.length)]!;
      out.push(go.m);
      s = go.n;
    }
  },

  preco: (p: PrecoPublic, skill, r) =>
    p.days.map((d) => {
      // Quem presta atenção chega perto do melhor preço; quem não presta copia o vizinho ou chuta.
      let best = 0;
      const cash = (m: number) => precoSell(d, PRECO.min + m * PRECO.step).cash;
      for (let m = 0; m <= 24; m++) if (cash(m) > cash(best)) best = m;
      const near = (d.rivals[0] - PRECO.min) / PRECO.step;
      const m = r() < skill ? best + roll(r, 5) - 2 : near + roll(r, 9) - 4;
      return Math.max(0, Math.min(24, m));
    }),

  contradicao: (p: ContradicaoPublic, skill, r) =>
    p.cases.map((c) => (r() < 0.35 + skill * 0.6 ? contradicaoAnswer(c) : roll(r, c.lines.length))),

  campo(p: CampoPublic, skill, r) {
    let s = campoStart(p);
    const out: number[] = [];
    while (!s.over) {
      const can = s.open.map((_, c) => c).filter((c) => campoCan(p, s, c));
      const safe = campoSafe(p, s);
      const c = safe.length && r() < 0.35 + skill * 0.62 ? Math.min(...safe) : can[roll(r, can.length)]!;
      out.push(c);
      s = campoOpen(p, s, c);
    }
    return out;
  },

  mistura(p: MisturaPublic, skill, r) {
    const out: number[][] = [];
    const mix = () => {
      for (;;) {
        const g = Array.from({ length: MISTURA.slots }, () => roll(r, p.colors));
        if (p.repeat || new Set(g).size === g.length) return g;
      }
    };
    while (out.length < misturaTries(p)) {
      // Quem presta atenção só testa o que ainda pode ser a resposta.
      const seen = r() < 0.15 + skill * 0.85 ? out : out.slice(-1);
      let g = mix();
      for (let k = 0; k < 4000; k++, g = mix())
        if (
          seen.every((o) => {
            const [a, b] = [misturaCheck(p.formula, o), misturaCheck(g, o)];
            return a.right === b.right && a.near === b.near;
          })
        )
          break;
      out.push(g);
      if (misturaCheck(p.formula, g).right === MISTURA.slots) break;
    }
    return out;
  },

  ponte(p: PontePublic, skill, r) {
    const worst = ponteWorst(p);
    let sizes = worst.map(() => 1);
    const out: number[][] = [];
    while (out.length < PONTE.tests) {
      out.push(sizes);
      if (sizes.every((s, i) => worst[i]! <= s + 1e-6)) break;
      // Reforça o que ficou vermelho; quem se distrai esquece umas e engrossa outras à toa.
      sizes = sizes.map((s, i) => {
        const red = worst[i]! > s + 1e-6;
        return Math.min(3, s + (r() < 0.8 + skill * 0.2 ? Number(red) : roll(r, 2)));
      });
      while (ponteCost(p, sizes) > p.budget) {
        const i = roll(r, sizes.length);
        if (sizes[i]! > 1) sizes = sizes.map((s, k) => (k === i ? s - 1 : s));
      }
    }
    return out;
  },

  linha: (p: LinhaPublic, skill, r) =>
    p.pieces.flatMap((q, i) => (r() < (q.flaw ? 0.6 + skill * 0.35 : (1 - skill) * 0.08) ? [i] : [])),

  banco(p: BancoPublic, skill, r) {
    let s = bancoStart(p);
    return p.rounds.map((q, i) => {
      const can = q.options.filter((m) => bancoCan(s, m));
      const m = r() < 0.15 + skill * 0.8 ? bancoBest(p, s, i) : can[roll(r, can.length)]!;
      s = bancoStep(p, s, i, m);
      return m;
    });
  },

  acordo(p: AcordoPublic, skill, r) {
    // Começa pelo que o texto sugere e corrige o palpite com cada reação.
    const guess = [0, 1].map((k) =>
      ACORDO_STORIES[p.story]!.topics.map((t) => t.lean[k]!.map((l) => 20 + l * 6)),
    );
    const left = [...ACORDO_PLANS];
    const out: number[][] = [];
    const sum = (k: number, plan: number[]) => plan.reduce((a, o, t) => a + guess[k]![t]![o]!, 0);
    while (out.length < acordoTries(p)) {
      left.sort((a, b) => Math.min(sum(0, b), sum(1, b)) - Math.min(sum(0, a), sum(1, a)));
      const plan = left.splice(r() < skill ? 0 : roll(r, left.length), 1)[0]!;
      out.push(plan);
      if (acordoReact(p, plan).every((x) => x.ok)) break;
      for (const k of [0, 1] as const) {
        const miss = (acordoSum(p.sides[k], plan) - sum(k, plan)) / 3;
        plan.forEach((o, t) => (guess[k]![t]![o]! += miss));
      }
    }
    return out;
  },

  radar: (p: RadarPublic, skill, r) =>
    p.contacts.map((c) => (r() < 0.3 + skill * 0.63 ? radarAnswer(p, c) : roll(r, 3))),

  pistas: (p: PistasPublic, skill, r) =>
    p.cases.map((c) => {
      const want = pistasAnswer(p, c);
      const can = c.cells.flatMap((k, i) => (['casa', 'sobrado', 'loja'].includes(k) ? [i] : []));
      const out: number[] = [];
      while (out.length < pistasTries(p) && !out.includes(want)) {
        const left = can.filter((i) => !out.includes(i));
        out.push(r() < 0.1 + skill * 0.7 ? want : left[roll(r, left.length)]!);
      }
      return out;
    }),

  transito(p: TransitoPublic, skill, r) {
    const s = transitoStart();
    const out: [number, number][] = [];
    let think = 0;
    while (!s.done) {
      if (--think <= 0) {
        // Quem presta atenção abre a fila maior; quem se distrai gira sem olhar.
        const rush = s.queues.findIndex((q) => q[0] !== undefined && p.cars[q[0]]![2] === 1);
        const long = s.queues.reduce((a, q, i) => (q.length > s.queues[a]!.length ? i : a), 0);
        const here = s.open < 0 ? 0 : s.queues[s.open]!.length;
        const smart = rush >= 0 ? rush : s.queues[long]!.length > here + 2 || !here ? long : s.open;
        const go = r() < 0.1 + skill * 0.9 ? smart : roll(r, 4);
        if (go !== s.open && s.tick < TRANSITO.ticks) {
          out.push([s.tick, go]);
          transitoOpen(s, go);
        }
        think = 5 + roll(r, 5 + Math.round((1 - skill) * 14));
      }
      transitoTick(p, s);
    }
    return out;
  },

  fumaca(p: FumacaPublic, skill, r) {
    const s = fumacaStart();
    const out: [number, number][] = [];
    let think = 0;
    while (!s.done) {
      if (--think <= 0) {
        const lit = s.heat.flatMap((h, i) => (h ? [i] : []));
        if (lit.length && !(s.aim >= 0 && s.heat[s.aim])) {
          // Primeiro o que está para passar adiante; distraído, qualquer um.
          const top = lit.sort((a, b) => s.heat[b]! - s.heat[a]!)[0]!;
          const go = r() < 0.1 + skill * 0.9 ? top : roll(r, s.heat.length);
          out.push([s.tick, go]);
          s.aim = go;
        }
        // Com o jato forte pronto, espera haver fogo em volta.
        if (
          fumacaReady(s) &&
          lit.length > 1 &&
          s.heat[s.aim] &&
          out.at(-1)![0] < s.tick &&
          r() < 0.2 + skill
        ) {
          out.push([s.tick, FUMACA_BLAST]);
          fumacaBlast(s);
        }
        think = 4 + roll(r, 4 + Math.round((1 - skill) * 30));
      }
      fumacaTick(p, s);
    }
    return out;
  },

  vistoria(p: VistoriaPublic, skill, r) {
    const out: number[] = [];
    let hits = 0;
    p.items.forEach((it, i) => {
      if (hits === vistoriaRisks(p)) return;
      if (r() > (it.risk ? 0.55 + skill * 0.4 : (1 - skill) * 0.45 + 0.02)) return;
      out.push(i);
      if (it.risk) hits++;
    });
    return out;
  },

  coleta(p: ColetaPublic, skill, r) {
    // Todo jogador vai ao saco mais perto; o atento ainda compara os caminhos de vários jeitos de começar.
    const plan = (loose: number) => {
      const left = new Set(p.bags);
      const out: number[] = [];
      let at = p.start;
      while (left.size && out.length < p.fuel) {
        const far = coletaFar(p, at);
        const cost = (b: number) => far[b]! + r() * loose;
        const goal = [...left].map((b) => [cost(b), b] as const).sort((a, b) => a[0] - b[0])[0]![1];
        const back = coletaTo(p, goal);
        while (at !== goal && out.length < p.fuel) {
          const d = [0, 1, 2, 3].find((k) => {
            const to = coletaNext(p, at, k);
            return to >= 0 && back[to]! < back[at]!;
          })!;
          out.push(d);
          at = coletaNext(p, at, d);
          left.delete(at);
        }
      }
      return { out, left: left.size };
    };
    const tries = Array.from({ length: 1 + Math.round(skill * 12) }, (_, i) =>
      plan(i ? 1.5 : (1 - skill) * COLETA.cols * 2),
    );
    return tries.sort((a, b) => a.left - b.left)[0]!.out;
  },

  trajeto(p: TrajetoPublic, skill, r) {
    // Vai de ponto em ponto e volta; o atento refaz a linha várias vezes antes de abrir.
    const draw = (loose: number) => {
      const left = new Set(p.stops);
      const out: number[] = [];
      let at = p.start;
      const home = coletaTo(p, p.start);
      const walk = (goal: number, keep: boolean) => {
        const back = coletaTo(p, goal);
        while (at !== goal) {
          const d = [0, 1, 2, 3].find((k) => {
            const to = coletaNext(p, at, k);
            return to >= 0 && back[to]! < back[at]!;
          })!;
          const to = coletaNext(p, at, d);
          if (keep && out.length + 1 + home[to]! > p.most) return false;
          out.push(d);
          at = to;
          left.delete(at);
        }
        return true;
      };
      while (left.size) {
        const far = coletaFar(p, at);
        const goal = [...left]
          .map((b) => [far[b]! + r() * loose, b] as const)
          .sort((a, b) => a[0] - b[0])[0]![1];
        if (!walk(goal, true)) break;
      }
      walk(p.start, false);
      return { out, left: left.size };
    };
    const tries = Array.from({ length: 1 + Math.round(skill * 25) }, (_, i) =>
      draw(i ? 2.5 : (1 - skill) * COLETA.cols * 2),
    );
    return tries.sort((a, b) => a.left - b.left)[0]!.out;
  },

  ponto(p: PontoPublic, skill, r) {
    const s = pontoStart();
    const out: [number, PontoPedal][] = [];
    let pedal: PontoPedal = 0;
    let aim = 0;
    let leg = -1;
    while (!pontoOver(p, s)) {
      if (s.next !== leg) {
        leg = s.next;
        // Cada pessoa erra um pouco a hora de frear, para cedo ou para tarde.
        aim = p.soft * (1 + (r() + r() - 1) * (0.12 + (1 - skill) * 0.9));
      }
      // Reage a cada décimo de segundo, como gente.
      if (s.t % 5 === 0) {
        const near = p.stops[s.next]!.at - s.x;
        const want: PontoPedal =
          s.doors > 0
            ? 0
            : near < p.zone * 0.5 || ((pedal as number) === 2 ? s.v > 0 : pontoNeed(p, s) > aim)
              ? 2
              : s.v < Math.min(PONTO.max, near / 2 + 1)
                ? 1
                : 0;
        if (want !== pedal) out.push([s.t, (pedal = want)]);
      }
      pontoTick(p, s, pedal);
    }
    return out;
  },

  indicacao: (p: IndicacaoPublic, skill, r) =>
    p.rides.flatMap(indicacaoAnswer).map((w) => (r() < 0.45 + skill * 0.5 ? w : roll(r, 3))),

  troco(p: TrocoPublic, skill, r) {
    const out: number[][] = [];
    for (let t = 0; ;) {
      const best = trocoBest(trocoDue(p.rounds[out.length]!), p.out);
      t += 2.2 + (1 - skill) * 3 + best.length * (0.75 + (1 - skill) * 0.6) + r();
      if (t > TROCO.time) return out;
      const tray = TROCO.cash.map((_, i) => best.filter((b) => b === i).length);
      if (r() > 0.6 + skill * 0.36) tray[6]!++;
      out.push(tray);
    }
  },

  separacao(p: SeparacaoPublic, skill, r) {
    const out: [number, number][] = [];
    for (let i = 0, t = 0; i < p.items.length; i++) {
      const most = separacaoTime(p, i);
      const want = Math.round(85 + (1 - skill) * 110 + r() * 60);
      const wait = Math.min(most, want);
      if (t + wait > SEPARACAO.time) break;
      const ok = r() < 0.6 + skill * 0.36;
      out.push([wait, want > most ? -1 : ok ? separacaoBin(p.items[i]!) : roll(r, 5)]);
      t += wait + SEPARACAO.gap;
    }
    return out;
  },

  plantao: (p: PlantaoPublic, skill, r) =>
    p.rounds.map((l) => (r() < 0.2 + skill * 0.7 ? plantaoAnswer(l) : roll(r, l.length))),

  raiox: (p: RaioxPublic, skill, r) =>
    p.images.map((m) => {
      const out: number[] = [];
      while (out.length < raioxTries(p) && !out.includes(m.broken)) {
        const left = RAIOX_PARTS[m.part].bones.map((_, i) => i).filter((i) => !out.includes(i));
        out.push(r() < 0.15 + skill * (m.thin ? 0.6 : 0.75) ? m.broken : left[roll(r, left.length)]!);
      }
      return out;
    }),

  fronteira: (p: FronteiraPublic, skill, r) =>
    p.travelers.map((t) => (r() < 0.5 + skill / 2 ? (fronteiraCheck(t, p.today) ? 0 : 1) : roll(r, 2))),

  obras(p: ObrasPublic, skill, r) {
    let s = obrasStart(p);
    const out: number[] = [];
    while (!s.over && out.length < OBRAS.max) {
      // Espera a primeira passagem pelo meio e erra alguns passos, conforme a atenção.
      let best = 1;
      for (let t = 1; t < 260; t++) {
        if (Math.abs(obrasHook(p, s.floors, t) - s.x) < Math.abs(obrasHook(p, s.floors, best) - s.x))
          best = t;
        if (Math.abs(obrasHook(p, s.floors, best) - s.x) < 20) break;
      }
      const slip = Math.round((r() + r() - 1) * (1 - skill) * 16);
      const t = Math.max(1, best + slip);
      out.push(t);
      s = obrasDrop(p, s, t);
    }
    return out;
  },

  feira(p: FeiraPublic, skill, r) {
    let s = feiraStart(p);
    const out: [number, number][] = [];
    // Avanço nos objetivos; poeira grossa, caixote rachado, rede solta e encomenda mais baixa também contam.
    const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
    const want = new Set(p.goals.map((g) => g.kind));
    const value = (x: FeiraState) => {
      const done = feiraDone(p, x);
      const goals = p.goals.reduce((a, g, i) => a + (done[i]! / g.n) * 100, 0);
      const low = x.grid.reduce((a, v, i) => a + (v === 50 ? Math.floor(i / 8) : 0), 0);
      return (
        (x.won ? 1e6 : 0) +
        goals -
        sum(x.dust) * (want.has('dust') ? 1.5 : 0) -
        sum(x.crate.map((c) => Math.min(c, 3))) * (want.has('crate') ? 1.5 : 0.7) -
        sum(x.net) +
        low * 2 +
        (x.points - s.points) / 100
      );
    };
    while (!s.done) {
      const all = feiraMoves(s);
      // Quem presta atenção escolhe a troca que mais avança os objetivos.
      const m =
        r() < skill
          ? all.map((x) => ({ x, v: value(feiraSwap(p, s, x[0], x[1]).state) })).sort((a, b) => b.v - a.v)[0]!
              .x
          : all[roll(r, all.length)]!;
      out.push(m);
      s = feiraSwap(p, s, m[0], m[1]).state;
    }
    return out;
  },

  baloes(p: BaloesPublic, skill, r) {
    let s = baloesStart(p);
    const out: unknown[] = [];
    // O que ajuda a vencer: objetivos primeiro, depois mural baixo e especial ganho.
    const value = (x: BaloesState) => {
      const done = baloesDone(p, x);
      const goals = p.goals.reduce((a, g, i) => a + (done[i]! / g.n) * 100, 0);
      const powers = x.queue.filter((q) => q >= 5).length;
      return (x.won ? 1e6 : 0) + goals + (x.popped - s.popped) * 1.2 + powers * 6 - x.rows.length * 2;
    };
    const tries = (from: BaloesState, step: number) => {
      let best = { aim: 0, v: -1e9 };
      for (let aim = -280; aim <= 280; aim += step) {
        const v = value(baloesShoot(p, from, aim));
        if (v > best.v) best = { aim, v };
      }
      return best;
    };
    while (!s.done) {
      let aim = roll(r, 400) - 200;
      if (r() < 0.25 + skill * 0.75) {
        let best = tries(s, 20);
        // Quem presta atenção olha também os outros balões da fila.
        if (r() < skill)
          for (let i = 1; i < s.queue.length; i++) {
            const n = baloesPick(p, s, i);
            const t = tries(n, 28);
            if (t.v <= best.v + 1) continue;
            out.push([0, i]);
            s = n;
            best = t;
            break;
          }
        aim = best.aim;
      }
      aim = Math.max(-300, Math.min(300, aim + Math.round((r() - 0.5) * (1 - skill) * 60)));
      out.push(aim);
      s = baloesShoot(p, s, aim);
    }
    return out;
  },

  corrida(p: CorridaPublic, skill, r) {
    const s = corridaStart();
    const out: [number, number][] = [];
    const act = (a: CorridaAction) => {
      out.push([s.tick, a]);
      corridaAct(s, a);
    };
    let asleep = -1;
    while (!s.done) {
      const row = p.rows[s.row]!;
      const left = (s.row + 1) * CORRIDA.gap - s.dist;
      // Uma distração por fileira, no máximo.
      if (asleep !== s.row && left > CORRIDA.gap * 0.95 && r() > 0.9 + skill * 0.1) asleep = s.row;
      if (asleep !== s.row) {
        const pass = (l: number) => row[l] !== 'carrinho';
        const value = (l: number) =>
          row[l] === 'coracao'
            ? s.falls
              ? 4
              : 1
            : row[l] === 'correio'
              ? 3
              : row[l] === 'jornal'
                ? 2
                : row[l] === 'livre'
                  ? 1
                  : pass(l)
                    ? 0
                    : -9;
        const next = [0, 1, 2]
          .filter((l) => Math.abs(l - s.lane) <= 1)
          .sort((a, b) => value(b) - value(a))[0]!;
        if (!s.moving && value(next) > value(s.lane)) act(next > s.lane ? 1 : 0);
        const here = row[s.lane];
        if (left < 420 && !s.jump && !s.duck && (here === 'cone' || here === 'barra'))
          act(here === 'cone' ? 2 : 3);
      }
      corridaTick(p, s);
    }
    out.push([s.tick, -1]);
    return out;
  },

  carga(p: CargaPublic, skill) {
    const s = cargaStart(p);
    const out: [number, number, number][] = [];
    const cruise = 12 + (1 - skill) * 14;
    const angle = (dx: number, dy: number) =>
      (Math.round((Math.atan2(dy, dx) / (2 * Math.PI)) * 4096) + 4096) % 4096;
    let path: [number, number][] = [];
    let stage = -1;
    let back = 0;
    let last = 0;
    while (!s.done) {
      if (stage !== s.stage) {
        stage = s.stage;
        const [tx, ty] = p.stops[s.stage as 0 | 1];
        const y0 = Math.round(s.y / 1000) * 1000;
        if (y0 === ty) path = [[tx, ty]];
        else {
          // Sai pela frente até a esquina, sobe ou desce a rua e entra na quadra do destino.
          const cols = [0, 1, 2, 3, 4, 5].map((c) => c * 1000);
          const cost = (c: number) =>
            Math.abs(c - s.x) +
            Math.abs(c - tx) +
            ((c - s.x) * Math.cos((s.heading / 4096) * 2 * Math.PI) < 0 ? 900 : 0);
          const c = cols.sort((a, b) => cost(a) - cost(b))[0]!;
          path = [
            [c, y0],
            [c, ty],
            [tx, ty],
          ];
        }
      }
      const [gx, gy] = path[0]!;
      const d = Math.abs(gx - s.x) + Math.abs(gy - s.y);
      if (path.length > 1 && d < 150) {
        path.shift();
        continue;
      }
      // Mira um ponto à frente na reta em que está, para voltar ao meio da rua.
      const flat = Math.abs(gy - s.y) < 160 && Math.abs(gx - s.x) > 160;
      const [ax, ay] = flat
        ? [s.x + Math.sign(gx - s.x) * Math.min(260, Math.abs(gx - s.x)), gy]
        : [gx, s.y + Math.sign(gy - s.y) * Math.min(260, Math.abs(gy - s.y))];
      const turn = ((angle(ax - s.x, ay - s.y) - s.heading + 6144) % 4096) - 2048;
      let steer = Math.max(-4, Math.min(4, Math.round(turn / 45)));
      const end = path.length === 1;
      const limit =
        Math.abs(turn) > 300 ? 6 : d < 180 + skill * 240 ? (end ? Math.max(0, (d - 40) / 26) : 7) : cruise;
      let pedal = s.speed < limit - 0.6 ? 1 : s.speed > limit + 0.6 ? -1 : 0;
      if (end && d < 90) pedal = s.speed > 0.4 ? -1 : 0;
      if (pedal < 0 && s.speed <= 0) pedal = 0;
      // Encostou no meio-fio: dá ré com o volante ao contrário e tenta de novo.
      if (pedal > 0 && s.speed === 0 && s.tick > last + 30) {
        back = 34;
        last = s.tick + back;
      }
      if (back) {
        back--;
        pedal = -1;
        steer = -steer;
      }
      if (steer !== s.steer || pedal !== s.pedal) out.push([s.tick, steer, pedal]);
      [s.steer, s.pedal] = [steer, pedal];
      cargaTick(p, s);
    }
    out.push([s.tick, 0, 9]);
    return out;
  },
};
