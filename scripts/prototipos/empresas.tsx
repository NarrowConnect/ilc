/** @jsxImportSource react */
/// <reference types="vite/client" />
// Protótipos das melhorias das empresas (doc 47), com os componentes do próprio app.
import '@fontsource-variable/archivo/wdth.css';
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  CalendarCheck,
  Check,
  ChevronLeft,
  Clock,
  Coins,
  Cog,
  DoorClosed,
  Factory,
  Hammer,
  Heart,
  Landmark,
  MapPin,
  Package,
  Palette,
  School,
  Share2,
  Shield,
  Sofa,
  Store,
  TreePine,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { WorkerBadge } from '../../apps/web/src/screens/WorkerFace';
import '../../apps/web/src/tokens.css';
import { Button, Card, Pill, ProgressBar } from '../../apps/web/src/ui';
import { Stat } from '../../apps/web/src/ui/Hint';
import { MedalIcon } from '../../apps/web/src/ui/MedalIcon';
import './empresas.css';

const tela = new URLSearchParams(location.search).get('tela') ?? 'encomendas';
const IMG = '/@fs' + new URLSearchParams(location.search).get('imgs');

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
const Conta = ({ l }: { l: [string, string, string?][] }) => (
  <dl className="conta">
    {l.map(([a, b, c]) => (
      <div key={a} className={c}>
        <dt>{a}</dt>
        <dd>{b}</dd>
      </div>
    ))}
  </dl>
);
const PP = 'Padaria Pão da Praça';

