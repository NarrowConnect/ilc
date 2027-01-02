/** @jsxImportSource react */
/// <reference types="vite/client" />
// Telas do plano da aba Governo (doc 61), com os componentes do próprio app. Os números são de exemplo.
import '@fontsource-variable/archivo/wdth.css';
import * as I from 'lucide-react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import '../../apps/web/src/tokens.css';
import { Button, Pill } from '../../apps/web/src/ui';
import './empresas.css';
import './governo.css';

const q = new URLSearchParams(location.search);
const cena = (id: string) => `/@fs${q.get('imgs')}/${id}.jpg`;
const FOTOS = import.meta.glob<string>('../../apps/web/src/art/{posts,mini}/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
const post = (id: string) => FOTOS[`../../apps/web/src/art/posts/${id}.webp`]!;
const mini = (id: string) => FOTOS[`../../apps/web/src/art/mini/${id}.webp`]!;

const ABAS = ['Hoje', 'Votação', 'Ministérios', 'Ciência'];
const MENU = [
  [I.House, 'Início'],
  [I.Globe, 'Mundo'],
  [I.Swords, 'Conflito'],
  [I.Landmark, 'Governo'],
  [I.UserRound, 'Cidadão'],
  [I.Menu, 'Mais'],
] as const;
const Aba = ({ on, children }: { on: string; children: ReactNode }) => (
  <div className="fone gov">
    <div className="cab">
      Governo <I.Music size={22} />
    </div>
    <div className="abas">
      {ABAS.map((a) => (
        <span key={a} className={a === on ? 'on' : ''}>
          {a}
        </span>
      ))}
    </div>
    <main>{children}</main>
    <div className="nav">
      {MENU.map(([Ic, n]) => (
        <span key={n} className={n === 'Governo' ? 'on' : ''}>
          <Ic size={23} />
          {n}
        </span>
      ))}
    </div>
  </div>
);
const Janela = ({ t, sub, children }: { t: string; sub?: string; children: ReactNode }) => (
  <div className="fone gov">
    <header className="topo">
      <I.ChevronLeft size={26} />
      <span>
        <b>{t}</b>
        {sub ? <small>{sub}</small> : null}
      </span>
    </header>
    <main>{children}</main>
  </div>
);
const Barra = ({ v, ok }: { v: number; ok?: boolean }) => (
  <span className={`g-bar ${ok ? 'ok' : ''}`}>
    <i style={{ width: `${v}%` }} />
  </span>
);
const Linha = ({ f, t, s, v, d }: { f: string; t: string; s: string; v?: number; d?: ReactNode }) => (
  <div className="g-ln">
    <img src={f} alt="" />
    <span className="grow">
      <b>{t}</b>
      <small>{s}</small>
      {v === undefined ? null : <Barra v={v} />}
    </span>
    {d ?? <I.ChevronRight size={20} />}
  </div>
);
const Opcao = ({ f, t, s, on }: { f: string; t: string; s: ReactNode; on?: string }) => (
  <div>
    <div className="g-op">
      <img src={post(f)} alt="" />
      <span>
        <b>{t}</b>
        <small>{s}</small>
      </span>
    </div>
    <div className="g-sn">
      {['Sim', 'Não', 'Branco'].map((x) => (
        <span key={x} className={x === on ? 'on' : ''}>
          {x}
        </span>
      ))}
    </div>
  </div>
);
const Passo = ({ c = '', i, t, s }: { c?: string; i: ReactNode; t: string; s: string }) => (
  <div className={c}>
    <i>{i}</i>
    <span>
      <b>{t}</b>
      <small>{s}</small>
    </span>
  </div>
);
const Chave = ({ t, s }: { t: string; s: string }) => (
  <div className="g-ln">
    <span className="grow">
      <b>{t}</b>
      <small>{s}</small>
    </span>
    <span className="g-tg" />
  </div>
);
const Min = ({ f, n, nv, s }: { f: string; n: string; nv: string; s: string }) => (
  <span>
    <span className="ft">
      <img src={f} alt="" />
      <span className="nv">Nível {nv}</span>
    </span>
    <b>{n}</b>
    <small>{s}</small>
  </span>
);

const DINHEIRO = [
  ['Infraestrutura', 8700, '#e5bc4b'],
  ['Desenvolvimento', 4300, '#a9c1e6'],
  ['Ciência', 3600, '#8aa9d9'],
  ['Saúde', 3200, '#6c8fc6'],
  ['Educação', 2900, '#5477b0'],
  ['Cultura', 1700, '#435f8f'],
  ['Defesa', 1500, '#354a6e'],
] as const;

const telas: Record<string, () => ReactNode> = {
  hoje: () => (
    <Aba on="Hoje">
      <div className="g-capa">
        <img className="g-foto" src={post('tech-saneamento')} alt="" style={{ height: 178 }} />
        <span className="leg">
          <b>Vote nas pesquisas da semana</b>
          <small>12 de 20 já votaram. Termina quinta, às 9h</small>
        </span>
      </div>
      <Button block>
        <I.Vote size={18} /> Votar
      </Button>
      <h3>Acontecendo agora</h3>
      <Linha f={post('work-hospital')} t="Obra: Hospital" s="Faltam 340 tábuas. Ajude com 20" v={71} />
      <Linha f={post('tech-irrigacao')} t="Pesquisa: Irrigação" s="180 de 300 pontos" v={60} />
      <Linha f={mini('plantao')} t="Meta da Saúde" s="34 de 50 partidas no Plantão Médico" v={68} />
      <div className="g-at">
        {(
          [
            [I.CalendarDays, 'Semana'],
            [I.Hammer, 'Projetos'],
            [I.Scale, 'Justiça'],
            [I.ScrollText, 'Constituição'],
          ] as const
        ).map(([Ic, n]) => (
          <span key={n}>
            <i>
              <Ic size={24} />
            </i>
            {n}
          </span>
        ))}
      </div>
    </Aba>
  ),
  cedula: () => (
    <Aba on="Votação">
      <div className="g-ln">
        <span className="grow">
          <b>Pesquisa da semana</b>
          <small>1ª parte: aprovar. Termina quinta, às 9h</small>
        </span>
        <Pill tone="muted">12 de 20</Pill>
      </div>
      <Opcao
        f="tech-saneamento"
        t="Saneamento"
        s="+6 pontos de saúde. Đ 900 do Ministério da Saúde"
        on="Sim"
      />
      <Opcao
        f="tech-hidreletrica"
        t="Hidrelétrica"
        s="Produção de tudo 4% maior. Đ 2.400 da Infraestrutura"
        on="Sim"
      />
      <Opcao f="tech-astronomia" t="Astronomia" s="Pesquisas 3% mais rápidas. Đ 1.200 da Ciência" on="Não" />
      <Button block>
        <I.Vote size={18} /> Confirmar voto secreto
      </Button>
    </Aba>
  ),
  ordem: () => (
    <Aba on="Votação">
      <div>
        <b style={{ fontSize: 19 }}>Qual vem primeiro?</b>
        <small>2ª parte: pôr em ordem. Termina sábado, às 9h</small>
      </div>
      {(
        [
          ['1', 'tech-saneamento', 'Saneamento', 'Aprovada com 14 votos Sim'],
          ['2', 'tech-hidreletrica', 'Hidrelétrica', 'Aprovada com 11 votos Sim'],
        ] as const
      ).map(([n, f, t, s]) => (
        <div className="g-ord" key={n}>
          <em>{n}</em>
          <img src={post(f)} alt="" />
          <span className="grow">
            <b>{t}</b>
            <small>{s}</small>
          </span>
          <I.GripVertical size={22} color="var(--muted)" />
        </div>
      ))}
      <Button block>Confirmar a ordem</Button>
      <h3>Próxima obra do bairro</h3>
      <div className="g-min">
        <span>
          <img src={post('work-tecnica')} alt="" />
          <b>Escola técnica</b>
          <small>Educação: +50 mil atendidos</small>
        </span>
        <span>
          <img src={post('work-teatro')} alt="" />
          <b>Teatro</b>
          <small>Lazer: +30 mil atendidos</small>
        </span>
      </div>
      <p className="g-nota">
        As duas votações agora ficam no mesmo lugar. A do bairro continua aparecendo também no mapa.
      </p>
    </Aba>
  ),
  semana: () => (
    <Janela t="Semana do governo" sub="Tudo com dia e hora marcados">
      <div className="g-sem">
        {['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map((d, i) => (
          <span key={d} className={i === 3 ? 'on' : ''}>
            {d}
            <b>{4 + i}</b>
          </span>
        ))}
      </div>
      <div className="g-tl">
        <Passo
          c="ok"
          i={<I.Check size={21} />}
          t="Segunda, 9h: a semana começa"
          s="A verba saiu e a votação abriu com 3 pesquisas"
        />
        <Passo
          c="on"
          i={<I.ListOrdered size={21} />}
          t="Quinta, 9h: pôr em ordem"
          s="2 pesquisas foram aprovadas. Escolha a primeira"
        />
        <Passo
          i={<I.FlaskConical size={21} />}
          t="Sábado, 9h: a mais votada começa"
          s="Se não houver vaga, ela é a próxima da fila"
        />
        <Passo
          i={<I.PartyPopper size={21} />}
          t="Sábado, 20h: Copa na praça"
          s="Evento marcado pela administração. 9 inscritos"
        />
        <Passo
          i={<I.Newspaper size={21} />}
          t="Domingo, 18h: resumo da semana"
          s="O que mudou no país, no Feed e aqui"
        />
      </div>
      <div className="g-ln">
        <span className="ic">
          <I.BellRing />
        </span>
        <span className="grow">
          <b>Avisar no celular</b>
          <small>Votação aberta, último dia e resumo</small>
        </span>
        <span className="g-tg" />
      </div>
    </Janela>
  ),
  piloto: () => (
    <Janela t="Piloto do governo" sub="Só a administração vê">
      <Chave t="Governo andando sozinho" s="Desligue para pausar tudo na hora" />
      <h3>O que vai acontecer</h3>
      <div className="g-tl">
        <Passo
          i={<I.Coins size={21} />}
          t="Segunda, 9h: sair a verba"
          s="Đ 7.300 para 4 ministérios. Limite: Đ 20.000"
        />
        <Passo
          i={<I.Vote size={21} />}
          t="Segunda, 9h: abrir a votação"
          s="Saneamento, Hidrelétrica e Astronomia"
        />
      </div>
      <div className="g-ad">
        <Button variant="secondary">Trocar opções</Button>
        <Button variant="secondary">Pular a semana</Button>
      </div>
      <h3>O que anda sozinho</h3>
      <Chave t="Repartir a verba" s="Para com o Tesouro abaixo de Đ 300.000" />
      <Chave t="Abrir a votação de pesquisas" s="Três opções civis, a cada semana" />
      <Chave t="Começar a mais votada" s="Pesquisa militar continua só com você" />
      <Chave t="Publicar o resumo de domingo" s="No Feed, sem citar jogador" />
    </Janela>
  ),
  ministerios: () => (
    <Aba on="Ministérios">
      <img
        className="g-foto"
        src={cena('esplanada')}
        alt=""
        style={{ height: 128, objectPosition: '50% 40%' }}
      />
      <div className="g-min">
        <Min f={post('work-tratamento')} n="Infraestrutura" nv="III" s="9 entregas" />
        <Min f={post('work-hospital')} n="Saúde" nv="II" s="4 entregas" />
        <Min f={post('work-creche')} n="Educação" nv="II" s="3 entregas" />
        <Min f={post('work-feira')} n="Desenvolvimento" nv="II" s="4 entregas" />
        <Min f={post('tech-computacao_basica')} n="Ciência" nv="I" s="1 entrega" />
        <Min f={post('work-coreto')} n="Cultura" nv="I" s="1 entrega" />
      </div>
      <div className="g-ln">
        <span className="ic">
          <I.PieChart />
        </span>
        <span className="grow">
          <b>Contas do governo</b>
          <small>Para onde vai cada Đ&nbsp;100</small>
        </span>
        <I.ChevronRight size={20} />
      </div>
    </Aba>
  ),
  saude: () => (
    <Janela t="Ministério da Saúde" sub="Nível II, 4 entregas. Faltam 2 para o III">
      <img className="g-foto" src={cena('nivel2')} alt="" style={{ height: 168 }} />
      <div className="g-ln">
        <span className="g-rosto">AL</span>
        <span className="grow">
          <b>Ana Lima</b>
          <small>No cargo desde 4 de janeiro</small>
        </span>
        <Pill tone="muted">Titular</Pill>
      </div>
      <h3>Meta da semana</h3>
      <Linha
        f={mini('plantao')}
        t="50 partidas no Plantão Médico"
        s="34 feitas por 11 cidadãos"
        v={68}
        d={<Button>Jogar</Button>}
      />
      <h3>Em andamento</h3>
      <Linha f={post('work-hospital')} t="Hospital" s="Obra: 71% do material" v={71} />
      <h3>Já entregou</h3>
      <div className="g-ad" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        {['work-posto', 'work-socorro', 'tech-medicina_avancada', 'tech-vacinacao_em_massa'].map((f) => (
          <img key={f} className="g-foto" src={post(f)} alt="" style={{ height: 66, borderRadius: 13 }} />
        ))}
      </div>
    </Janela>
  ),
  contas: () => (
    <Janela t="Contas do governo" sub="Orçamento e despesas na mesma tela">
      <div>
        <small>Tesouro Nacional</small>
        <b style={{ fontSize: 34, fontWeight: 780 }}>Đ&nbsp;1.184.200</b>
      </div>
      <h3>Para onde foi cada Đ&nbsp;100 no mês</h3>
      <div className="g-split">
        {DINHEIRO.map(([n, v, c]) => (
          <i key={n} style={{ flex: v, background: c }} />
        ))}
      </div>
      <div className="g-din">
        {DINHEIRO.map(([n, v, c]) => (
          <div key={n}>
            <i style={{ background: c }} />
            {n}
            <em>Đ&nbsp;{v.toLocaleString('pt-BR')}</em>
          </div>
        ))}
      </div>
      <h3>O que esse dinheiro virou</h3>
      <Linha f={post('work-tratamento')} t="Tratamento de água" s="Đ 2.440 pagos às empresas dos jogadores" />
      <Linha f={post('tech-irrigacao')} t="Pesquisa: Irrigação" s="Đ 1.800" />
    </Janela>
  ),
  resumo: () => (
    <Janela t="Resumo da semana" sub="Domingo, 10 de janeiro">
      <div className="g-capa">
        <img className="g-foto" src={post('work-hospital')} alt="" style={{ height: 186 }} />
        <span className="leg">
          <b>O Hospital ficou pronto</b>
          <small>17 cidadãos ajudaram na obra</small>
        </span>
      </div>
      <h3>Antes e depois</h3>
      <div className="g-ad">
        <div>
          <small>Saúde da cidade</small>
          <b>
            52 → <span className="up">68</span>
          </b>
        </div>
        <div>
          <small>Produção das empresas</small>
          <b>
            +4% → <span className="up">+6%</span>
          </b>
        </div>
      </div>
      <Linha
        f={post('tech-saneamento')}
        t="Saneamento começou"
        s="A escolha dos cidadãos. 16 de 20 votaram"
        d={<span />}
      />
      <h3>A sua parte</h3>
      <div className="g-fig">
        {[
          ['2', 'votações'],
          ['3', 'dias de obra'],
          ['40', 'tábuas'],
        ].map(([v, l]) => (
          <span key={l}>
            <b>{v}</b>
            <small>{l}</small>
          </span>
        ))}
      </div>
      <p className="g-nota">Só você vê a sua parte. O voto é secreto: nem o jogo sabe o que você escolheu.</p>
      <div className="cta">
        <Button block>Ver o Hospital no mapa</Button>
      </div>
    </Janela>
  ),
  perfil: () => (
    <Janela t="Perfil">
      <div className="g-ln">
        <span className="g-rosto" style={{ width: 76, height: 76, fontSize: 27 }}>
          BR
        </span>
        <span className="grow">
          <b style={{ fontSize: 22 }}>Bruno Reis</b>
          <small style={{ color: 'var(--gold)', fontWeight: 700 }}>Voz ativa</small>
        </span>
      </div>
      <h3>Medalhas do governo</h3>
      <div className="g-md">
        {(
          [
            [I.Vote, 'Primeiro voto', '1 votação', 1],
            [I.Megaphone, 'Voz ativa', '10 votações', 1],
            [I.HardHat, 'Construtor', '10 dias de obra', 1],
            [I.CalendarCheck, 'Cidadão presente', '4 semanas', 0],
            [I.Landmark, 'Pilar da nação', '12 semanas', 0],
            [I.Award, 'Ministro', '30 dias no cargo', 0],
          ] as const
        ).map(([Ic, n, s, tem]) => (
          <span key={n} className={tem ? '' : 'nao'}>
            <i>
              <Ic size={34} />
            </i>
            <b>{n}</b>
            <small style={{ fontSize: 12.5 }}>{s}</small>
          </span>
        ))}
      </div>
      <h3>Título ao lado do nome</h3>
      <div className="g-esc on">
        <I.Megaphone size={24} />
        <span className="grow">
          <b>Voz ativa</b>
          <small>Aparece no Feed e no perfil</small>
        </span>
        <I.Check size={22} />
      </div>
      <div className="g-esc">
        <I.HardHat size={24} />
        <span className="grow">
          <b>Construtor</b>
          <small>Toque para usar</small>
        </span>
      </div>
      <div className="g-esc">
        <I.EyeOff size={24} />
        <span className="grow">
          <b>Sem título</b>
        </span>
      </div>
    </Janela>
  ),
  ministro: () => (
    <Janela t="Gabinete da Saúde" sub="Só quem está no cargo vê">
      <h3>Escolha a meta da semana</h3>
      {(
        [
          ['plantao', '50 partidas no Plantão Médico', 'Todos podem jogar', 1],
          ['raiox', '40 partidas no Raio-X', 'Todos podem jogar', 0],
          ['', '15 Chamados de saúde atendidos', 'Melhora o índice da cidade', 0],
        ] as const
      ).map(([f, t, s, on]) => (
        <div className={`g-esc ${on ? 'on' : ''}`} key={f}>
          <img
            src={f ? mini(f) : post('work-socorro')}
            alt=""
            style={{ width: 56, height: 56, borderRadius: 13, objectFit: 'cover' }}
          />
          <span className="grow">
            <b>{t}</b>
            <small>{s}</small>
          </span>
          {on ? <I.Check size={22} /> : null}
        </div>
      ))}
      <Button block>Definir a meta</Button>
      <h3>Falar pelo ministério</h3>
      <div className="g-esc" style={{ display: 'block' }}>
        <p style={{ margin: 0, lineHeight: 1.45 }}>
          O Hospital está quase pronto. Quem tiver tábua no depósito, esta é a hora de ajudar!
        </p>
        <div className="g-ln" style={{ marginTop: 14 }}>
          <I.ImagePlus size={22} />
          <span className="grow" />
          <Button variant="secondary">Publicar no Feed</Button>
        </div>
      </div>
      <p className="g-nota">Uma publicação por dia. O cargo não mexe em dinheiro e não dá voto a mais.</p>
    </Janela>
  ),
  nomear: () => (
    <Janela t="Nomear ministro" sub="Só a administração vê">
      <div className="g-ln">
        <img src={cena('nivel2')} alt="" />
        <span className="grow">
          <b>Ministério da Educação</b>
          <small>Sem ministro. O jogo escolhe a meta</small>
        </span>
      </div>
      <h3>Quem mais ajudou a Educação</h3>
      {(
        [
          ['CS', 'Carla Souza', '14 quizzes e 5 dias de obra no mês', 1, '#4f8a63'],
          ['DM', 'Diego Melo', '11 quizzes no mês', 0, '#8a5a35'],
          ['EP', 'Elisa Prado', '9 quizzes e 2 dias de obra no mês', 0, '#6a5b9c'],
        ] as const
      ).map(([a, t, s, on, c]) => (
        <div className={`g-esc ${on ? 'on' : ''}`} key={a}>
          <span className="g-rosto" style={{ width: 48, height: 48, fontSize: 17, background: c }}>
            {a}
          </span>
          <span className="grow">
            <b>{t}</b>
            <small>{s}</small>
          </span>
          {on ? <I.Check size={22} /> : null}
        </div>
      ))}
      <div className="g-tl">
        <Passo i={<I.Send size={20} />} t="A pessoa recebe o convite" s="Só assume o cargo se aceitar" />
        <Passo
          i={<I.CalendarDays size={20} />}
          t="O cargo dura 30 dias"
          s="Você pode renovar ou encerrar antes"
        />
      </div>
      <Button block>Convidar Carla Souza</Button>
    </Janela>
  ),
};

const root = createRoot(document.getElementById('root')!);
flushSync(() => root.render(telas[q.get('tela') ?? 'hoje']!()));
await document.fonts.ready;
await Promise.all(
  [...document.images].map((i) => i.decode().catch(() => console.log('imagem', i.src.slice(0, 90)))),
);
document.title = 'pronto';
