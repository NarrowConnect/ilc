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
