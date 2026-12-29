/** @jsxImportSource react */
/// <reference types="vite/client" />
// Telas do plano do Conflito (doc 59), com os componentes do próprio app. Nomes e valores de exemplo.
import '@fontsource-variable/archivo/wdth.css';
import {
  Bell,
  Check,
  ChevronLeft,
  Clock,
  Cog,
  HeartPulse,
  Lock,
  Map as MapIcon,
  Plus,
  Shield,
  Star,
  Swords,
  TriangleAlert,
  Undo2,
  UserPlus,
  User,
  Wheat,
  Hammer,
  Bomb,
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
import { BATALHA, Ico, src } from './conflito-hud';
import { noMercado, reais, VARIOS, CAMINHOS, tempo, tropa, TROPAS } from './textos-conflito.mjs';

const q = new URLSearchParams(location.search);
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
const No = ({ i, c, cls = '' }: { i: string[]; c: string; cls?: string }) => (
  <div className={`no ${cls}`} style={{ ['--c' as string]: c }}>
    <i>
      <Ico n={i[1]!} s={26} />
    </i>
    {i[0]!.replace('*', '')}
  </div>
);
const TELAS: Record<string, () => ReactNode> = {
  quartel: () => (
    <div className="cheia">
      <img src={src('m-quartel')} alt="" />
      <div className="faixa-topo">
        <span style={{ fontSize: 18 }}>Meu quartel</span>
        <span>
          <Swords size={18} /> 5 prontos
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
    <Tela t="Treinar pelotão" sub="Sargento leva 3 por batalha">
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
      <p className="obs">
        Falta algo? O jogo mostra o preço e compra no Mercado em um toque, sem limite por dia.
      </p>
    </Tela>
  ),
  comprar: () => {
    const t = tropa('engenheiros')!;
    const itens = Object.entries(t.gasta).map(([p, n]) => [p, n * 3, noMercado(p, n * 3)] as const);
    const total = itens.reduce((a, i) => a + i[2], 0);
    return (
      <Tela
        t="Comprar para a tropa"
        sub="3 pelotões de engenheiros"
        pe={<Button block>Comprar e treinar por {reais(total + t.soldo * 3)}</Button>}
      >
        {itens.map(([p, n, v]) => {
          const I = ICONE_P[p]!;
          return (
            <div className="ln" key={p}>
              <span className="ic">
                <I size={22} />
              </span>
              <span style={{ flex: 1 }}>
                <b>
                  {n} {VARIOS[p]!.replace('de ', '')}
                </b>
                <small>Mercado Nacional</small>
              </span>
              <b>{reais(v)}</b>
            </div>
          );
        })}
        <dl className="conta">
          <div>
            <dt>Recursos</dt>
            <dd>{reais(total)}</dd>
          </div>
          <div>
            <dt>Soldo</dt>
            <dd>{reais(t.soldo * 3)}</dd>
          </div>
          <div>
            <dt>Na sua carteira</dt>
            <dd>{reais(48000)}</dd>
          </div>
          <div>
            <dt>Sobra depois</dt>
            <dd>{reais(48000 - total - t.soldo * 3)}</dd>
          </div>
        </dl>
        <div className="fila">
          <div>
            <User size={20} />
            <span className="grow">
              <b>Um cidadão vende tábua mais barato</b>
            </span>
          </div>
          <small>60 tábuas por {reais(170 * 60)}. Você escolhe de quem comprar.</small>
        </div>
        <p className="obs">
          Vai direto para o depósito do quartel. Só serve para a tropa e não pode ser revendido.
        </p>
      </Tela>
    );
  },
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
  ...BATALHA,
  arvore: () => {
    const c = CAMINHOS[0]!;
    // Assalto e Comando abertas; as outras duas linhas fecharam.
    const est = (l: number, i: number) =>
      (l === 0 && i < 3) || (l === 3 && i < 2)
        ? 'feito-h'
        : (l === 0 && i === 3) || (l === 3 && i === 2)
          ? 'pode'
          : '';
    return (
      <Tela t="Habilidades" sub="3 pontos livres" pe={<Button block>Aprender por 3 pontos</Button>}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          {CAMINHOS.map((k, i) => (
            <span
              key={k.id}
              className="ic"
              style={{ width: 54, background: i ? undefined : '#fff', color: i ? k.cor : '#1b2230' }}
            >
              <Ico n={k.icone} />
            </span>
          ))}
        </div>
        <p className="txt" style={{ margin: 0 }}>
          <b>Infantaria:</b> 2 de 2 linhas abertas
        </p>
        <div className="colunas">
          {c.linhas.map((l, k) => (
            <div key={l.nome} className={k === 1 || k === 2 ? 'fechada' : ''}>
              <h4>{l.nome}</h4>
              {l.itens.map((i, n) => (
                <No key={i[0]} i={i} c={c.cor} cls={est(k, n)} />
              ))}
            </div>
          ))}
        </div>
        <div className="fila">
          <div>
            <Ico n="FastForward" />
            <span className="grow">
              <b>Carga total</b>
            </span>
            <span>Muda o jogo</span>
          </div>
          <small>Todos correm juntos por 10 s e não podem recuar.</small>
        </div>
      </Tela>
    );
  },
  arvorona: () => (
    <div className="faixas cabe">
      {CAMINHOS.map((c) => (
        <div key={c.id} style={{ ['--c' as string]: c.cor }}>
          <h2>
            <Ico n={c.icone} s={34} />
            {c.nome}
          </h2>
          {c.linhas.map((l) => (
            <section key={l.nome}>
              <h3>{l.nome}</h3>
              <div className="trilho">
                {l.itens.map((i, n) => (
                  <div key={i[0]} style={{ display: 'contents' }}>
                    {n ? <u /> : null}
                    <i className={`${i[0]!.endsWith('*') ? 'velha' : ''} ${n === 3 ? 'fim' : ''}`}>
                      <Ico n={i[1]!} s={26} />
                    </i>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ))}
    </div>
  ),
  ...Object.fromEntries(
    CAMINHOS.map((c) => [
      `cam-${c.id}`,
      () => (
        <div className="caminho cabe" style={{ ['--c' as string]: c.cor }}>
          <div className={`raiz ${c.raiz[0]!.endsWith('*') ? 'velha' : ''}`}>
            <i>
              <Ico n={c.raiz[1]!} s={27} />
            </i>
            <span>
              <b>{c.raiz[0]!.replace('*', '')}</b>
              <small>{c.raiz[2]}</small>
            </span>
          </div>
          <svg className="ramos" viewBox="0 0 1460 34" preserveAspectRatio="none">
            <path d="M730 0V17M177 34V17H1283V34M546 17V34M914 17V34" />
          </svg>
          <div className="galhos">
            {c.linhas.map((l) => (
              <div className="galho" key={l.nome}>
                <h3>{l.nome}</h3>
                <p>{l.frase}</p>
                {l.itens.map((i, n) => (
                  <div key={i[0]} className={`${i[0]!.endsWith('*') ? 'velha' : ''} ${n === 3 ? 'fim' : ''}`}>
                    <i>
                      <Ico n={i[1]!} s={27} />
                    </i>
                    <span>
                      <b>{i[0]!.replace('*', '')}</b>
                      <small>{i[2]}</small>
                      {n === 3 ? <em>Muda o jogo</em> : null}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      ),
    ]),
  ),
};
flushSync(() => createRoot(document.getElementById('root')!).render(TELAS[q.get('tela')!]!()));
await document.fonts.ready;
await Promise.all([...document.images].map((i) => i.decode()));
document.title = 'pronto';
