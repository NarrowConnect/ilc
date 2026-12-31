import {
  BarChart3,
  BookOpen,
  ChevronRight,
  ClipboardCheck,
  Flag,
  GraduationCap,
  Hammer,
  HardHat,
  Info,
  Medal,
  Scale,
  Settings,
  SlidersHorizontal,
  UserRound,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, type Wallet as WalletT } from '../api';
import { money } from '../format';
import { navigate } from '../router';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { useToday } from '../today';
import { Avatar, Pill } from '../ui';
import { useExplain } from '../ui/Hint';
import { DailyPanel } from './DailyPanel';

/** Cidadão: tudo que é da pessoa (carteira, indicadores, carreira, justiça). Doc 27. */
export function Citizen() {
  const { me, reload } = useSession();
  const explain = useExplain();
  const today = useToday('/cidadao');
  const [wallet, setWallet] = useState<WalletT | null>(null);
  useEffect(() => {
    api<WalletT>('/wallet')
      .then(setWallet)
      .catch(() => {});
    // Conduta, mérito e XP mudam com o que a pessoa faz no jogo.
    void reload();
  }, [reload]);
  if (!me?.profile) return null;
  const ind = me.indicators;
  const isAdmin = me.user.roles.includes('admin');
  const pend = (kind: string) => today?.items.filter((i) => i.kind === kind).length ?? 0;
  // Quem já tem carreira vai direto às missões do dia.
  const area = today?.plan.daily.areas.find((a) => a.id === 'trabalho');
  const working = !!area && !area.locked;

  const Row = ({
    to,
    Icon,
    label,
    n = 0,
  }: {
    to: string;
    Icon: typeof Wallet;
    label: string;
    n?: number;
  }) => (
    <button className="it" onClick={() => navigate(to)}>
      <Icon size={22} color="var(--muted)" />
      <span className="grow h">{label}</span>
      {n ? <Pill>{n}</Pill> : null}
      <ChevronRight size={18} color="var(--muted)" />
    </button>
  );

  return (
    <>
      <TopBar
        title="Cidadão"
        right={
          <button className="iconbtn" aria-label="Perfil e configurações" onClick={() => navigate('/perfil')}>
            <Settings size={24} />
          </button>
        }
      />
      <main className="page">
        <button className="person" onClick={() => navigate(`/c/${me.user.id}`)}>
          <Avatar src={me.profile.avatarUrl} size={72}>
            <UserRound size={30} />
          </Avatar>
          <span className="grow">
            <b>{me.profile.name}</b>
            <span className="sm">{me.profile.citizenNo}</span>
          </span>
        </button>
        <button className="card card-gold wallet-door" onClick={() => navigate('/carteira')}>
          <span>
            <span className="lbl">Carteira</span>
            <span className="mid" style={{ display: 'block', fontSize: 34, lineHeight: 1.1 }}>
              {wallet ? money(wallet.balanceCents) : '…'}
            </span>
          </span>
          <ChevronRight size={22} />
        </button>
        <div className="figures">
          {(
            [
              [
                ind.ilc.score,
                'Conduta',
                'Índice de conduta (ILC). Cai com advertências e volta com o tempo.',
              ],
              [
                ind.icf.score,
                'Fiscal',
                'Conformidade fiscal (ICF). Cai quando a sua empresa descumpre uma regra de imposto.',
              ],
              [ind.pmc, 'Mérito', 'Pontos de mérito cívico (PMC). Só vêm de mérito homologado.'],
              [
                ind.xp,
                'XP',
                'Experiência das suas carreiras, somada. Vem de quiz, leitura, missões e serviços.',
              ],
            ] as const
          ).map(([v, l, text]) => (
            <button key={l} onClick={() => explain({ icon: <Info />, title: l, text })}>
              <b>{v}</b>
              <span>{l}</span>
            </button>
          ))}
        </div>
        <DailyPanel />

        <div className="list">
          {working ? (
            <Row to="/carreiras#missoes" Icon={HardHat} label="Trabalhar hoje" n={pend('missao')} />
          ) : null}
          <Row
            to="/carreiras"
            Icon={GraduationCap}
            label="Carreiras"
            n={
              (working ? 0 : pend('missao')) +
              (today?.items.filter((i) => i.kind === 'promocao' && i.route === '/carreiras').length ?? 0)
            }
          />
          <Row to="/esquadrao" Icon={Users} label="Esquadrão" n={pend('esquadrao')} />
          <Row to="/medalhas" Icon={Medal} label="Medalhas" />
          <Row to="/projetos" Icon={Hammer} label="Projetos nacionais" />
          <Row to="/justica" Icon={Scale} label="Justiça cívica" n={pend('defesa')} />
        </div>

        {isAdmin ? (
          <>
            <h2 className="sec">Administração</h2>
            <div className="list">
              <Row to="/homologacao" Icon={ClipboardCheck} label="Homologação" n={pend('homologacao')} />
              <Row to="/moderacao" Icon={Flag} label="Moderação" n={pend('moderacao')} />
              <Row to="/admin/carreiras" Icon={BookOpen} label="Conteúdo das carreiras" />
              <Row to="/admin/economia" Icon={BarChart3} label="Painel de economia" />
              <Row to="/admin/manutencao" Icon={Wrench} label="Manutenção do jogo" />
              <Row to="/admin/config" Icon={SlidersHorizontal} label="Configuração" />
            </div>
          </>
        ) : null}
      </main>
    </>
  );
}
