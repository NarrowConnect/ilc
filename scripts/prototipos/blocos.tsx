/** @jsxImportSource react */
/// <reference types="vite/client" />
// Telas do plano da cidade com um bloco por cidadão (doc 58), com os componentes do próprio app. Valores de exemplo.
import '@fontsource-variable/archivo/wdth.css';
import {
  BrickWall,
  Building2,
  Check,
  ChevronLeft,
  Clock,
  Download,
  Droplets,
  Factory,
  Gift,
  Hammer,
  HeartPulse,
  House,
  Lock,
  Paintbrush,
  PaintBucket,
  Sparkles,
  Sprout,
  Smartphone,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import '../../apps/web/src/tokens.css';
import { Button, Card } from '../../apps/web/src/ui';
import './empresas.css';
import './evolucao.css';
import './blocos.css';
import { EXEMPLO, NOTA, PARCELAS, SAUDE, SAUDE_CIDADE } from './textos-blocos.mjs';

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
const Barra = ({ n, cor = 'var(--ok)', marcas = false }: { n: number; cor?: string; marcas?: boolean }) => (
  <div className="trilha">
    <i style={{ width: `${n}%`, background: cor }} />
    {marcas ? (
      <>
        <em style={{ left: '40%' }} />
        <em style={{ left: '70%' }} />
      </>
    ) : null}
  </div>
);
const Attr = ({ i, t, n }: { i: ReactNode; t: string; n: number }) => (
  <div className="attr">
    <span className="ic">{i}</span>
    <b>{t}</b>
    <span className="n">{n}</span>
    <Barra n={n} marcas cor={n >= 70 ? 'var(--ok)' : '#e0a93a'} />
  </div>
);
const Preco = ({ d, t, h }: { d?: string; t?: number; h?: string }) => (
  <span className="preco">
    {d ? <b>Đ {d}</b> : null}
    {t ? (
      <span>
        <BrickWall size={15} /> {t}
      </span>
    ) : null}
    {h ? (
      <span>
        <Clock size={15} /> {h}
      </span>
    ) : null}
  </span>
);
const [parD, parT, parH] = PARCELAS[5]!;
const telas: Record<string, () => ReactNode> = {
  bloco: () => (
    <div className="mapa">
      <img src={src('m-bloco')} alt="" />
      <div className="faixa-topo tres">
        <span>
          <Sparkles /> {EXEMPLO.cuidado}
        </span>
        <span>
          <HeartPulse /> {SAUDE}
        </span>
        <span>
          <Factory /> +5%
        </span>
      </div>
      <div className="bolsa">
        <span>
          <BrickWall size={18} /> 84
        </span>
        <span>
          <Sprout size={18} /> 18
        </span>
        <span>
          <PaintBucket size={18} /> 7
        </span>
      </div>
      <div className="toque alto">
        <Linha i={<Gift />} t="3 coisas prontas" s="2 mudas, 6 tijolos e Đ 30" d={<Button>Coletar</Button>} />
        <div className="quatro">
          <span>
            <Hammer /> Construir
          </span>
          <span>
            <Paintbrush /> Decorar
          </span>
          <span>
            <Sparkles /> Cuidar
          </span>
          <span>
            <Users /> Visitar
          </span>
        </div>
      </div>
    </div>
  ),
  construir: () => (
    <Tela t="Construir no meu bloco" sub="2 parcelas livres">
      <div className="abas">
        <b>Produção</b>
        <span>Serviços</span>
        <span>Verde</span>
        <span>Enfeites</span>
      </div>
      {(
        [
          ['p-horta', 'Horta', '2 mudas a cada 4 h', '150', 0, '30 min'],
          ['p-olaria', 'Olaria', '6 tijolos a cada 8 h', '200', 0, '1 h'],
          ['p-atelie', 'Ateliê', '2 tintas a cada 12 h', '400', 15, '4 h'],
          ['p-lojinha', 'Lojinha', 'Đ 20 por dia', '600', 25, '8 h'],
          ['p-empresa', 'Empresa', 'Você já tem uma. Dá para ampliar', '', 0, ''],
        ] as const
      ).map(([f, n, r, d, t, h]) => (
        <div className="voto" key={n}>
          <img className="mini" src={src(f)} alt="" />
          <span className="grow">
            <b>{n}</b>
            <small>{r}</small>
            {d ? <Preco d={d} t={t} h={h} /> : null}
          </span>
        </div>
      ))}
    </Tela>
  ),
  parcela: () => (
    <Tela
      t="Abrir parcela"
      sub="A oitava das nove do seu bloco"
      pe={<Button block>Abrir por Đ {parD}</Button>}
    >
      <div className="foto" style={{ height: 220 }}>
        <img src={src('bonito')} alt="" />
        <span className="selo">
          <Lock size={16} /> Mato no fundo do bloco
        </span>
      </div>
      <Card title="O que pede">
        <Linha t={`Đ ${parD}`} s="Você tem Đ 1.340" d={<Check color="var(--ok)" />} />
        <Linha t={`${parT} tijolos`} s="Você tem 84" d={<Check color="var(--ok)" />} />
        <Linha
          t="Cuidado em 50 ou mais"
          s={`O seu está em ${EXEMPLO.cuidado}`}
          d={<Check color="var(--ok)" />}
        />
        <Linha t={`${parH} horas de obra`} s="Os aceleradores funcionam aqui" d={<Clock size={20} />} />
      </Card>
      <Card title="O que ganha">
        <Linha i={<House />} t="Mais 9 lotes" s="Cabe um prédio grande ou quatro pequenos" />
      </Card>
    </Tela>
  ),
  indices: () => (
    <Tela t="Índices" sub="O seu bloco e a cidade" pe={<Button block>Cuidar do meu bloco</Button>}>
      <Card title="Meu bloco">
        <Attr i={<Sparkles />} t="Cuidado" n={EXEMPLO.cuidado} />
        <Attr i={<HeartPulse />} t="Saúde" n={SAUDE} />
        <Linha t={`Nota ${NOTA}`} s="Sua empresa produz 5% a mais" />
      </Card>
      <Card title="Cidade">
        <Attr i={<HeartPulse />} t="Saúde" n={SAUDE_CIDADE} />
        <dl className="conta">
          <div>
            <dt>Obras e pesquisas (70%)</dt>
            <dd>{EXEMPLO.obrasSaude}</dd>
          </div>
          <div>
            <dt>Média dos blocos (30%)</dt>
            <dd>{EXEMPLO.blocosSaude}</dd>
          </div>
        </dl>
        <Linha t="Todas as empresas: +2%" s="Pela Saúde da cidade em 70" />
      </Card>
      <p className="obs">Quem está fora há mais de 7 dias não entra na média.</p>
    </Tela>
  ),
  visita: () => (
    <div className="mapa">
      <img src={src('m-visita')} alt="" />
      <div className="faixa-topo tres visita">
        <span className="grow">
          <House /> Recanto da Praia
        </span>
        <span>
          <Star /> 128
        </span>
      </div>
      <div className="toque alto">
        <Linha
          i={<Droplets />}
          t="Regar a horta"
          s="Você ganha 1 muda. O bloco ganha 2 de cuidado"
          d={<Button>Regar</Button>}
        />
        <Linha i={<Trash2 />} t="Recolher o lixo" s="Já fizeram hoje" d={<Check color="var(--ok)" />} />
        <div className="pontos">
          <i className="on" />
          <i className="on" />
          <i />
          <i />
          <i />
          <span>2 de 5 visitas com ajuda hoje</span>
        </div>
      </div>
    </div>
  ),
  estilo: () => (
    <Tela t="Estilo" sub="Postinho" pe={<Button block>Aplicar por 1 tinta</Button>}>
      <div className="abas duas">
        <b>Só este prédio</b>
        <span>Bloco inteiro</span>
      </div>
      <div className="foto" style={{ height: 230 }}>
        <img src={src('o-moderno')} alt="" />
        <span className="selo">
          <PaintBucket size={16} /> Prévia: Moderno
        </span>
      </div>
      <div className="seis">
        {(['classico', 'colonial', 'campo', 'praia', 'moderno', 'futuro'] as const).map((e, i) => (
          <span key={e} className={e === 'moderno' ? 'on' : ''}>
            <img src={src(`o-${e}`)} alt="" />
            {['Clássico', 'Colonial', 'Campo', 'Praia', 'Moderno', 'Futuro'][i]}
          </span>
        ))}
      </div>
      <Card title="Cor da parede">
        <div className="cores">
          {['#fbfaf6', '#8fd6d2', '#f7e3a1', '#f4cfc5', '#cfe3f2', '#d5ecc6'].map((c, i) => (
            <i key={c} className={i ? '' : 'on'} style={{ background: c }} />
          ))}
        </div>
      </Card>
    </Tela>
  ),
  enfeites: () => (
    <Tela t="Enfeites" sub="Você tem 14 dos 42" pe={<Button block>Pôr no bloco</Button>}>
      <div className="abas">
        <b>Todos</b>
        <span>Jardim</span>
        <span>Lazer</span>
        <span>Conquistas</span>
      </div>
      <div className="seis">
        {(
          [
            ['f-poco', 'Poço'],
            ['f-girassol', 'Girassóis'],
            ['f-xadrez', 'Xadrez'],
            ['f-guardasol', 'Guarda-sol'],
            ['f-trofeu', 'Troféu'],
            ['f-bicicleta', 'Bicicleta'],
            ['f-arco', 'Arco de flores'],
            ['f-robo', 'Robô'],
            ['f-barco', 'Veleiro'],
            ['f-ponte', 'Ponte'],
            ['f-mural', 'Mural'],
            ['f-balao', 'Balão'],
          ] as const
        ).map(([f, n]) => (
          <span key={f} className={f === 'f-poco' ? 'on' : ''}>
            <img src={src(f)} alt="" />
            {n}
          </span>
        ))}
      </div>
    </Tela>
  ),
  seguir: () => (
    <div className="mapa">
      <img src={src('m-silhueta')} alt="" />
      <div className="faixa-topo tres visita">
        <span className="grow">
          <Lock /> Bloco de um vizinho
        </span>
      </div>
      <div className="toque alto">
        <Linha
          i={<Users />}
          t="Você ainda não segue este bloco"
          s="Depois do aceite, ele aparece completo no seu mapa"
        />
        <Button block>Pedir para seguir</Button>
      </div>
    </div>
  ),
  forte: () => (
    <div className="mapa">
      <img src={src('m-forte')} alt="" />
      <div className="faixa-topo tres visita">
        <span className="grow">
          <House /> Sua ilha e os vizinhos
        </span>
      </div>
      <div className="toque alto">
        <Linha
          i={<Check color="var(--ok)" />}
          t="As ilhas aparecem sozinhas"
          s="Ande pelo mapa. As próximas chegam antes de você"
        />
      </div>
    </div>
  ),
  leve: () => (
    <div className="mapa">
      <img src={src('m-leve')} alt="" />
      <div className="faixa-topo tres visita">
        <span className="grow">
          <House /> Mapa leve
        </span>
      </div>
      <div className="toque alto">
        <Linha i={<Download />} t="Ilha de quem você segue" s="Uma por vez, para o celular não travar" />
        <Button block>Mostrar esta ilha</Button>
      </div>
    </div>
  ),
  ajuste: () => (
    <Tela t="Mapa" sub="Configurações">
      <Card title="Como mostrar as ilhas">
        <Linha
          i={<Smartphone />}
          t="Automático"
          s="O jogo mede o seu celular e escolhe"
          d={<Check color="var(--ok)" />}
        />
        <Linha i={<Sparkles />} t="Completo" s="As ilhas aparecem quando você chega perto" />
        <Linha i={<Download />} t="Leve" s="Você toca na ilha que quer ver" />
      </Card>
      <Card title="Neste celular">
        <Linha i={<Check color="var(--ok)" />} t="Mapa completo em uso" s="O movimento está fluido" />
        <Linha i={<House />} t="Ilhas guardadas" s="12 já abrem sem baixar de novo" />
      </Card>
      <p className="obs">Se o mapa começar a travar, o jogo passa para o leve sozinho e avisa.</p>
    </Tela>
  ),
  metas: () => (
    <Tela t="Metas" sub="Festa junina · faltam 18 dias">
      <Card title="Hoje">
        <Linha i={<Check color="var(--ok)" />} t="Coletar 3 vezes" s="Feito" d={<b>+10</b>} />
        <Linha i={<Sparkles />} t="Cuidar do seu bloco" s="2 de 3 tarefas" d={<b>+10</b>} />
        <Linha i={<Users />} t="Ajudar 2 blocos" s="1 de 2" d={<b>+10</b>} />
      </Card>
      <Card title="Nesta semana">
        <Linha
          i={<Building2 />}
          t="Ajudar na obra do centro"
          s="Entregue material ou um dia de trabalho"
          d={<b>+40</b>}
        />
        <Barra n={0} />
      </Card>
      <Card title="Trilha: semana 4 de 6">
        <div className="cinco">
          {(['sanfona', 'zabumba', 'palquinho', 'som', 'quadrilha'] as const).map((e, i) => (
            <span key={e} className={i < 2 ? 'on' : ''}>
              <img src={src(`j-${e}`)} alt="" />
              {i < 2 ? <Check size={14} color="var(--ok)" /> : <Lock size={13} />}
            </span>
          ))}
        </div>
        <Barra n={57} cor="var(--gold)" />
        <small>17 de 30 enfeites. Faltam 20 pontos para o próximo</small>
      </Card>
      <p className="obs">Perder um dia não zera nada. O enfeite que você não pegar volta no ano seguinte.</p>
    </Tela>
  ),
  mudanca: () => (
    <Tela t="Seu bloco está pronto" sub="A cidade nova chegou" pe={<Button block>Ver meu bloco</Button>}>
      <div className="foto" style={{ height: 270 }}>
        <img src={src('m-mudanca')} alt="" />
      </div>
      <Card title="Veio tudo com você">
        <Linha i={<House />} t="Casa média" s="No mesmo nível" d={<Check color="var(--ok)" />} />
        <Linha
          i={<Factory />}
          t="Empresa com duas etapas"
          s="Estoque e produção continuam"
          d={<Check color="var(--ok)" />}
        />
        <Linha i={<Gift />} t="3 enfeites" s="Agora dá para mostrar todos" d={<Check color="var(--ok)" />} />
      </Card>
      <p className="obs">Você já tem duas parcelas abertas. As outras sete, você abre no seu ritmo.</p>
    </Tela>
  ),
};

flushSync(() => createRoot(document.getElementById('root')!).render(telas[q.get('tela')!]!()));
await document.fonts.ready;
await Promise.all([...document.images].map((i) => i.decode()));
document.title = 'pronto';
