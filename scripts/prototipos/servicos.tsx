/** @jsxImportSource react */
/// <reference types="vite/client" />
// Telas do plano de miniaturas e serviços militares (doc 49), com os componentes do próprio app.
import '@fontsource-variable/archivo/wdth.css';
import * as I from 'lucide-react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { WORLD_CATEGORIES, WORLD_KINDS } from '../../packages/shared/src/world';
import { starterWorld } from '../../packages/shared/src/world-template';
import '../../apps/web/src/tokens.css';
import { Button, Card, Pill, ProgressBar } from '../../apps/web/src/ui';
import { Stat } from '../../apps/web/src/ui/Hint';
import '../../apps/web/src/screens/World.css';
import '../../apps/web/src/screens/Conflict.css';
import { modelGeometry } from '../../apps/web/src/world/models';
import './empresas.css';
import './servicos.css';
import { PATENTES } from './textos-servicos.mjs';

const q = new URLSearchParams(location.search);
const tela = q.get('tela') ?? 'bairro';
const cena = (id: string) => `/@fs${q.get('imgs')}/${id}.jpg`;

/** Foto de cada prédio, tirada do mesmo modelo que aparece no mapa. */
function miniaturas(kinds: string[]) {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(320, 220, false);
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight('#ffffff', '#9aa58a', 1.9));
  const sol = new THREE.DirectionalLight('#fff1d6', 2.2);
  sol.position.set(3, 5, 4);
  s.add(sol);
  const cam = new THREE.PerspectiveCamera(24, 320 / 220, 0.1, 100);
  const m = new THREE.Mesh(undefined, new THREE.MeshLambertMaterial({ vertexColors: true }));
  s.add(m);
  const dir = new THREE.Vector3(0.62, 0.62, 1).normalize();
  const t0 = performance.now();
  const out = Object.fromEntries(
    kinds.map((k) => {
      const g = modelGeometry(k, 5);
      g.computeBoundingBox();
      const b = g.boundingBox!;
      const c = b.getCenter(new THREE.Vector3());
      const p = g.getAttribute('position');
      // Aproxima até o prédio encostar na borda da foto.
      let d = 1;
      const up = new THREE.Vector3(0, 1, 0);
      const x = new THREE.Vector3().crossVectors(up, dir).normalize();
      const y = new THREE.Vector3().crossVectors(dir, x);
      const v = new THREE.Vector3();
      const tan = Math.tan((12 * Math.PI) / 180) * 0.92;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).sub(c);
        d = Math.max(
          d,
          v.dot(dir) + Math.max(Math.abs(v.dot(y)) / tan, Math.abs(v.dot(x)) / (tan * (320 / 220))),
        );
      }
      cam.position.copy(c).addScaledVector(dir, d);
      cam.lookAt(c);
      m.geometry = g;
      r.render(s, cam);
      return [k, r.domElement.toDataURL('image/webp', 0.9)];
    }),
  );
  console.log(`${kinds.length} miniaturas em ${Math.round(performance.now() - t0)} ms`);
  return out;
}

const mapa = starterWorld();
const conta = (k: string) => mapa.filter((o) => o.kind === k).length;

const Tela = ({ t, sub, children, pe }: { t: string; sub?: string; children: ReactNode; pe?: ReactNode }) => (
  <div className="fone">
    <header className="topo">
      <I.ChevronLeft size={26} />
      <span>
        <b>{t}</b>
        {sub ? <small>{sub}</small> : null}
      </span>
    </header>
    <main>{children}</main>
    {pe ? <div className="pe">{pe}</div> : null}
  </div>
);

