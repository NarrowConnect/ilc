import { formatDemocratas } from '@nd/shared';
import { Gamepad2, Globe2, Home, Landmark, Menu, Shield, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Card, ClassBadge, Pill, ProgressBar, Sheet, Tabs, useToast } from './ui';

type Health = { status: string; db: boolean; worker?: string; version: string } | null;
type Nav = 'inicio' | 'carteira' | 'mundo' | 'jogos' | 'governo';

const NAV: { id: Nav; label: string; Icon: typeof Home }[] = [
  { id: 'inicio', label: 'Início', Icon: Home },
  { id: 'carteira', label: 'Carteira', Icon: Wallet },
  { id: 'mundo', label: 'Mundo', Icon: Globe2 },
  { id: 'jogos', label: 'Jogos', Icon: Gamepad2 },
  { id: 'governo', label: 'Governo', Icon: Landmark },
];

/** Fase 0: vitrine do design system + estado da API. As telas reais entram a partir da Fase 1. */
export function App() {
  const [health, setHealth] = useState<Health>(null);
  const [tab, setTab] = useState<'ind' | 'comp'>('ind');
  const [nav, setNav] = useState<Nav>('inicio');
  const [menu, setMenu] = useState(false);
  const toast = useToast();

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth({ status: 'offline', db: false, version: '-' }));
  }, []);

  return (
    <main style={{ maxWidth: 520, margin: '0 auto', padding: '16px 16px 96px', display: 'grid', gap: 16 }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <img src="/logo.png" alt="" width={44} height={44} style={{ borderRadius: 10 }} />
        <div style={{ flex: 1 }}>
          <div className="display" style={{ fontSize: 28, color: 'var(--gold)' }}>
            NAÇÃO DIGITAL
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            Fundação · v2
          </div>
        </div>
        <Button variant="ghost" aria-label="Menu" onClick={() => setMenu(true)}>
          <Menu size={20} />
        </Button>
      </header>

      <Card title="Estado do sistema">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Pill tone={health?.status === 'ok' ? 'ok' : health ? 'danger' : 'muted'}>
            API: {health?.status ?? '...'}
          </Pill>
          <Pill tone={health?.db ? 'ok' : 'danger'}>
            Banco: {health ? (health.db ? 'ok' : 'falha') : '...'}
          </Pill>
          <Pill tone={health?.worker === 'ok' ? 'ok' : health?.worker === 'parado' ? 'danger' : 'muted'}>
            Worker: {health?.worker ?? '...'}
          </Pill>
          <Pill tone="info">v{health?.version ?? '-'}</Pill>
        </div>
      </Card>

      <Tabs
        tabs={[
          { id: 'ind', label: 'Indicadores' },
          { id: 'comp', label: 'Componentes' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'ind' ? (
        <Card title="Indicadores (exemplo)">
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="muted">Saldo</span>
              <span className="display num" style={{ fontSize: 30 }}>
                {formatDemocratas(128400)}
              </span>
            </div>
            <ProgressBar
              label={
                <>
                  ILC <ClassBadge value="A" />
                </>
              }
              value={92}
              right="92/100"
            />
            <ProgressBar
              label={
                <>
                  ICF <ClassBadge value="B" />
                </>
              }
              value={78}
              right="78/100"
            />
            <ProgressBar label="XP — Soldado → Cabo" value={340} max={500} right="340/500" />
          </div>
        </Card>
      ) : (
        <Card title="Componentes">
          <div style={{ display: 'grid', gap: 8 }}>
            <Button block onClick={() => toast('Ação registrada', 'ok')}>
              Primário
            </Button>
            <Button block variant="secondary" onClick={() => toast('Informação', 'info')}>
              Secundário
            </Button>
            <Button block variant="danger" onClick={() => toast('Erro de exemplo', 'danger')}>
              Perigo
            </Button>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(['A', 'B', 'C', 'D', 'E'] as const).map((c) => (
                <ClassBadge key={c} value={c} />
              ))}
            </div>
          </div>
        </Card>
      )}

      <Sheet open={menu} onClose={() => setMenu(false)}>
        <h2 style={{ marginBottom: 12 }}>Menu</h2>
        <div style={{ display: 'grid', gap: 8 }}>
          <Button variant="ghost" block>
            <Shield size={18} /> Defesa
          </Button>
          <Button variant="secondary" block onClick={() => setMenu(false)}>
            Fechar
          </Button>
        </div>
      </Sheet>

      <nav className="bottom-nav" aria-label="Navegação principal">
        {NAV.map(({ id, label, Icon }) => (
          <button key={id} aria-current={nav === id ? 'page' : undefined} onClick={() => setNav(id)}>
            <Icon size={22} />
            {label}
          </button>
        ))}
      </nav>
    </main>
  );
}
