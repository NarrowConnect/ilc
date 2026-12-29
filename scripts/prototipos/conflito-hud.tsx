/** @jsxImportSource react */
// A tela da batalha do plano do Conflito (doc 59): peças do painel e os momentos fotografados.
import * as Icones from 'lucide-react';
import {
  Binoculars,
  Bomb,
  Check,
  ChevronsRight,
  Clock,
  Crosshair,
  FastForward,
  Footprints,
  Hand,
  Lock,
  Pause,
  Play,
  Shield,
  Star,
  Swords,
  Target,
  TriangleAlert,
  Undo2,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import './conflito-hud.css';
import { tropa } from './textos-conflito.mjs';

const q = new URLSearchParams(location.search);
export const src = (n: string) => `/@fs${q.get('imgs')}/${n}.jpg`;
export const Ico = ({ n, s = 22 }: { n: string; s?: number }) => {
  const I = (Icones as unknown as Record<string, LucideIcon>)[n];
  if (!I) throw new Error(`Ícone ${n} não existe`);
  return <I size={s} strokeWidth={2.2} />;
};
const v = (o: Record<string, string | number>) => o as CSSProperties;

interface Pel {
  id: string;
  vivos: number;
  faz: LucideIcon;
  amigo?: boolean;
}
const MEUS: Pel[] = [
  { id: 'infantaria', vivos: 6, faz: Swords },
  { id: 'engenheiros', vivos: 5, faz: Footprints },
  { id: 'blindada', vivos: 2, faz: Swords },
  { id: 'artilharia', vivos: 4, faz: Crosshair },
];
const Pelotoes = ({ l = MEUS, sel }: { l?: Pel[]; sel: number }) => (
  <div className="hp">
    {l.map((p, i) => {
      const t = tropa(p.id)!;
      return (
        <span key={p.id} className={`${i === sel ? 'on' : ''} ${p.amigo ? 'amigo' : ''}`}>
          {i === sel ? <em>{t.nome}</em> : null}
          <img src={src(`u-${p.id}`)} alt="" />
          <u>
            <p.faz size={13} strokeWidth={2.6} />
          </u>
          <b>
            {p.vivos}
            <small>/{t.gente}</small>
          </b>
          <i>
            {Array.from({ length: t.gente }, (_, k) => (
              <s key={k} className={k < p.vivos ? (p.vivos / t.gente < 0.7 ? 'fraco' : 'ok') : ''} />
            ))}
          </i>
        </span>
      );
    })}
  </div>
);
/** Botão grande no polegar, com três ordens em arco. */
const Ordens = ({
  I,
  t,
  n,
  on,
  pronto = 100,
}: {
  I?: LucideIcon;
  t?: string;
  n?: string;
  on?: boolean;
  pronto?: number;
}) => (
  <div className="ho">
    {I ? (
      <span className={`g ${on ? 'on' : ''}`} style={v({ '--p': `${pronto}%` })}>
        <span>
          <I size={34} strokeWidth={2.1} />
        </span>
        {n ? <u>{n}</u> : null}
        <em>{t}</em>
      </span>
    ) : null}
    {(
      [
        [Hand, 'Parar'],
        [Shield, 'Proteger'],
        [Undo2, 'Recuar'],
      ] as const
    ).map(([B, r], i) => (
      <span key={r} className={`p p${i}`}>
        <span>
          <B size={23} />
        </span>
        <em>{r}</em>
      </span>
    ))}
  </div>
);
const Mapinha = ({
  meus,
  inis,
  alvo = true,
}: {
  meus: [number, number, string?][];
  inis: [number, number][];
  alvo?: boolean;
}) => (
  <svg className="hm" viewBox="0 0 120 80">
    <rect width="120" height="80" fill="#7fae55" />
    <path d="M0 43Q30 36 60 43T120 41" stroke="#4fb7e0" strokeWidth="9" fill="none" />
    <path d="M57 80L60 24M60 26L22 20M60 26L98 18" stroke="#d3b27a" strokeWidth="4" fill="none" />
    <path d="M38 6V20H54M66 20H82V6" stroke="#6d675c" strokeWidth="3" fill="none" />
    <rect x="16" y="10" width="88" height="62" rx="4" fill="none" stroke="#fff" strokeWidth="1.6" />
    {inis.map(([x, y]) => (
      <circle key={`${x}${y}`} cx={x} cy={y} r="4.6" fill="#c0504d" stroke="#fff" strokeWidth="1.4" />
    ))}
    {meus.map(([x, y, c]) => (
      <circle
        key={`${x}${y}`}
        cx={x}
        cy={y}
        r="4.6"
        fill={c ?? '#e5bc4b'}
        stroke="#1b2230"
        strokeWidth="1.4"
      />
    ))}
    {alvo ? (
      <path
        d="M97 6l2.6 5.2 5.8.8-4.2 4 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4 5.8-.8z"
        fill="#fff"
        stroke="#1b2230"
      />
    ) : null}
  </svg>
);
const Placar = ({
  t,
  meu = 17,
  seu = 12,
  max = 20,
}: {
  t: string;
  meu?: number;
  seu?: number;
  max?: number;
}) => (
  <div className="hf">
    <b>{meu}</b>
    <i>
      <s style={{ width: `${(meu / max) * 100}%`, background: '#e5bc4b' }} />
    </i>
    <strong>{t}</strong>
    <i>
      <s style={{ width: `${(seu / max) * 100}%`, background: '#d9605c' }} />
    </i>
    <b>{seu}</b>
  </div>
);
const Missao = ({ l }: { l: [string, number, string?][] }) => (
  <div className="hj">
    {l.map(([t, n, extra]) => (
      <span key={t} className={n >= 100 ? 'ok' : ''}>
        <u>
          {n >= 100 ? <Check size={14} strokeWidth={3} /> : extra ? <Star size={13} /> : <Target size={14} />}
        </u>
        <b>{t}</b>
        {n < 100 ? (
          <i>
            <s style={{ width: `${n}%` }} />
          </i>
        ) : null}
      </span>
    ))}
  </div>
);
const Alto = ({ pausado }: { pausado?: boolean }) => (
  <div className="ha">
    <span>
      <FastForward size={19} />
      <small>2x</small>
    </span>
    <span className="ouro">
      {pausado ? <Play size={25} fill="currentColor" /> : <Pause size={25} fill="currentColor" />}
    </span>
  </div>
);
const Radio = ({ quem, cor, t, y = 112 }: { quem: string; cor?: string; t: string; y?: number }) => (
  <div className="hr" style={{ top: y }}>
    <u style={{ background: cor }}>{quem}</u>
    <span>{t}</span>
  </div>
);
const Marca = ({ x, y, cls = '', children }: { x: number; y: number; cls?: string; children: ReactNode }) => (
  <span className={`hx ${cls}`} style={{ left: x, top: y }}>
    {children}
  </span>
);
const MAPA = (
  <Mapinha
    meus={[
      [39, 54],
      [56, 60],
      [70, 56],
      [85, 54],
    ]}
    inis={[
      [49, 28],
      [76, 28],
    ]}
  />
);
const MISSAO: [string, number, string?][] = [
  ['Destruir o depósito', 35],
  ['Voltar com todos', 80, 'extra'],
];
const Tela = ({ bg, cls = '', children }: { bg: string; cls?: string; children: ReactNode }) => (
  <div className={`hud ${cls}`}>
    <img src={src(bg)} alt="" />
    {children}
  </div>
);
const Batalha = ({ children }: { children?: ReactNode }) => (
  <Tela bg="h-batalha">
    {MAPA}
    <Missao l={MISSAO} />
    <Placar t="2:48" />
    <Alto />
    <Radio quem="SG" t="Ponte livre. Vamos passar!" />
    <Marca x={432} y={162}>
      <Footprints size={14} /> 8 s
    </Marca>
    <Pelotoes sel={1} />
    <Ordens I={Bomb} t="Carga" n="2" />
    {children}
  </Tela>
);

export const BATALHA: Record<string, () => ReactNode> = {
  batalha: () => <Batalha />,
  partes: () => (
    <Batalha>
      {(
        [
          [112, 72],
          [298, 72],
          [550, 34],
          [716, 44],
          [230, 112],
          [312, 292],
          [660, 262],
          [488, 160],
        ] as const
      ).map(([x, y], i) => (
        <span className="hn" key={i} style={{ left: x, top: y }}>
          {i + 1}
        </span>
      ))}
    </Batalha>
  ),
  ordem: () => (
    <Tela bg="h-ordem">
      {MAPA}
      <Missao l={MISSAO} />
      <Placar t="2:31" />
      <Alto />
      <div className="hc" style={{ left: 594, top: 84 }}>
        <header>
          <b>Infantaria inimiga</b>
          <X size={18} />
        </header>
        <p>
          <Swords size={16} /> Sua blindada <strong>leva vantagem</strong>
        </p>
        <i>
          <s style={{ width: '72%' }} />
        </i>
        <small>Chance boa. Deve perder 1 de 3.</small>
        <div>
          <span className="on">
            <Swords size={19} />
            Atacar
          </span>
          <span>
            <ChevronsRight size={19} />
            Cercar
          </span>
          <span>
            <Lock size={19} />
            Prender
          </span>
        </div>
      </div>
      <Pelotoes sel={2} />
    </Tela>
  ),
  pausa: () => (
    <Tela bg="h-pausa" cls="parado">
      {MAPA}
      <Missao l={MISSAO} />
      <Placar t="Pausa" />
      <Alto pausado />
      <div className="hl">
        <b>Ao continuar</b>
        {(
          [
            ['artilharia', 'Barragem na defesa', Crosshair],
            ['engenheiros', 'Contornar até o depósito', Footprints],
            ['infantaria', 'Segurar a margem', Shield],
          ] as const
        ).map(([u, t, I], i) => (
          <span key={u}>
            <u>{i + 1}</u>
            <img src={src(`u-${u}`)} alt="" />
            <I size={16} />
            {t}
          </span>
        ))}
      </div>
      <Pelotoes sel={3} l={[{ ...MEUS[0]!, faz: Shield }, MEUS[1]!, MEUS[2]!, MEUS[3]!]} />
      <Ordens I={Crosshair} t="Barragem" n="1" on />
    </Tela>
  ),
  feito: () => (
    <Tela bg="h-feito">
      <Mapinha
        alvo={false}
        meus={[
          [44, 38],
          [83, 31],
          [68, 32],
          [85, 54],
        ]}
        inis={[[24, 24]]}
      />
      <Missao
        l={[
          ['Destruir o depósito', 100],
          ['Voltar com todos', 80, 'extra'],
        ]}
      />
      <Placar t="1:12" meu={16} seu={6} />
      <Alto />
      <div className="hb">
        <Star size={40} fill="currentColor" />
        <span>
          <b>Depósito destruído!</b>
          Agora traga todos de volta pela ponte
        </span>
      </div>
      <div className="hq">
        <TriangleAlert size={20} />
        <span>
          <b>Reforço</b>
          em 20 s
        </span>
      </div>
      <Pelotoes
        sel={0}
        l={[
          { id: 'infantaria', vivos: 6, faz: Undo2 },
          { id: 'engenheiros', vivos: 5, faz: Undo2 },
          { id: 'blindada', vivos: 2, faz: Undo2 },
          { id: 'artilharia', vivos: 4, faz: Crosshair },
        ]}
      />
      <Ordens I={Swords} t="Investida" />
    </Tela>
  ),
  tutorial: () => (
    <Tela bg="h-treino">
      <div className="guia" style={{ top: 12 }}>
        <Hand size={34} />
        <span>
          Toque no pelotão e depois do outro lado da ponte
          <small>Passo 2 de 5. No treino ninguém se perde.</small>
        </span>
      </div>
      <Pelotoes sel={0} l={[{ id: 'infantaria', vivos: 8, faz: Clock }]} />
    </Tela>
  ),
  dupla: () => (
    <Tela bg="h-dupla">
      <Mapinha
        meus={[
          [39, 54],
          [56, 60],
          [70, 56, '#4d93e6'],
          [85, 54, '#4d93e6'],
        ]}
        inis={[
          [49, 28],
          [76, 28],
        ]}
      />
      <Missao
        l={[
          ['Destruir o depósito', 35],
          ['Tomar o rádio', 100],
        ]}
      />
      <Placar t="2:48" meu={18} seu={15} />
      <Alto />
      <Radio quem="LM" cor="#2f6fbe" t="Vou pela direita" />
      <Pelotoes
        sel={1}
        l={[
          { id: 'infantaria', vivos: 6, faz: Swords },
          { id: 'engenheiros', vivos: 5, faz: Footprints },
          { id: 'mecanizada', vivos: 5, faz: Swords, amigo: true },
          { id: 'batedores', vivos: 2, faz: Binoculars, amigo: true },
        ]}
      />
      <Ordens I={Bomb} t="Carga" n="2" />
    </Tela>
  ),
};
