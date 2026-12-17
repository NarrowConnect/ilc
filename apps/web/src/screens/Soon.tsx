import { Construction } from 'lucide-react';
import { TopBar } from '../shell';
import { Card } from '../ui';

/** Abas que ganham conteúdo nas próximas fases do roadmap. */
export function Soon({ title, phase, text }: { title: string; phase: string; text: string }) {
  return (
    <>
      <TopBar title={title} subtitle={phase} />
      <main className="page">
        <Card>
          <div className="empty">
            <Construction size={32} color="var(--gold)" />
            <p className="h">Em construção</p>
            <p>{text}</p>
          </div>
        </Card>
      </main>
    </>
  );
}
