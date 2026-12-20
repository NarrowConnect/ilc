import { Swords } from 'lucide-react';
import { TopBar } from '../shell';
import { Card } from '../ui';

/** Reservado para a Fase 7 (defesa e sistema militar, doc 08). */
export function Conflict() {
  return (
    <>
      <TopBar title="Conflito" subtitle="Defesa e estratégia" />
      <main className="page">
        <Card>
          <div style={{ textAlign: 'center', padding: '24px 8px' }}>
            <Swords size={40} color="var(--gold)" />
            <div className="h" style={{ fontSize: 18, marginTop: 10 }}>
              Em breve
            </div>
            <p className="sm" style={{ marginTop: 6 }}>
              Aqui vão ficar a defesa da nação, as carreiras militares e os conflitos. O sistema militar entra
              na Fase 7.
            </p>
          </div>
        </Card>
      </main>
    </>
  );
}