function Construir({ cat, donos }: { cat: string; donos?: number }) {
  const ks = WORLD_KINDS.filter((k) => k.category === cat);
  const fotos = miniaturas(ks.map((k) => k.kind));
  const ordem = [...WORLD_CATEGORIES].sort((a, b) => Number(b.id === cat) - Number(a.id === cat));
  return (
    <Tela t="Construir" sub="Lote 24,8">
      <div className="world-cats">
        {(cat === 'instituicao' ? WORLD_CATEGORIES : ordem).map((c) => (
          <button key={c.id} aria-selected={c.id === cat}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="mini-grid">
        {ks.map((k) => {
          const n = conta(k.kind);
          const cheio = 'unique' in k && n > 0;
          return (
            <button key={k.kind} className={cheio ? 'cheio' : ''}>
              <span className="foto">
                <img src={fotos[k.kind]} alt="" />
                <span className={`qtd ${n ? '' : 'zero'}`}>{n}</span>
              </span>
              <b>{k.name}</b>
              <small>
                {cheio
                  ? 'Único, já está no bairro'
                  : k.kind === 'lote' && donos
                    ? `${donos} com dono, ${n - donos} livres`
                    : n === 0
                      ? 'Ainda não tem'
                      : `${n} no bairro`}
              </small>
            </button>
          );
        })}
      </div>
    </Tela>
  );
}

const Cena = ({ id, children }: { id: string; children?: ReactNode }) => (
  <div className="cena-serv">
    <img src={cena(id)} alt="" />
    {children}
  </div>
);
const Linha = ({ i, t, s, d }: { i?: ReactNode; t: ReactNode; s?: ReactNode; d?: ReactNode }) => (
  <div className="ln">
    {i ? <span className="ic">{i}</span> : null}
    <span className="grow">
      <b>{t}</b>
      {s ? <small>{s}</small> : null}
    </span>
    {d}
  </div>
);

const telas: Record<string, () => ReactNode> = {
  bairro: () => <Construir cat="instituicao" />,
  lotes: () => <Construir cat="infra" donos={3} />,
  servicos: () => (
    <Tela t="Serviços" sub="Cabo">
      <Card className="em-curso">
        <Cena id="radio">
          <span className="tempo">
            <I.Clock size={15} /> 18 min
          </span>
        </Cena>
        <Linha t="Posto de rádio" s="Pode fechar o app" d={<Button>Ajudar</Button>} />
      </Card>
      <h3>Serviços de Cabo</h3>
      <div className="quatro">
        {PATENTES[1]!.servicos.map((s) => (
          <span key={s.id}>
            <img src={cena(s.id)} alt="" />
            <b>{s.nome}</b>
            <small>
              <I.Clock size={13} /> {s.min >= 60 ? `${s.min / 60} h` : `${s.min} min`} <I.Star size={13} />{' '}
              {s.xp}
              {s.risco ? (
                <>
                  <I.Dices size={13} /> {s.risco[0]}%
                </>
              ) : null}
            </small>
          </span>
        ))}
      </div>
      <div className="fechado">
        <I.Lock size={18} /> Sargento abre mais 4
      </div>
    </Tela>
  ),
  toque: () => (
    <Tela t="Posto de rádio" sub="Ajude o operador, 10 segundos">
      <Cena id="radio" />
      <Card>
        <b className="grande-t">Ache o sinal</b>
        <div className="sintonia">
          <svg viewBox="0 0 300 90" role="img" aria-label="Onda do rádio">
            <path
              d={`M0 45 ${Array.from({ length: 151 }, (_, i) => `L${i * 2} ${45 - Math.sin(i / 5) * 30 * Math.exp(-(((i - 96) / 26) ** 2)) - Math.sin(i * 2.1) * 3}`).join(' ')}`}
              fill="none"
              stroke="var(--info)"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </svg>
          <div className="trilho">
            <i />
            <em />
          </div>
        </div>
        <p className="obs">Arraste o botão até a onda ficar grande.</p>
      </Card>
      <div className="ganho">
        <I.Star />
        <span>
          <b>+10% de XP se acertar</b>
          <small>Errou ou não quis? O serviço rende o normal.</small>
        </span>
      </div>
    </Tela>
  ),
  patente: () => (
    <Tela t="Evolução" sub="Carreira militar" pe={<Button block>Fazer o exame de Cabo</Button>}>
      <Card title="Soldado">
        <ProgressBar value={150} max={150} label="XP para Cabo" right="162/150" />
        <div className="falta">
          <I.Hourglass size={26} />
          <span>
            <b>Faltam 1 dia e 7 h</b>
            <small>Libera segunda, às 18h40</small>
          </span>
        </div>
        <ProgressBar value={41} max={72} label="Tempo na patente" right="1 dia e 17 h de 3 dias" />
        <div className="stats">
          <Stat icon={<I.Target />} label="Missões cumpridas" value="2/2" tone="ok" text="" />
          <Stat icon={<I.BookOpen />} label="Exame de promoção" value="80%" text="" />
          <Stat icon={<I.Users />} label="Vaga" value="Livre" tone="ok" text="" />
        </div>
      </Card>
      <Card>
        <Linha i={<I.Medal />} t="Na carreira há 1 dia e 17 h" s="Desde sábado, às 18h40" />
        <Linha
          i={<I.BellRing />}
          t="Avisar quando eu puder evoluir"
          s="No jogo e no celular"
          d={<Pill tone="ok">Ligado</Pill>}
        />
      </Card>
      <p className="obs">No último dia o relógio mostra horas e minutos: “Faltam 7 h 20 min”.</p>
    </Tela>
  ),
  aviso: () => (
    <div className="fone bloqueio">
      <p className="hora">18:40</p>
      <p className="dia">segunda-feira, 28 de dezembro</p>
      {(
        [
          ['Você já pode evoluir para Cabo', 'Tudo cumprido. Toque para receber a nova patente.', 'agora'],
          ['Tempo de patente cumprido', 'Agora só falta passar no exame para virar Cabo.', 'outro caso'],
          [
            'Abriu a vaga: você é Capitão',
            'Sua vez na fila chegou. Veja o que a patente abre.',
            'outro caso',
          ],
        ] as const
      ).map(([t, s, h]) => (
        <div className="push" key={t}>
          <img src="/logo.png" alt="" />
          <span className="grow">
            <b>{t}</b>
            <small>{s}</small>
          </span>
          <em>{h}</em>
        </div>
      ))}
      <div className="dentro">
        <h3>Dentro do jogo</h3>
        <Card>
          <Linha
            i={<I.ChevronsUp />}
            t="Promoção a Cabo pronta"
            s="Em Para você hoje"
            d={<Button>Evoluir</Button>}
          />
        </Card>
        <div className="menu">
          {(
            [
              [I.House, 'Início'],
              [I.Map, 'Mundo'],
              [I.Swords, 'Conflito'],
              [I.Landmark, 'Governo'],
              [I.UserRound, 'Cidadão'],
            ] as const
          ).map(([Ic, n]) => (
            <span key={n} className={n === 'Conflito' ? 'on' : ''}>
              <Ic />
              {n === 'Conflito' ? <i>1</i> : null}
              {n}
            </span>
          ))}
        </div>
      </div>
    </div>
  ),
};
const root = createRoot(document.getElementById('root')!);
flushSync(() => root.render(telas[tela]!()));
await document.fonts.ready;
await Promise.all(
  [...document.images].map((i) => i.decode().catch(() => console.log('imagem', i.src.slice(0, 80)))),
);
document.title = 'pronto';