const telas: Record<string, () => ReactNode> = {
  encomendas: () => (
    <Tela t="Encomendas" sub={PP} pe={<Button block>Entregar 120 pães agora</Button>}>
      <Card title="Em andamento">
        <Linha
          i={<School />}
          t="Merenda da Escola"
          s="Ministério da Educação"
          d={<Pill tone="ok">Aceita</Pill>}
        />
        <ProgressBar label="180 de 300 pães" right="até domingo" value={180} max={300} />
        <Conta
          l={[
            ['Você recebe', 'Đ370,50', 'ouro'],
            ['No Mercado seriam', 'Đ314,92'],
          ]}
        />
      </Card>
      <h3>Disponíveis</h3>
      <Card>
        <Linha
          i={<Users />}
          t="200 pães para a feira"
          s="Mercado Nacional, 2 dias"
          d={<b className="v">Đ230,94</b>}
        />
        <Linha
          i={<Shield />}
          t="400 pães para o quartel"
          s="Ministério da Defesa, 5 dias"
          d={<b className="v">Đ494,00</b>}
        />
      </Card>
      <p className="obs">
        Passou do prazo? A encomenda expira e o que você já entregou é pago. Não há multa.
      </p>
    </Tela>
  ),
  metas: () => (
    <Tela t="Metas da empresa" sub={PP}>
      <div className="feito">
        <span className="medal">
          <MedalIcon id="fabrica" size={44} />
        </span>
        <h2>Forno sempre aceso</h2>
        <p>100 ciclos de produção concluídos</p>
        <Button>
          <Share2 /> Mostrar no Feed
        </Button>
      </div>
      <h3>As mais próximas</h3>
      <Card>
        {(
          [
            ['equipe', 'Primeiro Mestre', '2 de 3 treinos', 2, 3],
            ['caixa', '10.000 unidades', '8.140 de 10.000', 8140, 10000],
            ['loja', 'Pequena empresa', 'Nível I de II', 1, 2],
            ['trofeu', 'Đ10 mil em vendas', 'Đ6.320 de Đ10.000', 6320, 10000],
          ] as const
        ).map(([i, n, r, v, m]) => (
          <div className="meta" key={n}>
            <span className="ic">
              <MedalIcon id={i} size={24} />
            </span>
            <div className="grow">
              <ProgressBar label={<b>{n}</b>} right={r} value={v} max={m} />
            </div>
          </div>
        ))}
      </Card>
      <p className="obs">As medalhas são só reconhecimento: não pagam Đ nem dão vantagem.</p>
    </Tela>
  ),
  painel: () => {
    const d = [92, 118, 74, 101, 126, 88, 109];
    return (
      <Tela t="Vale a pena?" sub={PP}>
        <Card>
          <p className="rot">Lucro nos últimos 7 dias</p>
          <b className="grande">Đ708</b>
          <div className="barras" role="img" aria-label="Lucro por dia">
            {d.map((v, i) => (
              <span key={i}>
                <small>{v}</small>
                <i style={{ height: v * 0.72 }} />
                <em>{'STQQSSD'[i]}</em>
              </span>
            ))}
          </div>
        </Card>
        <Card title="Cada pão">
          <Conta
            l={[
              ['Entra na venda, já sem imposto', 'Đ1,05'],
              ['Sai em farinha', 'Đ0,78'],
              ['Sobra para a empresa', 'Đ0,27', 'ouro'],
            ]}
          />
        </Card>
        <h3>O que fazer com 300 pães</h3>
        <Card>
          <Linha
            i={<Store />}
            t="Vender agora"
            s="Mercado Nacional, na hora"
            d={<b className="v">Đ314,92</b>}
          />
          <Linha
            i={<Users />}
            t="Anunciar a cidadãos"
            s="Só se alguém comprar"
            d={<b className="v">até Đ370,50</b>}
          />
        </Card>
        <Card title="Subir para o nível II">
          <p className="txt">
            Custa Đ2.500 e dobra a produção. No ritmo desta semana, <b>se paga em cerca de 25 dias</b>.
          </p>
        </Card>
      </Tela>
    );
  },
  evolucao: () => (
    <Tela t="Aparência" sub={PP} pe={<Button block>Salvar aparência</Button>}>
      <img className="cena" src={`${IMG}/3d-3.png`} alt="" />
      <div className="niveis">
        {[1, 3, 5].map((n) => (
          <span key={n} className={n === 3 ? 'on' : ''}>
            <img src={`${IMG}/3d-${n}.png`} alt="" />
            <b>Nível {['I', '', 'III', '', 'V'][n - 1]}</b>
          </span>
        ))}
      </div>
      <h3>
        <Palette size={19} /> Cor da placa
      </h3>
      <div className="cores">
        {['#1f7a6b', '#2f63b5', '#b5403a', '#8a5a2b', '#5a4a8c'].map((c, i) => (
          <i key={c} style={{ background: c }} className={i ? '' : 'on'}>
            {i ? null : <Check />}
          </i>
        ))}
      </div>
      <h3>Enfeites</h3>
      <div className="chips">
        <span className="on">Mesinhas</span>
        <span>Vasos</span>
        <span>Bandeirinhas</span>
        <span className="off">Relógio: nível V</span>
      </div>
    </Tela>
  ),
  contratos: () => (
    <Tela t="Contrato de fornecimento" sub={PP} pe={<Button block>Assinar contrato</Button>}>
      <div className="par">
        <span>
          <Factory />
          <b>Moinho Boa Vista</b>
          <small>entrega</small>
        </span>
        <ArrowRight />
        <span>
          <Store />
          <b>Pão da Praça</b>
          <small>recebe</small>
        </span>
      </div>
      <Card>
        <Conta
          l={[
            ['Farinha por dia', '190 kg'],
            ['Preço combinado', 'Đ1,70 o kg'],
            ['Duração', '7 dias'],
            ['Pagamento por dia', 'Đ323,00'],
          ]}
        />
      </Card>
      <div className="ganho">
        <Coins />
        <span>
          <b>Você economiza Đ48,45 por dia</b>
          <small>No Mercado Nacional, o quilo sai a cerca de Đ1,96</small>
        </span>
      </div>
      <h3>Entregas</h3>
      <div className="dias">
        {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((x, i) => (
          <span key={i}>
            <i>
              <Truck />
            </i>
            {x}
          </span>
        ))}
      </div>
      <p className="obs">
        A entrega sai sozinha uma vez por dia. Faltou farinha ou dinheiro? Aquele dia é pulado. Com 3 faltas,
        o contrato termina, sem multa.
      </p>
    </Tela>
  ),
  ordens: () => (
    <Tela t="Anunciar pão" sub={PP} pe={<Button block>Anunciar 300 por Đ1,30</Button>}>
      <Card>
        <p className="rot">Preço entre cidadãos, últimos 14 dias</p>
        <div className="row2">
          <b className="grande">Đ1,30</b>
          <Pill tone="ok">Dentro da faixa</Pill>
        </div>
        <svg viewBox="0 0 310 110" className="graf" role="img" aria-label="Preço de 14 dias">
          <path d="M0 20H310M0 60H310M0 100H310" stroke="var(--line)" />
          <path
            d="M4 74 28 70 51 78 75 66 98 62 122 68 145 54 169 58 192 46 216 50 239 38 263 44 286 34 304 36"
            fill="none"
            stroke="var(--info)"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <circle cx="304" cy="36" r="5" fill="var(--info)" />
          <text x="0" y="15">
            Đ1,35
          </text>
          <text x="0" y="95">
            Đ1,15
          </text>
        </svg>
      </Card>
      <h3>
        <Clock size={19} /> Válida por
      </h3>
      <div className="chips">
        <span>1 dia</span>
        <span className="on">3 dias</span>
        <span>7 dias</span>
        <span>Até vender</span>
      </div>
      <h3>Últimos negócios</h3>
      <Card>
        <Linha t="120 pães a Đ1,30" s="hoje, 14:20" d={<b className="v">Đ156,00</b>} />
        <Linha t="80 pães a Đ1,28" s="ontem, 19:05" d={<b className="v">Đ102,40</b>} />
      </Card>
    </Tela>
  ),
  vitrine: () => (
    <Tela
      t={PP}
      sub="CNE-000012"
      pe={
        <div className="dois">
          <Button block>
            <Heart /> Curtir
          </Button>
          <Button block variant="secondary">
            <MapPin /> Ver no mapa
          </Button>
        </div>
      }
    >
      <img className="cena" src={`${IMG}/3d-3.png`} alt="" />
      <div className="stats">
        <Stat icon={<TrendingUp />} label="Nível" value="Média empresa" />
        <Stat icon={<Heart />} label="Curtidas" value="48" />
        <Stat icon={<CalendarCheck />} label="Aberta há" value="62 dias" />
      </div>
      <h3>Equipe</h3>
      <div className="equipe">
        {(
          [
            ['a1', 3, 'Mestre'],
            ['c7', 2, 'Especialista'],
            ['b3', 2, 'Especialista'],
            ['f9', 1, 'Oficial'],
          ] as const
        ).map(([id, l, n]) => (
          <span key={id}>
            <WorkerBadge id={id} level={l} progress={1} />
            <small>{n}</small>
          </span>
        ))}
      </div>
      <h3>Medalhas</h3>
      <div className="equipe">
        {['fabrica', 'equipe', 'caixa'].map((m) => (
          <span key={m} className="mini">
            <MedalIcon id={m} size={28} />
          </span>
        ))}
      </div>
      <p className="obs">Só aparece se o dono publicar. O caixa e o lucro nunca aparecem.</p>
    </Tela>
  ),
  cadeia: () => (
    <Tela t="Novas empresas" sub="Terceiro passo das cadeias">
      {(
        [
          [
            [TreePine, 'Madeira'],
            [Hammer, 'Tábua'],
            [Sofa, 'Móvel'],
            'Marcenaria',
            'A população compra. Cidadãos também usam para mobiliar e enfeitar o terreno.',
          ],
          [
            [Package, 'Minério'],
            [Factory, 'Aço'],
            [Cog, 'Máquina'],
            'Fábrica de máquinas',
            'Outras empresas compram. Uma máquina deixa os ciclos mais curtos por 30 dias.',
          ],
        ] as const
      ).map(([a, b, c, n, t]) => (
        <Card key={n}>
          <div className="cad">
            {[a, b, c].map(([I, x], i) => (
              <span key={x} className={i === 2 ? 'novo' : ''}>
                <i>
                  <I />
                </i>
                {x}
              </span>
            ))}
          </div>
          <div className="row2">
            <h2>{n}</h2>
            <Pill>Nova</Pill>
          </div>
          <p className="txt">{t}</p>
        </Card>
      ))}
      <p className="obs">Preços e quantidades saem do simulador antes de irem para o jogo.</p>
    </Tela>
  ),
  emprego: () => (
    <Tela t="Central de Empregos" sub="Trabalhe na empresa de outro cidadão">
      <Card title="Seu emprego">
        <Linha i={<Store />} t="Operador de padaria" s={PP} d={<Pill tone="ok">Contratado</Pill>} />
        <Conta
          l={[
            ['Pagamento por turno', 'Đ30,00'],
            ['Turno de hoje', '1 mini jogo, cerca de 1 min'],
          ]}
        />
        <Button block>
          <Briefcase /> Fazer o turno de hoje
        </Button>
      </Card>
      <h3>Vagas abertas</h3>
      <Card>
        <Linha
          i={<Factory />}
          t="Moinho Boa Vista"
          s="Nível II, 1 vaga"
          d={<b className="v">Đ25 por turno</b>}
        />
        <Linha
          i={<Hammer />}
          t="Serraria do Vale"
          s="Nível III, 2 vagas"
          d={<b className="v">Đ35 por turno</b>}
        />
      </Card>
      <div className="ganho">
        <BadgeCheck />
        <span>
          <b>Só recebe quem trabalha</b>
          <small>Um emprego por cidadão. Contas novas esperam 7 dias.</small>
        </span>
      </div>
    </Tela>
  ),
  encerrar: () => (
    <Tela
      t="Encerrar empresa"
      sub={PP}
      pe={
        <Button block variant="danger">
          Encerrar de vez
        </Button>
      }
    >
      <div className="porta">
        <DoorClosed />
        <h2>Você recebe Đ812,14</h2>
        <p>O valor vai para a sua carteira</p>
      </div>
      <Card>
        <Conta
          l={[
            ['Dinheiro no caixa', 'Đ640,00'],
            ['Estoque: 200 pães, com 30% de desconto', 'Đ182,00'],
            ['Metade do preço do lote', 'Đ50,00'],
            ['Imposto e salários de hoje', '−Đ59,86'],
          ]}
        />
      </Card>
      <Card title="O que você perde">
        <Linha i={<TrendingUp />} t="O nível da empresa" s="Uma nova começa no nível I" />
        <Linha i={<Users />} t="A equipe e os treinos" s="Os 2 funcionários são dispensados" />
        <Linha i={<Landmark />} t="O lote" s="Volta ao Estado e fica livre no mapa" />
      </Card>
      <p className="obs">
        As medalhas que você já ganhou continuam suas. Você pode abrir outra empresa depois de 7 dias.
      </p>
    </Tela>
  ),
};

const tres = /^3d-(\d)$/.exec(tela);
if (tres) {
  const { cena } = await import('./empresas-3d');
  await document.fonts.load("700 40px 'Archivo Variable'");
  cena(Number(tres[1]));
} else {
  flushSync(() => createRoot(document.getElementById('root')!).render(telas[tela]!()));
  await document.fonts.ready;
  await Promise.all([...document.images].map((i) => i.decode()));
}
document.title = 'pronto';
