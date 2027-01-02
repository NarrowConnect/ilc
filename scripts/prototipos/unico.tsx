/** @jsxImportSource react */
/// <reference types="vite/client" />
// Telas novas do plano único (doc 67), com os componentes do próprio app. Nomes e valores de exemplo.
import '@fontsource-variable/archivo/wdth.css';
import * as I from 'lucide-react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import '../../apps/web/src/tokens.css';
import { Button, Pill } from '../../apps/web/src/ui';
import './empresas.css';
import './governo.css';
import './unico.css';
import { tempo, TROPAS } from './textos-conflito.mjs';
import { LIMITES, PRECO } from './textos-unico.mjs';

const q = new URLSearchParams(location.search);
const cena = (id: string) => `/@fs${q.get('imgs')}/${id}.jpg`;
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
const Linha = ({ i, t, s, d, v }: { i: ReactNode; t: string; s: string; d?: ReactNode; v?: number }) => (
  <div className="g-ln">
    {typeof i === 'string' ? <img src={cena(i)} alt="" /> : <span className="ic">{i}</span>}
    <span className="grow">
      <b>{t}</b>
      <small>{s}</small>
      {v === undefined ? null : (
        <span className={`g-bar ${v >= 60 ? 'ok' : ''}`}>
          <i style={{ width: `${v}%` }} />
        </span>
      )}
    </span>
    {d}
  </div>
);
const Faixa = ({ cor, s = 52 }: { cor: string; s?: number }) => (
  <span className="u-band" style={{ background: cor, width: s, height: s }}>
    <I.Flag size={s / 2} />
  </span>
);
const Aba = ({ on }: { on: number }) => (
  <div className="u-abas">
    {['Amigos', 'Esquadrão', 'Governo'].map((t, i) => (
      <span key={t} className={i === on ? 'on' : ''}>
        {t}
      </span>
    ))}
  </div>
);
const Pessoa = ({ r, n, s, d }: { r: string; n: string; s: string; d?: ReactNode }) => (
  <div className="g-ln">
    <span className="g-rosto">{r}</span>
    <span className="grow">
      <b>{n}</b>
      <small>{s}</small>
    </span>
    {d}
  </div>
);
const Escreve = () => (
  <div className="cta u-escreve">
    <span>Mensagem</span>
    <I.CirclePlus size={24} />
    <I.Send size={24} />
  </div>
);
const Vagas = ({ usa, de, quem }: { usa: number; de: number; quem: string }) => (
  <div className="u-vagas">
    <span>
      <b>
        {usa} de {de} vagas
      </b>
      <small>{quem}</small>
    </span>
    <div>
      {Array.from({ length: de }, (_, i) => (
        <i key={i} className={i < usa ? 'on' : ''} />
      ))}
    </div>
  </div>
);
const Treino = ({ cheio }: { cheio?: boolean }) =>
  TROPAS.slice(0, cheio ? 3 : 6).map((t) => {
    const fecha = t.patente > 2;
    return (
      <div className={`g-ln u-tr ${fecha || cheio ? 'off' : ''}`} key={t.id}>
        <img src={cena(`u-${t.id}`)} alt="" />
        <span className="grow">
          <b>{t.nome}</b>
          <small>{fecha ? 'Abre como Capitão' : `${t.gente} pessoas, ${tempo(t.min)}`}</small>
        </span>
        {fecha ? (
          <I.Lock size={20} />
        ) : (
          <span className="u-preco">Đ {PRECO[t.id as keyof typeof PRECO]}</span>
        )}
      </div>
    );
  });

