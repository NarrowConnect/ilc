/** @jsxImportSource react */
/// <reference types="vite/client" />
// Telas do bairro que evolui (doc 52), com os componentes do próprio app. Valores de exemplo.
import '@fontsource-variable/archivo/wdth.css';
import {
  Anchor,
  ChevronLeft,
  Clock,
  Droplets,
  Bell,
  Building2,
  Flame,
  GraduationCap,
  FlaskConical,
  Hammer,
  HeartPulse,
  Lock,
  MapPin,
  Plane,
  ShieldCheck,
  Ship,
  Smile,
  Sprout,
  Store,
  TrainFront,
  Trees,
  Users,
  Vote,
  Wheat,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import '../../apps/web/src/tokens.css';
import { Button, Card, Pill, ProgressBar } from '../../apps/web/src/ui';
import './empresas.css';
import './evolucao.css';

const q = new URLSearchParams(location.search);
const tela = q.get('tela') ?? 'bairro';
const IMG = '/@fs' + q.get('imgs');
const src = (n: string) => `${IMG}/${n}.jpg`;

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
    {i}
    <span className="grow">
      <b>{t}</b>
      {s ? <small>{s}</small> : null}
    </span>
    {d}
  </div>
);
const Ic = ({ children }: { children: ReactNode }) => <span className="ic">{children}</span>;
const Mini = ({ n }: { n: string }) => <img className="mini" src={src(`p-${n}`)} alt="" />;
const Foto = ({ n, h, selo }: { n: string; h: number; selo?: ReactNode }) => (
  <div className="foto" style={{ height: h }}>
    <img src={src(n)} alt="" />
    {selo ? <span className="selo">{selo}</span> : null}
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
const Hora = ({ children }: { children: ReactNode }) => (
  <span className="relogio">
    <Clock /> {children}
  </span>
);
const cor = (v: number) => (v >= 70 ? 'var(--ok)' : v < 40 ? 'var(--danger)' : 'var(--info)');
const Attr = ({ i, n, v, s }: { i: ReactNode; n: string; v: number; s: string }) => (
  <div className="attr">
    <Ic>{i}</Ic>
    <span>
      <b>{n}</b>
      <small>{s}</small>
    </span>
    <span className="n" style={{ color: cor(v) }}>
      {v}
    </span>
    <span className="trilha">
      <i style={{ width: `${v}%`, background: cor(v) }} />
      <em style={{ left: '40%' }} />
      <em style={{ left: '70%' }} />
    </span>
  </div>
);

const telas: Record<string, () => ReactNode> = {
  bairro: () => (
    <Tela t="Nosso bairro" sub="106.121 habitantes" pe={<Button block>Ajudar na obra</Button>}>
      <Foto n="vila" h={128} selo="Nível I · Vila" />
      <Card>
        <Attr i={<Droplets />} n="Água e esgoto" v={75} s="Alta: +2% de produção" />
        <Attr i={<HeartPulse />} n="Saúde" v={53} s="Normal" />
        <Attr i={<Wheat />} n="Comida" v={47} s="Normal" />
        <Attr i={<GraduationCap />} n="Educação" v={47} s="Normal" />
        <Attr i={<ShieldCheck />} n="Segurança" v={47} s="Normal" />
        <Attr i={<Smile />} n="Felicidade" v={50} s="Normal" />
      </Card>
      <Card>
        <ProgressBar label="Obras para virar Bairro" right="2 de 7" value={2} max={7} />
      </Card>
    </Tela>
  ),
  trocar: () => (
    <Tela t="Carregar bairro novo" sub="Administração" pe={<Button block>Trocar o bairro</Button>}>
      <Foto n="troca-2" h={178} selo="50 × 50 lotes" />
      <Card title="O que continua igual">
        <Conta
          l={[
            ['Terrenos de jogadores', '12 de 12', 'ouro'],
            ['Empresas', '4 de 4', 'ouro'],
            ['Produções em andamento', '3 de 3', 'ouro'],
            ['Obras de casas', '2 de 2', 'ouro'],
          ]}
        />
      </Card>
      <Card title="Onde ficam">
        <Linha i={<MapPin color="var(--gold)" />} t="9 no mesmo lugar" />
        <Linha
          i={<MapPin color="var(--danger)" />}
          t="3 na Recepção"
          s="Os donos recebem aviso e mudança grátis"
        />
      </Card>
      <p className="obs">
        Uma cópia do mapa de hoje fica guardada. Se algum número não fechar, a troca não acontece.
      </p>
    </Tela>
  ),
  mudar: () => (
    <Tela t="Escolher novo lugar" sub="Sua serraria" pe={<Button block>Mudar para cá · grátis</Button>}>
      <div className="lugar">
        <img src={src('planta')} alt="" />
        <i style={{ left: '30.4%', top: '65.4%' }} className="de" />
        <i style={{ left: '69.6%', top: '49.2%' }} className="para" />
      </div>
      <Card>
        <Linha i={<MapPin color="var(--danger)" />} t="Agora: Recepção" s="Quadra 17" />
        <Linha
          i={<MapPin color="var(--gold)" />}
          t="Novo: Empresas"
          s="Quadra 14, perto do trem e do porto"
        />
      </Card>
      <Card title="Vai junto, sem parar">
        <Linha
          i={<Mini n="serraria" />}
          t="120 tábuas em produção"
          s="Continua contando"
          d={<Hora>2 h 10</Hora>}
        />
      </Card>
    </Tela>
  ),
  policia: () => (
    <Tela t="Polícia" sub="Sua carreira" pe={<Button block>Fazer a ronda de hoje</Button>}>
      <Foto
        n="p-xerife"
        h={150}
        selo={
          <>
            <ShieldCheck size={16} /> Xerife
          </>
        }
      />
      <Card title="Para virar Policial">
        <ProgressBar label="XP" right="110 de 150" value={110} max={150} />
        <ProgressBar label="Missões" right="1 de 2" value={1} max={2} />
        <ProgressBar label="Dias na patente" right="2 de 3" value={2} max={3} />
      </Card>
      <ol className="patentes">
        {['Xerife', 'Policial', 'Investigador', 'Inspetor', 'Delegado'].map((p, i) => (
          <li key={p} className={i ? '' : 'on'}>
            <b>{i + 1}</b>
            <span>{p}</span>
            <small>
              {
                [
                  'Você está aqui',
                  'Atende ocorrências',
                  'Resolve casos',
                  'Organiza as rondas',
                  'Comanda a Delegacia',
                ][i]
              }
            </small>
          </li>
        ))}
      </ol>
    </Tela>
  ),
  ocorrencia: () => (
    <Tela t="Ocorrências" sub="Segurança do bairro" pe={<Button block>Atender agora</Button>}>
      <Foto
        n="ocorrencia"
        h={210}
        selo={
          <>
            <Flame size={16} /> Fumaça na Rua 3
          </>
        }
      />
      <Card>
        <Linha
          i={
            <Ic>
              <Flame />
            </Ic>
          }
          t="Bombeiros a caminho"
          s="Mire a água e apague em 40 segundos"
          d={<Hora>1 h 20</Hora>}
        />
      </Card>
      <Card>
        <Linha
          i={
            <Ic>
              <ShieldCheck />
            </Ic>
          }
          t="Bicicleta perdida"
          s="Polícia: siga três pistas"
          d={<Hora>3 h</Hora>}
        />
        <Linha
          i={
            <Ic>
              <Building2 />
            </Ic>
          }
          t="Vistoria no mercado"
          s="Bombeiros: ache quatro riscos"
          d={<Hora>5 h</Hora>}
        />
      </Card>
      <Card>
        <ProgressBar label="Resolvidas hoje" right="6 de 10" value={6} max={10} />
        <Linha t="Segurança: +6 pontos hoje" s="Cada uma vale 1 ponto até o fim do dia" />
      </Card>
    </Tela>
  ),
  escola: () => (
    <Tela t="Educação do bairro" sub="Turma do dia" pe={<Button block>Fazer um quiz</Button>}>
      <Foto
        n="educacao"
        h={186}
        selo={
          <>
            <GraduationCap size={16} /> Educação: 53
          </>
        }
      />
      <Card>
        <ProgressBar label="Quizzes do bairro hoje" right="64 de 100" value={64} max={100} />
        <Linha t="+6 pontos de Educação hoje" s="Cada 10 quizzes terminados valem 1 ponto" />
      </Card>
      <Card title="Escolas">
        <Linha i={<Mini n="creche" />} t="Creche" s="Educação para mais 30 mil" d={<Pill>Em votação</Pill>} />
        <Linha
          i={<Mini n="tecnica" />}
          t="Escola técnica"
          s="Educação para mais 50 mil"
          d={<Pill>Fase Cidade</Pill>}
        />
      </Card>
    </Tela>
  ),
  votacao: () => (
    <Tela t="Próxima obra" sub="Votação do bairro" pe={<Button block>Confirmar meu voto</Button>}>
      <Card>
        <Linha
          i={
            <Ic>
              <Vote />
            </Ic>
          }
          t="Escolha uma obra"
          s="Seu voto é secreto"
          d={<Hora>1 d 6 h</Hora>}
        />
      </Card>
      {(
        [
          ['posto', 'Posto de saúde', 'Saúde: +28 pontos', '3 dias ou mais', true],
          ['creche', 'Creche', 'Educação: +28 pontos', '3 dias ou mais', false],
          ['xerife', 'Posto do xerife', 'Segurança: +28 pontos', '2 dias ou mais', false],
        ] as const
      ).map(([i, n, a, d, on]) => (
        <div className={`voto ${on ? 'on' : ''}`} key={n}>
          <Mini n={i} />
          <span className="grow">
            <b>{n}</b>
            <small>{a}</small>
            <small>{d}</small>
          </span>
        </div>
      ))}
      <p className="obs">
        O resultado aparece quando a votação fechar. A mais votada começa na hora, e as outras voltam na
        próxima votação.
      </p>
    </Tela>
  ),
  obra: () => (
    <Tela
      t="Caixa d’água"
      sub="Obra do bairro"
      pe={<Button block>Entregar 80 tábuas · recebe Đ109,82</Button>}
    >
      <Foto
        n="obra-2"
        h={190}
        selo={
          <>
            <Hammer size={16} /> Fase 2 de 3: estrutura
          </>
        }
      />
      <Card>
        <ProgressBar label="Tábua" right="420 de 600" value={420} max={600} />
        <ProgressBar label="Aço" right="180 de 300 kg" value={180} max={300} />
        <ProgressBar label="Dias de trabalho" right="19 de 30" value={19} max={30} />
        <Linha t="Tempo mínimo" d={<Hora>1 d 4 h</Hora>} />
      </Card>
      <Card>
        <Linha
          i={
            <Ic>
              <Users />
            </Ic>
          }
          t="Seu trabalho conta"
          s="Missão da carreira cumprida"
          d={<Pill tone="ok">+1 dia</Pill>}
        />
      </Card>
      <Card title="Quem mais ajudou">
        <Linha t="Marina, engenheira" s="3 dias e 140 tábuas" />
      </Card>
    </Tela>
  ),
  ampliar: () => (
    <Tela
      t="Ampliar a empresa"
      sub="Sítio Boa Colheita"
      pe={<Button block>Construir o moinho por Đ2.500</Button>}
    >
      <Foto n="empresa-2" h={150} selo="Como vai ficar" />
      <div className="etapa">
        <Mini n="fazenda" />
        <Linha t="Fazenda" s="100 kg de trigo a cada 8 h" d={<Pill tone="ok">Pronta</Pill>} />
      </div>
      <i className="seta" />
      <div className="etapa">
        <Mini n="moinho" />
        <Linha t="Moinho" s="Trigo vira farinha · obra de 24 h" d={<b className="v">Đ2.500</b>} />
      </div>
      <i className="seta" />
      <div className="etapa off">
        <Mini n="padaria" />
        <Linha t="Padaria" s="Farinha vira pão · obra de 48 h" d={<Lock size={20} />} />
      </div>
      <Card title="O que muda para você">
        <Conta
          l={[
            ['100 kg vendidos como trigo', 'Đ45,60'],
            ['Os mesmos 100 kg em farinha', 'Đ109,82', 'ouro'],
          ]}
        />
      </Card>
    </Tela>
  ),
  configurar: () => (
    <Tela t="Como produzir" sub="Sítio Boa Colheita" pe={<Button block>Salvar</Button>}>
      <h3>Para onde vai o trigo</h3>
      <div className="chips">
        <span className="on">Tudo ao moinho</span>
        <span>Metade</span>
        <span>Vender tudo</span>
      </div>
      <h3>Para onde vai a farinha</h3>
      <div className="chips">
        <span className="on">Tudo à padaria</span>
        <span>Metade</span>
        <span>Vender tudo</span>
      </div>
      <h3>O que a padaria faz</h3>
      <div className="etapa" style={{ outline: '2px solid var(--text)' }}>
        <Mini n="padaria" />
        <Linha t="Pão comum" s="100 pães em 4 h · vende no país" />
      </div>
      <div className="etapa">
        <Mini n="porto" />
        <Linha t="Pão especial" s="100 pães em 6 h · vale mais no porto" />
      </div>
      <Card title="Por dia, sem parar">
        <Conta
          l={[
            ['Trigo', '300 kg'],
            ['Farinha', '240 kg'],
            ['Pão', '600 pães', 'ouro'],
          ]}
        />
      </Card>
    </Tela>
  ),
  porto: () => (
    <Tela t="Porto" sub="Vendas para outros países">
      <Foto
        n="porto"
        h={178}
        selo={
          <>
            <Ship size={16} /> Navio de Valdória no cais
          </>
        }
      />
      <Card>
        <Linha
          i={<Mini n="padaria" />}
          t="1.200 pães"
          s="Valdória paga Đ1,38 cada"
          d={<Hora>1 d 2 h</Hora>}
        />
        <ProgressBar label="Carga do navio" right="860 de 1.200" value={860} max={1200} />
        <Button block>Carregar o navio</Button>
      </Card>
      <h3>Próximos navios</h3>
      <Card>
        <Linha
          i={<Mini n="siderurgica" />}
          t="600 kg de aço"
          s="Nordália · Đ2,48 o quilo"
          d={<Hora>amanhã</Hora>}
        />
        <Linha
          i={<Mini n="serraria" />}
          t="900 tábuas"
          s="Ilhas Merídia · Đ1,81 cada"
          d={<Hora>terça</Hora>}
        />
      </Card>
      <Card>
        <Linha
          i={
            <Ic>
              <Anchor />
            </Ic>
          }
          t="Hoje o porto ainda compra Đ344"
          s="Limite do dia: Đ2.000"
        />
      </Card>
    </Tela>
  ),
  navio: () => (
    <Tela t="Carregar o navio" sub="Valdória · 1.200 pães" pe={<Button block>Embarcar 300 pães</Button>}>
      <Foto n="navio" h={190} selo={<Hora>Sai em 1 d 2 h</Hora>} />
      <Card>
        <p className="rot">Sua parte</p>
        <b className="grande">300 pães</b>
        <p className="obs">É o máximo por empresa: um quarto do navio. Assim cabe todo mundo.</p>
      </Card>
      <Card title="Quanto você recebe">
        <Conta
          l={[
            ['No porto', 'Đ393,30', 'ouro'],
            ['No Mercado Nacional seriam', 'Đ314,92'],
            ['A mais', 'Đ78,38'],
          ]}
        />
      </Card>
      <p className="obs">
        Valores já sem o imposto da venda. O pagamento sai na hora em que você embarca. Se o navio partir com
        espaço sobrando, ninguém perde nada.
      </p>
    </Tela>
  ),
  trem: () => (
    <Tela t="Trem de carga" sub="Estação Central" pe={<Button block>Salvar viagens</Button>}>
      <Foto
        n="trem"
        h={190}
        selo={
          <>
            <TrainFront size={16} /> Próximo trem às 14h
          </>
        }
      />
      <Card title="Viagens do dia">
        <Linha
          i={
            <Ic>
              <TrainFront />
            </Ic>
          }
          t="8h"
          s="200 pães para o porto"
          d={<Pill tone="ok">Entregue</Pill>}
        />
        <Linha
          i={
            <Ic>
              <TrainFront />
            </Ic>
          }
          t="14h"
          s="200 pães para o porto"
          d={<Pill>Marcada</Pill>}
        />
        <Linha
          i={
            <Ic>
              <TrainFront />
            </Ic>
          }
          t="20h"
          s="Vazia"
          d={<Pill>Marcar</Pill>}
        />
      </Card>
      <h3>Guardar sempre no estoque</h3>
      <div className="chips">
        <span>Nada</span>
        <span className="on">100 pães</span>
        <span>300 pães</span>
      </div>
      <p className="obs">
        O trem leva sozinho o que você marcou, mesmo com o jogo fechado. Se não houver navio esperando aquele
        produto, a carga fica no seu estoque.
      </p>
    </Tela>
  ),
  aeroporto: () => (
    <Tela t="Aeroporto" sub="Pedidos com pressa" pe={<Button block>Enviar 60 kg de aço</Button>}>
      <Foto
        n="aeroporto"
        h={178}
        selo={
          <>
            <Plane size={16} /> Voo para Campo Real
          </>
        }
      />
      <Card>
        <Linha i={<Mini n="siderurgica" />} t="60 kg de aço" s="Đ2,77 o quilo" d={<Hora>5 h 12 min</Hora>} />
        <Conta
          l={[
            ['Pelo avião', 'Đ157,89', 'ouro'],
            ['No Mercado Nacional seriam', 'Đ112,86'],
          ]}
        />
      </Card>
      <h3>Outros voos</h3>
      <Card>
        <Linha
          i={<Mini n="padaria" />}
          t="80 pães"
          s="Ilhas Merídia · Đ1,55 cada"
          d={<Hora>3 h 40 min</Hora>}
        />
        <Linha i={<Mini n="serraria" />} t="20 tábuas" s="Valdória · Đ2,02 cada" d={<Hora>às 18h</Hora>} />
      </Card>
      <p className="obs">
        O avião leva pouco, sai logo e paga mais. O dinheiro é do mesmo limite do dia do porto.
      </p>
    </Tela>
  ),
  mundo: () => (
    <div className="mapa">
      <img src={src('mundo')} alt="" />
      <div className="faixa-topo">
        <span style={{ color: '#6fd08c' }}>
          <Droplets /> 78
        </span>
        <span style={{ color: '#6fd08c' }}>
          <HeartPulse /> 74
        </span>
        <span>
          <Wheat /> 66
        </span>
        <span>
          <GraduationCap /> 68
        </span>
        <span style={{ color: '#6fd08c' }}>
          <ShieldCheck /> 73
        </span>
        <span style={{ color: '#6fd08c' }}>
          <Smile /> 71
        </span>
      </div>
      <div className="toque">
        <Ic>
          <Vote />
        </Ic>
        <span className="grow">
          <b>Vote na próxima obra</b>
          <small>Fecha em 1 d 6 h</small>
        </span>
        <Button>Votar</Button>
      </div>
    </div>
  ),
  peca: () => (
    <div className="mapa">
      <img src={src('pesquisa-depois')} alt="" style={{ objectPosition: '30% 50%' }} />
      <div className="balao">
        <Linha
          i={
            <Ic>
              <FlaskConical />
            </Ic>
          }
          t="Energia renovável"
          s="Pesquisa terminada em 20/12"
          d={<Pill tone="ok">Pronta</Pill>}
        />
        <p>Trouxe os painéis solares e as turbinas para o bairro.</p>
        <Button block>Ver a pesquisa</Button>
      </div>
    </div>
  ),
  bloqueio: () => (
    <div className="mapa bloqueio">
      <img src={src('mundo')} alt="" />
      <div className="relogio-grande">
        <b>13:20</b>
        <span>domingo, 27 de dezembro</span>
      </div>
      <div className="avisos">
        {(
          [
            ['Fumaça na Rua 3', 'Bombeiros: a ocorrência fica aberta até as 14h40.', 'agora'],
            ['Navio de Valdória', 'Sai em 2 horas e compra um produto que você tem.', '12 min'],
            ['Posto de saúde pronto', 'Seu nome está na placa. Veja no mapa.', '1 h'],
            ['Irrigação terminou', 'As fazendas do bairro mudaram.', '3 h'],
          ] as const
        ).map(([t, x, h]) => (
          <div key={t}>
            <small>
              <Bell size={13} /> Nação Digital <i>{h}</i>
            </small>
            <b>{t}</b>
            <span>{x}</span>
          </div>
        ))}
      </div>
    </div>
  ),
  avisos: () => (
    <Tela t="Avisos no celular" sub="Escolha os assuntos">
      <h3>Novos com o bairro</h3>
      <Card>
        {(
          [
            ['Obras do bairro', 'Obra pronta, fase nova e material que falta', true],
            ['Ocorrências', 'Só para polícia e bombeiros', true],
            ['Porto, trem e aeroporto', 'Quando compram o que você tem', true],
            ['Seu terreno', 'Mudança de lugar e bairro novo', true],
            ['Pesquisas no bairro', 'O que terminou e mudou o mapa', false],
          ] as const
        ).map(([t, x, on]) => (
          <Linha key={t} t={t} s={x} d={<span className={`chave ${on ? 'on' : ''}`} />} />
        ))}
      </Card>
      <h3>Continuam como hoje</h3>
      <Card>
        {['Obras e produção', 'Promoção na carreira', 'Votação aberta'].map((t) => (
          <Linha key={t} t={t} d={<span className="chave on" />} />
        ))}
      </Card>
      <p className="obs">Silêncio das 22h às 8h e no máximo 8 avisos por dia, somando todos.</p>
    </Tela>
  ),
  pesquisa: () => (
    <Tela t="Irrigação" sub="Pesquisa · Agricultura" pe={<Button block>Ajudar nesta pesquisa</Button>}>
      <Foto
        n="p-agricultura"
        h={200}
        selo={
          <>
            <Trees size={16} /> Como o bairro vai ficar
          </>
        }
      />
      <Card>
        <ProgressBar label="Pesquisa" right="212 de 300 PP" value={212} max={300} />
      </Card>
      <Card title="Quando terminar">
        <Linha
          i={
            <Ic>
              <Sprout />
            </Ic>
          }
          t="No mapa"
          s="Braços de irrigação nos campos de trigo"
        />
        <Linha
          i={
            <Ic>
              <Store />
            </Ic>
          }
          t="Nas fazendas"
          s="+6% de produção, como já é hoje"
        />
      </Card>
      <Card>
        <Linha
          i={
            <Ic>
              <FlaskConical />
            </Ic>
          }
          t="Terminou? O bairro muda na hora"
          s="Um avião passa com a novidade"
        />
      </Card>
    </Tela>
  ),
};

flushSync(() => createRoot(document.getElementById('root')!).render(telas[tela]!()));
await document.fonts.ready;
await Promise.all([...document.images].map((i) => i.decode()));
document.title = 'pronto';
