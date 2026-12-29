/** @jsxImportSource react */
/// <reference types="vite/client" />
// Telas do plano do Conflito (doc 59), com os componentes do próprio app. Nomes e valores de exemplo.
import '@fontsource-variable/archivo/wdth.css';
import * as Icones from 'lucide-react';
import {
  Bell,
  Check,
  ChevronLeft,
  Clock,
  Cog,
  Hand,
  HeartPulse,
  Lock,
  Map as MapIcon,
  Pause,
  Play,
  Plus,
  Shield,
  Star,
  Swords,
  Target,
  TriangleAlert,
  Undo2,
  UserPlus,
  User,
  Wheat,
  Hammer,
  Bomb,
  Crosshair,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import '../../apps/web/src/tokens.css';
import { Button } from '../../apps/web/src/ui';
import './empresas.css';
import './evolucao.css';
import './conflito.css';
import { CAMINHOS, LINHAS, tempo, tropa, TROPAS } from './textos-conflito.mjs';

const q = new URLSearchParams(location.search);
const src = (n: string) => `/@fs${q.get('imgs')}/${n}.jpg`;
const Ico = ({ n, s = 22 }: { n: string; s?: number }) => {
  const I = (Icones as unknown as Record<string, LucideIcon>)[n];
  if (!I) throw new Error(`Ícone ${n} não existe`);
  return <I size={s} strokeWidth={2.2} />;
};
const Tela = ({ t, sub, children, pe }: { t: string; sub?: string; children: ReactNode; pe?: ReactNode }) => (
  <div className="fone">
    <header className="topo">
      <ChevronLeft size={26} />
      <span>
        <b>{t}</b>
        {sub ? <small>{sub}</small> : null}
      </span>
    </header>
    <main>{children}</main>
    {pe ? <div className="pe">{pe}</div> : null}
  </div>
);
const Barra = ({ n, cor }: { n: number; cor?: string }) => (
  <div className="barra">
    <i style={{ width: `${n}%`, background: cor }} />
  </div>
);
const ICONE_P: Record<string, LucideIcon> = { pao: Wheat, tabua: Hammer, aco: Shield, maquinas: Cog };
const Gasto = ({ id }: { id: string }) => {
  const t = tropa(id)!;
  return (
    <span className="itens">
      <span>
        <Clock size={14} /> {tempo(t.min)}
      </span>
      {Object.entries(t.gasta).map(([p, n]) => {
        const I = ICONE_P[p]!;
        return (
          <span key={p}>
            <I size={14} /> {String(n)}
          </span>
        );
      })}
      <span>Đ {t.soldo / 100}</span>
    </span>
  );
};
const HUD = ({
  bg,
  children,
  vivos = [80, 100, 65, 100],
  sel = 1,
  amigos = false,
}: {
  bg: string;
  children: ReactNode;
  vivos?: number[];
  sel?: number;
  amigos?: boolean;
}) => (
  <div className="hud">
    <img src={src(bg)} alt="" />
    <div className="pels">
      {(vivos.length === 1
        ? ['infantaria']
        : amigos
          ? ['infantaria', 'engenheiros', 'mecanizada', 'batedores']
          : ['infantaria', 'engenheiros', 'blindada', 'artilharia']
      ).map((u, i) => (
        <span key={u} className={i === sel ? 'on' : amigos && i > 1 ? 'amigo' : ''}>
          <img src={src(`u-${u}`)} alt="" />
          <Barra n={vivos[i]!} cor={vivos[i]! < 70 ? '#f0b04a' : undefined} />
        </span>
      ))}
    </div>
    {children}
  </div>
);
const Acoes = ({ l, on }: { l: [LucideIcon, string][]; on?: number }) => (
  <div className="acoes">
    {l.map(([I, t], i) => (
      <span key={t} className={i === on ? 'on' : ''}>
        <I size={22} />
        {t}
      </span>
    ))}
  </div>
);
const Objetivos = ({ l }: { l: [string, boolean][] }) => (
  <div className="cx col" style={{ top: 12, left: 12 }}>
    {l.map(([t, ok]) => (
      <span key={t}>
        {ok ? <Check size={16} color="#6bd39a" /> : <Target size={16} />}
        {t}
      </span>
    ))}
  </div>
);
const Relogio = ({ t }: { t: string }) => (
  <div className="cx" style={{ top: 12, left: '50%', transform: 'translateX(-50%)', fontSize: 18 }}>
    <Clock size={18} />
    {t}
  </div>
);
const No = ({ i, c, cls = '' }: { i: string[]; c: string; cls?: string }) => (
  <div className={`no ${cls}`} style={{ ['--c' as string]: c }}>
    <i>
      <Ico n={i[1]!} s={26} />
    </i>
    {i[0]!.replace('*', '')}
  </div>
);
/** Linhas que ligam uma fileira da árvore à seguinte. */
const Fios = ({ de, a }: { de: number; a: number }) => {
  const xs = (n: number) => (n > 1 ? [25, 75] : [50]);
  const pares = de === a ? xs(de).map((x) => [x, x]) : xs(de).flatMap((x) => xs(a).map((y) => [x, y]));
  return (
    <svg className="fios" viewBox="0 0 100 10" preserveAspectRatio="none">
      {pares.map(([x, y]) => (
        <path key={`${x}${y}`} d={`M${x} 0L${y} 10`} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
};
const COMUNS: [LucideIcon, string][] = [
  [Hand, 'Parar'],
  [Shield, 'Proteger'],
  [Undo2, 'Recuar'],
];

const TELAS: Record<string, () => ReactNode> = {
  quartel: () => (
    <div className="cheia">
      <img src={src('m-quartel')} alt="" />
      <div className="faixa-topo">
        <span style={{ fontSize: 18 }}>Meu quartel</span>
        <span>
          <Swords size={18} /> 2 de 3 prontos
        </span>
      </div>
      <div className="toque">
        <div>
          <span className="ic">
            <Ico n="Dumbbell" />
          </span>
          <span className="grow">
            <b>Engenheiros em treino</b>
            <small>Prontos em 12 min</small>
          </span>
        </div>
        <Barra n={60} />
        <div className="duas" style={{ display: 'grid' }}>
          <Button variant="secondary">Treinar</Button>
          <Button>Mobilizar</Button>
        </div>
      </div>
    </div>
  ),
  treino: () => (
    <Tela t="Treinar pelotão" sub="Sargento: até 3 pelotões">
      <div className="fila">
        <div>
          <Ico n="Dumbbell" />
          <span className="grow">
            <b>Engenheiros</b>
          </span>
          <span className="relogio">
            <Clock /> 12 min
          </span>
        </div>
        <Barra n={60} />
      </div>
      {TROPAS.slice(0, 6).map((t, i) => (
        <div className={`tropa ${i > 4 ? 'off' : ''}`} key={t.id}>
          <img src={src(`u-${t.id}`)} alt="" />
          <span>
            <b>{t.nome}</b>
            {i > 4 ? <small>Abre como Capitão</small> : <Gasto id={t.id} />}
          </span>
          <span className={`mais ${i > 4 ? 'cinza' : ''}`}>
            {i > 4 ? <Lock size={20} /> : <Plus size={24} />}
          </span>
        </div>
      ))}
      <p className="obs">Falta algo? O jogo mostra o preço e compra no Mercado em um toque.</p>
    </Tela>
  ),
  mobilizar: () => (
    <Tela t="Mobilizar" sub="Marca do Ocidente, planície" pe={<Button block>Mobilizar 3 pelotões</Button>}>
      <h3>Quem vai</h3>
      <div className="sel">
        {['infantaria', 'batedores', 'engenheiros'].map((u) => (
          <span className="on" key={u}>
            <em>
              <Check size={15} strokeWidth={3} />
            </em>
            <img src={src(`u-${u}`)} alt="" />
            {tropa(u)!.nome}
          </span>
        ))}
      </div>
      <h3>Missão</h3>
      <div className="duas">
        <span className="on">
          <Bomb size={24} />
          Destruir o depósito
        </span>
        <span>
          <Ico n="RadioTower" s={24} />
          Tomar o rádio
        </span>
      </div>
      <h3>Com quem</h3>
      <div className="duas">
        <span className="on">
          <User size={24} />
          Ir sozinho
        </span>
        <span>
          <UserPlus size={24} />
          Convidar
        </span>
      </div>
      <dl className="conta">
        <div>
          <dt>Marcha</dt>
          <dd>10 min</dd>
        </div>
        <div>
          <dt>Batalha</dt>
          <dd>3 a 5 min</dd>
        </div>
        <div>
          <dt>Comida da viagem</dt>
          <dd>6 pães</dd>
        </div>
        <div>
          <dt>Dificuldade</dt>
          <dd>Média</dd>
        </div>
      </dl>
    </Tela>
  ),
  convite: () => (
    <Tela
      t="Convidar para a batalha"
      sub="Até 2 pessoas. É opcional"
      pe={<Button block>Ir sozinho mesmo</Button>}
    >
      {(
        [
          ['LM', 'Lia M.', 'No jogo agora', 'Convidada', true],
          ['RC', 'Rui C.', 'No jogo agora', 'Convidar', false],
          ['TA', 'Téo A.', 'Visto há 2 h', 'Convidar', false],
        ] as const
      ).map(([s, n, d, b, ok]) => (
        <div className="ln" key={n}>
          <span className="rosto">{s}</span>
          <span className="grow" style={{ flex: 1 }}>
            <b>{n}</b>
            <small>{d}</small>
          </span>
          {ok ? (
            <span className="relogio">
              <Clock /> 9 min
            </span>
          ) : (
            <Button size="sm" variant="secondary">
              {b}
            </Button>
          )}
        </div>
      ))}
      <div className="fila">
        <div>
          <Bell size={20} />
          <span className="grow">
            <b>Lia recebeu o aviso</b>
          </span>
        </div>
        <small>Ela tem até a tropa chegar. Se não entrar, a batalha começa do mesmo jeito.</small>
      </div>
      <h3>O que muda com convidado</h3>
      <p className="txt">
        Cada um comanda <b>os próprios pelotões</b>. O inimigo vem mais forte. A pausa vale para todos e cada
        pessoa tem duas.
      </p>
      <p className="txt">Cada um recebe o seu prêmio inteiro e perde só da própria tropa.</p>
    </Tela>
  ),
  aviso: () => (
    <div className="cheia bloqueio">
      <img src={src('m-frente')} alt="" />
      <div className="relogio-grande">
        <span>terça, 29 de dezembro</span>
        <b>17:21</b>
      </div>
      <div className="avisos">
        {(
          [
            [
              'agora',
              'Convite para uma batalha',
              'Uma pessoa que você segue chama você. A tropa chega em 9 min.',
            ],
            ['2 min', 'Sua tropa chegou', 'A batalha espera por você em Marca do Ocidente.'],
            ['12 min', 'Pelotão pronto', 'O treino dos engenheiros terminou.'],
          ] as const
        ).map(([h, t, d]) => (
          <div key={t}>
            <small>
              <Swords size={14} /> Nação Digital <i>{h}</i>
            </small>
            <b>{t}</b>
            <span>{d}</span>
          </div>
        ))}
      </div>
    </div>
  ),
  mapa: () => (
    <div className="cheia">
      <img src={src('m-mapa')} alt="" />
      <div className="faixa-topo">
        <span style={{ fontSize: 18 }}>Em marcha</span>
        <span>
          <MapIcon size={18} /> 3 pelotões
        </span>
      </div>
      <div className="toque">
        <div>
          <span className="ic">
            <TriangleAlert size={22} />
          </span>
          <span className="grow">
            <b>A ponte caiu</b>
            <small>Escolha o que a tropa faz. Sem resposta, ela contorna.</small>
          </span>
        </div>
        <div className="duas" style={{ display: 'grid' }}>
          <span>
            <Hammer size={22} />
            Consertar
            <small>5 tábuas</small>
          </span>
          <span>
            <Undo2 size={22} />
            Contornar
            <small>+4 min</small>
          </span>
        </div>
      </div>
    </div>
  ),
  resultado: () => (
    <Tela t="Vitória" sub="Marca do Ocidente" pe={<Button block>Voltar ao mapa</Button>}>
      <img className="cena" src={src('o-destruir')} alt="" style={{ height: 180 }} />
      <div className="estrelas">
        <Star size={42} fill="currentColor" />
        <Star size={56} fill="currentColor" />
        <Star size={42} />
      </div>
      <dl className="conta">
        <div>
          <dt>Depósito destruído</dt>
          <dd>1ª estrela</dd>
        </div>
        <div>
          <dt>Todos os pelotões voltaram</dt>
          <dd>2ª estrela</dd>
        </div>
        <div>
          <dt>Coronel preso</dt>
          <dd>Não</dd>
        </div>
      </dl>
      <div className="fila">
        <div>
          <Swords size={20} />
          <span className="grow">
            <b>Defesa inimiga: menos 2 pontos</b>
          </span>
        </div>
        <Barra n={64} cor="#ff8d8f" />
        <small>Enfraquecida em 64 de 100, somando todos os cidadãos.</small>
      </div>
      <dl className="conta">
        <div>
          <dt>XP militar</dt>
          <dd>+35</dd>
        </div>
        <div>
          <dt>Peças de equipamento</dt>
          <dd>+2</dd>
        </div>
        <div>
          <dt>
            <HeartPulse size={14} /> Feridos na enfermaria
          </dt>
          <dd>3, por 1 h</dd>
        </div>
        <div>
          <dt>Perdidos</dt>
          <dd>2 de infantaria</dd>
        </div>
      </dl>
    </Tela>
  ),
  arvore: () => {
    const c = CAMINHOS[0]!;
    const est = (i: number) =>
      i < 3 ? 'feito-h' : i === 3 ? 'feito-h' : i === 4 || i === 6 ? 'nao' : i === 5 ? 'pode' : '';
    return (
      <Tela t="Habilidades" sub="3 pontos livres" pe={<Button block>Aprender por 2 pontos</Button>}>
        <div className="abas-arv" style={{ display: 'flex', justifyContent: 'space-between' }}>
          {CAMINHOS.map((k, i) => (
            <span
              key={k.id}
              className="ic"
              style={{ width: 54, background: i ? undefined : '#fff', color: i ? k.cor : '#1b2230' }}
            >
              <Ico n={['Swords', 'Truck', 'Bomb', 'Binoculars', 'HeartPulse'][i]!} />
            </span>
          ))}
        </div>
        <div className="arvore">
          {LINHAS.map((l, i) => (
            <div key={i} style={{ display: 'contents' }}>
              {i ? <span className="fio" /> : null}
              {l.length > 1 ? (
                <div className="par2">
                  <No i={c.itens[l[0]!] as string[]} c={c.cor} cls={est(l[0]!)} />
                  {i === 2 ? <span className="ou">ou</span> : <span />}
                  <No i={c.itens[l[1]!] as string[]} c={c.cor} cls={est(l[1]!)} />
                </div>
              ) : (
                <No i={c.itens[l[0]!] as string[]} c={c.cor} cls={est(l[0]!)} />
              )}
            </div>
          ))}
        </div>
        <p className="obs">Cortina de fumaça: uma por batalha, o inimigo não vê por 15 s.</p>
      </Tela>
    );
  },
  batalha: () => (
    <HUD bg="h-batalha">
      <Objetivos
        l={[
          ['Destruir o depósito', false],
          ['Voltar com todos', false],
        ]}
      />
      <Relogio t="2:48" />
      <span className="bt ouro" style={{ top: 12, right: 12 }}>
        <Pause size={26} fill="currentColor" />
      </span>
      <Acoes l={[[Bomb, 'Carga'], ...COMUNS]} />
    </HUD>
  ),
  pausa: () => (
    <HUD bg="h-pausa" sel={3}>
      <Objetivos
        l={[
          ['Destruir o depósito', false],
          ['Voltar com todos', false],
        ]}
      />
      <Relogio t="Pausado" />
      <span className="bt ouro" style={{ top: 12, right: 12 }}>
        <Play size={26} fill="currentColor" />
      </span>
      <Acoes l={[[Crosshair, 'Barragem'], ...COMUNS]} on={0} />
    </HUD>
  ),
  tutorial: () => (
    <HUD bg="h-treino" vivos={[100]} sel={0}>
      <div className="guia" style={{ top: 12 }}>
        <Hand size={34} />
        <span>
          Toque no pelotão e depois do outro lado da ponte
          <small>Passo 2 de 5. No treino ninguém se perde.</small>
        </span>
      </div>
    </HUD>
  ),
  dupla: () => (
    <HUD bg="h-dupla" sel={1} amigos vivos={[80, 100, 90, 65]}>
      <Objetivos
        l={[
          ['Destruir o depósito', false],
          ['Tomar o rádio', true],
        ]}
      />
      <Relogio t="2:48" />
      <div className="cx" style={{ top: 90, left: 12 }}>
        <span className="rosto" style={{ width: 30, height: 30, fontSize: 12 }}>
          LM
        </span>
        Vou pela direita
      </div>
      <span className="bt ouro" style={{ top: 12, right: 12 }}>
        <Pause size={26} fill="currentColor" />
      </span>
      <Acoes l={COMUNS} />
    </HUD>
  ),
  arvorona: () => (
    <div className="arvorona cabe">
      {CAMINHOS.map((c, k) => (
        <div key={c.id} style={{ ['--c' as string]: c.cor }}>
          <h2>
            <Ico n={['Swords', 'Truck', 'Bomb', 'Binoculars', 'HeartPulse'][k]!} s={25} />
            {c.nome}
          </h2>
          {LINHAS.map((l, i) => (
            <div key={i} className="linha">
              {i ? <Fios de={LINHAS[i - 1]!.length} a={l.length} /> : null}
              <div
                className="par2"
                style={l.length > 1 ? undefined : { display: 'grid', gridTemplateColumns: '1fr' }}
              >
                {l.map((n, j) => (
                  <div key={n} style={{ display: 'contents' }}>
                    {j ? i === 2 ? <span className="ou">ou</span> : <span /> : null}
                    <No
                      i={c.itens[n] as string[]}
                      c={c.cor}
                      cls={c.itens[n]![0]!.endsWith('*') ? 'velha' : ''}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
};
flushSync(() => createRoot(document.getElementById('root')!).render(TELAS[q.get('tela')!]!()));
await document.fonts.ready;
await Promise.all([...document.images].map((i) => i.decode()));
document.title = 'pronto';
