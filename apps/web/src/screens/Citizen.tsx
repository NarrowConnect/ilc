import {
  ChevronRight,
  ClipboardCheck,
  Flag,
  GraduationCap,
  Hammer,
  Medal,
  Scale,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, type Wallet as WalletT } from '../api';
import { money } from '../format';
import { navigate } from '../router';
import { useSession } from '../session';
import { TopBar } from '../shell';
import { useToday } from '../today';
import { Avatar, Card, Pill } from '../ui';
import { DailyPanel } from './DailyPanel';

/** Cidadão: tudo que é da pessoa (carteira, indicadores, carreira, justiça). Doc 27. */
export function Citizen() {
  const { me } = useSession();
  const today = useToday('/cidadao');
  const [wallet, setWallet] = useState<WalletT | null>(null);
  useEffect(() => {
    api<WalletT>('/wallet')
      .then(setWallet)
      .catch(() => {});
  }, []);
  if (!me?.profile) return null;
  const ind = me.indicators;
  const isAdmin = me.user.roles.includes('admin');
  const pend = (kind: string) => today?.items.filter((i) => i.kind === kind).length ?? 0;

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
    <button className="it" style={{ width: '100%' }} onClick={() => navigate(to)}>
      <div className="ico g">
        <Icon size={20} />
      </div>
      <div className="grow h" style={{ fontSize: 15, textAlign: 'left' }}>
        {label}
      </div>
      {n ? <Pill>{n}</Pill> : null}
      <ChevronRight size={18} color="var(--muted)" />
    </button>
  );

  return (
    <>
      <TopBar title="Cidadão" subtitle={`${me.profile.nickname} · ${me.profile.citizenNo}`} />
      <main className="page">
        <Card>
          <div className="row" style={{ gap: 12, alignItems: 'center' }}>
            <Avatar src={me.profile.avatarUrl} size={48} />
            <div className="grow">
              <div className="h">{me.profile.name}</div>
              <div className="sm">Saldo {wallet ? money(wallet.balanceCents) : '…'}</div>
            </div>
          </div>
          <div className="grid2" style={{ marginTop: 12 }}>
            <div>
              <div className="sm">ILC (conduta)</div>
              <div className="h num">
                {ind.ilc.score}
                {ind.ilc.cls ? ` · ${ind.ilc.cls}` : ''}
              </div>
            </div>
            <div>
              <div className="sm">ICF (fiscal)</div>
              <div className="h num">{ind.icf.score ?? '—'}</div>
            </div>
            <div>
              <div className="sm">PMC (mérito)</div>
              <div className="h num">{ind.pmc}</div>
            </div>
            <div>
              <div className="sm">XP</div>
              <div className="h num">{ind.xp ?? '—'}</div>
            </div>
          </div>
        </Card>

        <div className="sec">Hoje</div>
        <DailyPanel />

        <div className="sec">Minha vida</div>
        <Card className="list">
          <Row to="/carteira" Icon={Wallet} label="Carteira e extrato" />
          <Row to="/carreiras" Icon={GraduationCap} label="Carreiras e XP" n={pend('missao')} />
          <Row to="/esquadrao" Icon={Users} label="Esquadrão" n={pend('esquadrao')} />
          <Row to="/medalhas" Icon={Medal} label="Medalhas" />
          <Row to="/projetos" Icon={Hammer} label="Projetos nacionais" />
          <Row to="/justica" Icon={Scale} label="Pontuação e justiça (ILC)" n={pend('defesa')} />
          <Row to="/perfil" Icon={UserRound} label="Perfil, privacidade e acesso" />
        </Card>

        {isAdmin ? (
          <>
            <div className="sec">Administração</div>
            <Card className="list">
              <Row to="/homologacao" Icon={ClipboardCheck} label="Homologação" n={pend('homologacao')} />
              <Row to="/moderacao" Icon={Flag} label="Moderação do Feed" n={pend('moderacao')} />
              <Row to="/admin/carreiras" Icon={GraduationCap} label="Conteúdo das carreiras" />
              <Row to="/admin/economia" Icon={Scale} label="Painel de economia" />
              <Row to="/admin/config" Icon={Scale} label="Configuração (valores do jogo)" />
            </Card>
          </>
        ) : null}
      </main>
    </>
  );
}
