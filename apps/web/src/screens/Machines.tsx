import { formatDuration } from '@nd/shared';
import { Clock, Cog, Gauge, Package, ShoppingBasket } from 'lucide-react';
import { api } from '../api';
import { navigate } from '../router';
import { Button, Card } from '../ui';
import { ConfirmButton, Stat } from '../ui/Hint';

/** Máquinas (doc 53, etapa 8): gastam as do depósito e encurtam os ciclos novos por alguns dias. */
export interface MachinesInfo {
  /** Até quando as instaladas funcionam; nulo sem nenhuma. */
  until: string | null;
  qty: number;
  speedPct: number;
  days: number;
}

export function MachinesCard({
  companyId,
  m,
  have,
  now,
  busy,
  run,
}: {
  companyId: string;
  m: MachinesInfo;
  have: number;
  now: number;
  busy: boolean;
  run: (fn: () => Promise<unknown>, ok?: string) => Promise<boolean>;
}) {
  const left = m.until ? Math.max(0, (Date.parse(m.until) - now) / 1000) : 0;
  const missing = Math.max(0, m.qty - have);
  if (left > 0)
    return (
      <Card title="Máquinas">
        <div className="stats">
          <Stat
            icon={<Gauge />}
            label="Ciclos mais curtos"
            value={`−${m.speedPct}%`}
            tone="ok"
            text="Vale para todo ciclo que começar enquanto as máquinas funcionam."
          />
          <Stat
            icon={<Clock />}
            label="Funcionam por mais"
            value={formatDuration(left)}
            text="Quando elas param, dá para instalar outras."
          />
        </div>
      </Card>
    );
  return (
    <Card title="Máquinas">
      <div className="stats" style={{ marginBottom: 12 }}>
        <Stat
          icon={<Package />}
          label="No estoque"
          value={`${have.toLocaleString('pt-BR')}/${m.qty.toLocaleString('pt-BR')}`}
          tone={missing ? 'danger' : 'ok'}
          text="O que você tem e o que a instalação pede. Empresa maior ou com mais etapas pede mais."
        />
        <Stat
          icon={<Gauge />}
          label={`Ciclos por ${m.days} dias`}
          value={`−${m.speedPct}%`}
          text="Quanto o tempo de cada ciclo diminui, em todas as etapas da empresa."
        />
      </div>
      <ConfirmButton
        variant="secondary"
        disabled={busy}
        info={{
          icon: <Cog />,
          title: 'Instalar máquinas',
          text: `Todo ciclo que começar nos próximos ${m.days} dias leva ${m.speedPct}% menos tempo. As máquinas saem do estoque.`,
          rows: [
            { icon: <Package />, label: 'Sai do estoque', value: `${m.qty.toLocaleString('pt-BR')} un.` },
          ],
          blocked: missing
            ? `Faltam ${missing.toLocaleString('pt-BR')}. A fábrica de máquinas faz, e um pouco chega todo dia nos recursos.`
            : null,
          action: {
            label: 'Instalar',
            run: () =>
              run(() => api(`/companies/${companyId}/machines`, { body: {} }), 'Máquinas funcionando'),
          },
        }}
      >
        {missing ? 'Faltam máquinas' : 'Instalar máquinas'}
      </ConfirmButton>
      {missing ? (
        <Button
          block
          variant="secondary"
          style={{ marginTop: 12 }}
          onClick={() => navigate('/recursos#maquinas')}
        >
          <ShoppingBasket size={20} /> Comprar recursos do dia
        </Button>
      ) : null}
    </Card>
  );
}
