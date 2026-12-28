/** @jsxImportSource react */
/// <reference types="vite/client" />
// Telas do plano de serviços da cidade (doc 57), com os componentes do próprio app. Valores de exemplo.
import '@fontsource-variable/archivo/wdth.css';
import {
  Bookmark,
  Bus,
  ChevronLeft,
  Clock,
  Ellipsis,
  Flame,
  FlaskConical,
  Heart,
  HeartPulse,
  Landmark,
  MapPin,
  MessageCircle,
  Recycle,
  Scale,
  Siren,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import '../../apps/web/src/tokens.css';
import '../../apps/web/src/ui/feed.css';
import { Button, Card } from '../../apps/web/src/ui';
import './empresas.css';
import './evolucao.css';

const q = new URLSearchParams(location.search);
const src = (n: string) => `/@fs${q.get('imgs')}/${n}.jpg`;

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
const Hora = ({ children }: { children: ReactNode }) => (
  <span className="relogio">
    <Clock /> {children}
  </span>
);
const Post = (o: {
  ministerio: string;
  foto: string;
  curtidas: number;
  falas: number;
  children: ReactNode;
}) => (
  <article className="ig-post" style={{ margin: '0 -20px', contentVisibility: 'visible' }}>
    <header className="ig-head">
      <span className="ig-who">
        <span className="ig-avatar" style={{ width: 42, height: 42, background: 'var(--navy, #1f3a68)' }}>
          <Landmark size={21} />
        </span>
        <span>
          <span className="ig-name">{o.ministerio}</span>
          <span className="ig-official">Oficial, publicação automática</span>
        </span>
      </span>
      <span style={{ flex: 1 }} />
      <Ellipsis size={22} />
    </header>
    <img
      src={src(o.foto)}
      alt=""
      style={{ display: 'block', width: '100%', height: 350, objectFit: 'cover' }}
    />
    <div className="ig-actions">
      <button className="on">
        <Heart size={24} fill="currentColor" color="#ff4d6d" /> {o.curtidas}
      </button>
      <button>
        <MessageCircle size={24} /> {o.falas}
      </button>
      <span style={{ flex: 1 }} />
      <button>
        <Bookmark size={24} />
      </button>
    </div>
    <p className="ig-cap" style={{ fontSize: 16, whiteSpace: 'pre-line' }}>
      {o.children}
    </p>
  </article>
);

const telas: Record<string, () => ReactNode> = {
  chamados: () => (
    <Tela t="Chamados" sub="A cidade precisa de você" pe={<Button block>Atender este chamado</Button>}>
      <div className="foto" style={{ height: 200 }}>
        <img src={src('p-reciclagem')} alt="" />
        <span className="selo">
          <Recycle size={16} /> Lixo na praça
        </span>
      </div>
      <Card>
        <Linha
          i={<MapPin />}
          t="Recolha os sacos antes da chuva"
          s="Coleta Nacional · até 1 minuto e meio"
          d={<Hora>1 h 40</Hora>}
        />
      </Card>
      <Card title="Abertos agora">
        <Linha i={<HeartPulse />} t="Plantão lotado" s="Pronto-socorro" d={<Hora>2 h 10</Hora>} />
        <Linha i={<Bus />} t="Ponto cheio" s="Perto da Escola" d={<Hora>55 min</Hora>} />
        <Linha i={<Flame />} t="Fumaça em uma casa" s="Perto da Feira" d={<Hora>1 h 05</Hora>} />
      </Card>
      <p className="obs">
        Qualquer cidadão pode atender. Vale como partida paga de mini jogo, até cinco por dia.
      </p>
    </Tela>
  ),
  carreira: () => (
    <Tela t="Sua carreira mudou" sub="Polícia" pe={<Button block>Levar meu XP para Jurista</Button>}>
      <Card>
        <Linha
          i={<Siren />}
          t="Você serviu como Investigador"
          s="O título fica no seu perfil, e os jogos continuam abertos"
        />
      </Card>
      <Card title="Para onde vão os seus 640 XP?">
        {(
          [
            [<Scale key="s" />, 'Jurista', 'Você já está nela · 300 XP viram 940', true],
            [<FlaskConical key="f" />, 'Cientista', 'Entrada direta, sem prova'],
            [<Landmark key="l" />, 'Economista', 'Entrada direta, sem prova'],
          ] as [ReactNode, string, string, boolean?][]
        ).map(([i, n, s, on]) => (
          <div
            key={n}
            className={`voto ${on ? 'on' : ''}`}
            style={{ background: 'var(--surface-2)', marginTop: 8 }}
          >
            <span className="ic">{i}</span>
            <span className="grow">
              <b>{n}</b>
              <small>{s}</small>
            </span>
          </div>
        ))}
      </Card>
      <Card>
        <Linha t="Pontos de habilidade" s="Voltam com o XP, para gastar na nova carreira" />
        <Linha t="Salário garantido: Đ160 por dia" s="Até a sua nova patente pagar mais" />
      </Card>
      <p className="obs">A patente nova continua pedindo exame, missões e tempo.</p>
    </Tela>
  ),
  pesquisa: () => (
    <Tela t="Feed" pe={<Button block>Ver no mapa</Button>}>
      <Post ministerio="Min. do Desenvolvimento" foto="p-irrigacao" curtidas={37} falas={6}>
        {`Pesquisa concluída: Irrigação.\nAs fazendas do país passam a produzir 6% a mais, e a água já chega aos campos do bairro. Próximo passo possível: Agricultura de precisão.`}
      </Post>
    </Tela>
  ),
  obra: () => (
    <Tela t="Feed" pe={<Button block>Ver no mapa</Button>}>
      <Post ministerio="Ministério da Saúde" foto="p-hospital" curtidas={52} falas={11}>
        {`O Hospital está pronto.\nA Saúde do bairro foi de 47 para 94. Foram 18 cidadãos na obra: obrigado a cada um. Faltam 6 obras para virar Cidade.`}
      </Post>
    </Tela>
  ),
};

flushSync(() => createRoot(document.getElementById('root')!).render(telas[q.get('tela')!]!()));
await document.fonts.ready;
await Promise.all([...document.images].map((i) => i.decode()));
document.title = 'pronto';