const telas: Record<string, () => ReactNode> = {
  treino: () => (
    <Janela t="Treinar pelotão" sub="Você tem Đ 480">
      <Vagas usa={6} de={LIMITES[2]!.vagas} quem="Sargento" />
      <Treino />
      <p className="g-nota">Só Democratas. Não precisa de pão, tábua, aço nem empresa.</p>
      <div className="cta">
        <Button block>Treinar engenheiros por Đ {PRECO.engenheiros}</Button>
      </div>
    </Janela>
  ),
  cheio: () => (
    <Janela t="Treinar pelotão" sub="Você tem Đ 480">
      <Vagas usa={8} de={LIMITES[2]!.vagas} quem="Sargento" />
      <div className="u-aviso">
        <I.Tent size={26} />
        <span>
          <b>O quartel está cheio</b>
          <small>Para treinar outro, libere uma vaga ou suba de patente.</small>
        </span>
      </div>
      <h3>O que dá para fazer</h3>
      <Linha
        i={<I.ChevronsUp />}
        t="Subir para Capitão"
        s={`Abre ${LIMITES[3]!.vagas} vagas, ${LIMITES[3]!.pesados} delas para pesados`}
        d={<I.ChevronRight size={20} />}
      />
      <Linha
        i={<I.Repeat />}
        t="Trocar um pelotão"
        s="Ele dá baixa e devolve metade do preço"
        d={<I.ChevronRight size={20} />}
      />
      <Linha
        i={<I.Swords />}
        t="Ir para a batalha"
        s={`Sargento leva ${LIMITES[2]!.batalha} por vez`}
        d={<I.ChevronRight size={20} />}
      />
      <h3>Pelotões</h3>
      <Treino cheio />
    </Janela>
  ),
  painel: () => (
    <Janela t="Alto Comando" sub="Central de administração nacional">
      <div className="g-ad">
        {(
          [
            ['Economia', 'Estável'],
            ['Tesouro Nacional', 'Đ 350.000'],
            ['População', '100.000'],
            ['Pesquisas ativas', '3'],
            ['Segurança nacional', 'Normal'],
            ['Solicitações', '5'],
          ] as const
        ).map(([a, b]) => (
          <div key={a}>
            <small>{a}</small>
            <b>{b}</b>
          </div>
        ))}
      </div>
      <h3>Esperam a sua decisão</h3>
      <Linha
        i="h-5"
        t="Hospital em Campos do Leste"
        s="Falta Đ 4.000. Saúde é a favor"
        d={<Pill tone="muted">2 dias</Pill>}
      />
      <Linha
        i="min-infra"
        t="Estrada da Serra"
        s="Falta Đ 2.500. Em análise"
        d={<Pill tone="muted">3 dias</Pill>}
      />
      <h3>Comandar</h3>
      <div className="g-at">
        {(
          [
            [I.Flag, 'Prioridade'],
            [I.Landmark, 'Ministérios'],
            [I.PieChart, 'Orçamento'],
            [I.Map, 'Estados'],
            [I.Siren, 'Crise'],
            [I.Swords, 'Guerra'],
            [I.Mail, 'Ofícios'],
            [I.ScrollText, 'Registro'],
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
    </Janela>
  ),
  pedido: () => (
    <Janela t="Pedido de investimento" sub="Campos do Leste">
      <img className="g-foto" src={cena('h-1')} alt="" style={{ height: 168 }} />
      <div>
        <b style={{ fontSize: 21 }}>Construir um hospital</b>
        <small>A Saúde da cidade está em 41 e segura o crescimento.</small>
      </div>
      <div className="u-conta">
        {(
          [
            ['Custo da obra', 'Đ 12.000'],
            ['Prefeitura', 'Đ 5.000'],
            ['Governo do estado', 'Đ 3.000'],
            ['Falta', 'Đ 4.000'],
          ] as const
        ).map(([a, b]) => (
          <div key={a}>
            {a} <b>{b}</b>
          </div>
        ))}
      </div>
      <Linha i={<I.HeartPulse />} t="Ministério da Saúde" s="A favor. Atende 3.100 moradores" />
      <Linha i={<I.Wallet />} t="Tesouro depois do pagamento" s="Đ 346.000" />
      <div className="u-campo">
        <small>Motivo da decisão, que todos podem ler</small>
        <p>É a cidade com a Saúde mais baixa do país.</p>
      </div>
      <div className="cta u-dois">
        <Button variant="secondary">Devolver</Button>
        <Button>Autorizar Đ 4.000</Button>
      </div>
    </Janela>
  ),
  conversa: () => (
    <Janela t="Estado do Leste" sub="Prefeitos, governo do estado e Saúde">
      <div className="u-chat">
        <div>
          <small>Prefeitura de Campos do Leste</small>
          <p>A Saúde caiu para 41. Precisamos de um hospital.</p>
        </div>
        <div className="of">
          <I.FileText size={24} />
          <span>
            <b>Ofício 12: hospital</b>
            <small>Pede Đ 7.000 ao estado</small>
          </span>
          <Pill tone="muted">Enviado</Pill>
        </div>
        <div className="eu">
          <small>Governo do Leste</small>
          <p>O estado entra com Đ 3.000. O resto vai para a Saúde e para o Alto Comando.</p>
        </div>
        <div className="of">
          <I.FileCheck size={24} />
          <span>
            <b>Ofício 12, parte do estado</b>
            <small>Đ 3.000 reservados para a obra</small>
          </span>
          <Pill tone="muted">Aceito</Pill>
        </div>
        <div>
          <small>Ministério da Saúde</small>
          <p>Parecer a favor. Faltam Đ 4.000.</p>
        </div>
      </div>
      <div className="cta u-escreve">
        <span>Mensagem</span>
        <I.FilePlus size={24} />
        <I.Send size={24} />
      </div>
    </Janela>
  ),
  prioridade: () => (
    <Janela t="Prioridade nacional" sub="Vale por 30 dias">
      {(
        [
          ['min-saude', 'Saúde', 'Média das cidades: 52. A mais baixa', 1],
          ['min-educacao', 'Educação', 'Média das cidades: 61', 0],
          ['min-infra', 'Infraestrutura', 'Média das cidades: 64', 0],
          ['min-ciencia', 'Ciência', '3 pesquisas em andamento', 0],
        ] as const
      ).map(([f, t, s, on]) => (
        <div className={`g-esc ${on ? 'on' : ''}`} key={f}>
          <img src={cena(f)} alt="" className="u-mini" />
          <span className="grow">
            <b>{t}</b>
            <small>{s}</small>
          </span>
          {on ? <I.Check size={22} /> : null}
        </div>
      ))}
      <h3>O que muda com a Saúde</h3>
      <Linha i={<I.Coins />} t="Recebe a verba primeiro" s="Antes dos outros ministérios" />
      <Linha i={<I.Target />} t="Vira a meta de todos" s="Jogos e Chamados de saúde aparecem no plano" />
      <div className="cta">
        <Button block>Definir a prioridade</Button>
      </div>
    </Janela>
  ),
  conversas: () => (
    <Janela t="Conversas" sub="Amigos, esquadrão e governo">
      <Aba on={0} />
      <Linha
        i={<I.MailQuestion />}
        t="Pedidos de conversa"
        s="2 pessoas que seguem você"
        d={<span className="u-nova">2</span>}
      />
      <h3>Amigos</h3>
      <Pessoa r="LM" n="Lia M." s="Bora atacar a Marca do Ocidente?" d={<span className="u-nova">3</span>} />
      <Pessoa r="RC" n="Rui C." s="Ajudei no seu jardim hoje" d={<small>20:14</small>} />
      <Pessoa r="TA" n="Téo A." s="Você: valeu pela tábua!" d={<small>ontem</small>} />
      <h3>Esquadrão</h3>
      <div className="g-ln">
        <Faixa cor="#d8574a" s={58} />
        <span className="grow">
          <b>Guardiões do Vale</b>
          <small>Bia N.: faltam 40 tábuas para a obra</small>
        </span>
        <span className="u-nova">8</span>
      </div>
      <div className="cta">
        <Button block>Nova conversa</Button>
      </div>
    </Janela>
  ),
  amigo: () => (
    <Janela t="Lia M." sub="Vocês se seguem">
      <div className="u-chat">
        <div>
          <p>Oi! Vi que você chegou a Sargento. Parabéns!</p>
        </div>
        <div className="eu">
          <p>Valeu! Agora levo três pelotões.</p>
        </div>
        <div>
          <p>Bora atacar a Marca do Ocidente?</p>
        </div>
        <div className="of">
          <I.Swords size={24} />
          <span>
            <b>Convite para a batalha</b>
            <small>Destruir o depósito. Chega em 9 min</small>
          </span>
          <Pill tone="gold">Entrar</Pill>
        </div>
        <div className="eu">
          <p>Estou indo. Depois me ajuda com o bloco?</p>
        </div>
        <div className="of">
          <I.House size={24} />
          <span>
            <b>Meu bloco</b>
            <small>3 plantas para regar</small>
          </span>
          <Pill tone="muted">Visitar</Pill>
        </div>
      </div>
      <Escreve />
    </Janela>
  ),
  pedidos: () => (
    <Janela t="Pedidos de conversa" sub="De quem segue você">
      <Pessoa r="BN" n="Bia N." s="Segue você. 3 amigos em comum" />
      <div className="u-chat">
        <div>
          <p>Oi! Vi o seu bloco na Festa junina. Como você fez a cerca?</p>
        </div>
      </div>
      <div className="u-par">
        <Button variant="secondary">Recusar</Button>
        <Button>Aceitar</Button>
      </div>
      <Linha i={<I.Ban />} t="Bloquear ou denunciar" s="A pessoa não fica sabendo" />
      <h3>Quem pode falar comigo</h3>
      {(
        [
          ['Amigos e pedidos de seguidores', 'Como vem no começo', 1],
          ['Só amigos', 'Ninguém manda pedido', 0],
          ['Ninguém', 'O chat fica desligado', 0],
        ] as const
      ).map(([t, s, on]) => (
        <div className={`g-esc ${on ? 'on' : ''}`} key={t}>
          <span className="grow">
            <b>{t}</b>
            <small>{s}</small>
          </span>
          {on ? <I.Check size={22} /> : null}
        </div>
      ))}
    </Janela>
  ),
  sqchat: () => (
    <Janela t="Guardiões do Vale" sub="8 pessoas, 4 no jogo agora">
      <div className="u-aviso">
        <I.Pin size={24} />
        <span>
          <b>Ação da semana: hospital</b>
          <small>160 de 200 tábuas entregues</small>
        </span>
      </div>
      <div className="u-chat">
        <div className="sis">João F. entregou 20 tábuas</div>
        <div>
          <small>Bia N.</small>
          <p>Faltam 40 tábuas. Quem tem serraria?</p>
        </div>
        <div className="eu">
          <p>Eu tenho. Levo 25 agora.</p>
        </div>
        <div className="of">
          <I.Siren size={24} />
          <span>
            <b>Chamado de saúde</b>
            <small>Campos do Leste. Precisa de ajuda</small>
          </span>
          <Pill tone="gold">Atender</Pill>
        </div>
        <div>
          <small>Rui C.</small>
          <p>Depois da obra, todos na frente do Ocidente!</p>
        </div>
      </div>
      <Escreve />
    </Janela>
  ),
  esquadrao: () => (
    <Janela t="Guardiões do Vale" sub="Campos do Leste, aberto">
      <img className="g-foto" src={cena('sq-obra')} alt="" style={{ height: 170 }} />
      <h3>Nesta semana, ajudaram em</h3>
      <Linha i={<I.Hammer />} t="Hospital de Campos do Leste" s="160 tábuas entregues" />
      <Linha i={<I.Siren />} t="14 chamados da cidade" s="Saúde e coleta" />
      <Linha i={<I.Swords />} t="9 vitórias na Marca do Ocidente" s="Defesa inimiga: menos 17 pontos" />
      <Linha i={<I.Sprout />} t="31 blocos cuidados" s="Em visitas a amigos" />
      <h3>Placas ganhas</h3>
      <div className="u-par">
        <div className="u-campo">
          <b>Escola do Leste</b>
          <small>Dezembro</small>
        </div>
        <div className="u-campo">
          <b>Ponte do Vale</b>
          <small>Novembro</small>
        </div>
      </div>
      <div className="cta">
        <Button block>Pedir para entrar</Button>
      </div>
    </Janela>
  ),
  sqobra: () => (
    <Janela t="Hospital" sub="Obra de Campos do Leste">
      <img className="g-foto" src={cena('h-5')} alt="" style={{ height: 180 }} />
      <Linha i={<I.Hammer />} t="Tábuas" s="1.420 de 2.000" v={71} />
      <h3>Quem está construindo</h3>
      {(
        [
          ['#d8574a', 'Guardiões do Vale', '160 tábuas e 20 de aço'],
          ['#4a7fc4', 'Turma da Serra', '140 tábuas'],
          ['#4fa36a', 'Ponte Firme', '95 tábuas e 40 de aço'],
        ] as const
      ).map(([c, n, s]) => (
        <div className="g-ln" key={n}>
          <Faixa cor={c} />
          <span className="grow">
            <b>{n}</b>
            <small>{s}</small>
          </span>
          <I.ChevronRight size={20} />
        </div>
      ))}
      <Linha i={<I.Users />} t="E mais 62 cidadãos" s="Sem esquadrão também vale" />
      <div className="cta">
        <Button block>Ajudar com o meu esquadrão</Button>
      </div>
    </Janela>
  ),
  esquadroes: () => (
    <Janela t="Esquadrões" sub="O que eles fizeram pela nação">
      <img className="g-foto" src={cena('sq-praca')} alt="" style={{ height: 190 }} />
      <h3>Aconteceu agora</h3>
      {(
        [
          ['#d8574a', 'Guardiões do Vale', 'Entregaram 40 tábuas ao hospital'],
          ['#4a7fc4', 'Turma da Serra', 'Atenderam 10 chamados de coleta'],
          ['#e5bc4b', 'Farol do Poente', 'Abriram caminho na Marca do Ocidente'],
          ['#4fa36a', 'Ponte Firme', 'Cuidaram de 25 blocos'],
        ] as const
      ).map(([c, n, s]) => (
        <div className="g-ln" key={n}>
          <Faixa cor={c} />
          <span className="grow">
            <b>{n}</b>
            <small>{s}</small>
          </span>
          <I.ChevronRight size={20} />
        </div>
      ))}
      <Linha i={<I.DoorOpen />} t="12 esquadrões com vaga" s="Veja os da sua cidade primeiro" />
      <div className="cta">
        <Button block>Encontrar um esquadrão</Button>
      </div>
    </Janela>
  ),
  nomear: () => (
    <Janela t="Alto Comando" sub="Administração">
      <h3>As cinco cadeiras</h3>
      {(
        [
          ['NA', 'Narrow', 'Definido pelo .env', 'Fixo'],
          ['LM', 'Lia M.', 'Nomeada por você', '62 dias'],
          ['', 'Cadeira livre', 'Nomeação', 'Nomear'],
          ['RC', 'Rui C.', 'Eleito com 41% dos votos', '48 dias'],
          ['TA', 'Téo A.', 'Eleito com 27% dos votos', '48 dias'],
        ] as const
      ).map(([r, n, s, d]) => (
        <div className="g-ln" key={n}>
          <span className="g-rosto">{r || <I.Plus size={22} />}</span>
          <span className="grow">
            <b>{n}</b>
            <small>{s}</small>
          </span>
          <Pill tone={r ? 'muted' : 'gold'}>{d}</Pill>
        </div>
      ))}
      <h3>Nomear para a cadeira livre</h3>
      <div className="g-esc on">
        <span className="g-rosto">CP</span>
        <span className="grow">
          <b>Caio P.</b>
          <small>No jogo há 84 dias. Sem advertência</small>
        </span>
        <I.Check size={22} />
      </div>
      <div className="u-campo">
        <small>Motivo, que todos vão ler</small>
        <p>Cuidou das obras de Campos do Leste por dois meses.</p>
      </div>
      <div className="cta">
        <Button block>Nomear por 90 dias</Button>
      </div>
    </Janela>
  ),
  eleicao: () => (
    <Janela t="Eleição do Alto Comando" sub="Termina domingo, às 20h">
      <div className="u-aviso">
        <I.Vote size={28} />
        <span>
          <b>Duas cadeiras, um voto</b>
          <small>O voto é secreto e não vale Democratas.</small>
        </span>
      </div>
      {(
        [
          ['RC', 'Rui C.', 'Mais escolas nas cidades menores', 1],
          ['TA', 'Téo A.', 'Porto maior e mais comércio', 0],
          ['BN', 'Bia N.', 'Hospital antes de estrada', 0],
          ['JF', 'João F.', 'Ciência em primeiro lugar', 0],
        ] as const
      ).map(([r, n, s, on]) => (
        <div className={`g-esc ${on ? 'on' : ''}`} key={n}>
          <span className="g-rosto">{r}</span>
          <span className="grow">
            <b>{n}</b>
            <small>{s}</small>
          </span>
          {on ? <I.Check size={22} /> : null}
        </div>
      ))}
      <Linha i={<I.Users />} t="218 pessoas já votaram" s="O resultado só aparece no fim" />
      <div className="cta">
        <Button block>Votar em Rui C.</Button>
      </div>
    </Janela>
  ),
  candidato: () => (
    <Janela t="Quero me candidatar" sub="Inscrições até quinta">
      <h3>Você pode?</h3>
      <Linha i={<I.Check />} t="30 dias de cidadania" s="Você tem 52" />
      <Linha i={<I.Check />} t="Jogou em 15 dos últimos 30 dias" s="Você jogou em 23" />
      <Linha i={<I.Check />} t="Sem advertência valendo" s="Tudo certo na Justiça" />
      <h3>A sua prioridade</h3>
      <div className="g-esc on">
        <img src={cena('min-educacao')} alt="" className="u-mini" />
        <span className="grow">
          <b>Educação</b>
          <small>Uma entre as áreas dos ministérios</small>
        </span>
        <I.Check size={22} />
      </div>
      <div className="u-campo">
        <small>Por que votar em você, em até 200 letras</small>
        <p>Mais escolas nas cidades menores. Quero que todo povoado tenha a sua.</p>
      </div>
      <div className="cta">
        <Button block>Entrar na eleição</Button>
      </div>
    </Janela>
  ),
  proposta: () => (
    <Janela t="Gabinete da Saúde" sub="Só quem está no cargo vê">
      <h3>Nova proposta</h3>
      <div className="g-esc on">
        <img src={cena('h-6')} alt="" className="u-mini" />
        <span className="grow">
          <b>Hospital em Costa do Poente</b>
          <small>Obra da lista. Custa Đ 12.000</small>
        </span>
        <I.Check size={22} />
      </div>
      <div className="g-esc">
        <I.Syringe size={26} />
        <span className="grow">
          <b>Campanha de vacinação</b>
          <small>Duas semanas. Custa Đ 1.500</small>
        </span>
      </div>
      <div className="u-campo">
        <small>Por que agora</small>
        <p>A cidade chegou a 4 mil moradores e só tem um posto.</p>
      </div>
      <h3>O caminho do dinheiro</h3>
      <div className="g-tl">
        {(
          [
            [I.PenLine, 'Você propõe', 'Escolhe a obra e explica'],
            [I.Stamp, 'O Alto Comando autoriza', 'Ou devolve, com o motivo'],
            [I.Landmark, 'O jogo paga a obra', 'Do cofre do ministério, direto'],
          ] as const
        ).map(([Ic, t, s]) => (
          <div key={t}>
            <i>
              <Ic size={20} />
            </i>
            <span>
              <b>{t}</b>
              <small>{s}</small>
            </span>
          </div>
        ))}
      </div>
      <div className="cta">
        <Button block>Enviar a proposta</Button>
      </div>
    </Janela>
  ),
};

const root = createRoot(document.getElementById('root')!);
flushSync(() => root.render(telas[q.get('tela')!]!()));
await document.fonts.ready;
await Promise.all(
  [...document.images].map((i) => i.decode().catch(() => console.log('imagem', i.src.slice(0, 90)))),
);
document.title = 'pronto';
