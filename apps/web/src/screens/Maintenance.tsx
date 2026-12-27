import { Wrench } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { currentUpkeep, type Upkeep } from '../maintenance';
import { serverBack } from '../net';
import { navigate } from '../router';
import { useSession } from '../session';
import { Button } from '../ui';

/** Tela cheia da manutenção (doc 51). Some sozinha quando o servidor volta. */
export function Maintenance({ upkeep, onStaff }: { upkeep: Upkeep; onStaff?: () => void }) {
  const { status, start } = useSession();
  const kind = upkeep.kind;
  const offline = useRef(false);
  useEffect(() => {
    offline.current = status === 'offline';
  }, [status]);
  useEffect(
    () => () => {
      if (currentUpkeep()) return;
      // Depois de uma manutenção costuma haver versão nova: abrir do zero já a traz.
      if (kind === 'on') location.reload();
      else if (offline.current) void start();
      else serverBack.emit();
    },
    [kind, start],
  );
  return (
    <main className="upkeep">
      <div className="upkeep-box" role="status">
        <img src="/logo.png" alt="" width={88} height={88} />
        <h1 className="title">{kind === 'on' ? 'Em manutenção' : 'Voltamos já'}</h1>
        <p>
          {kind === 'on'
            ? upkeep.message || 'Estamos preparando uma versão nova do jogo.'
            : 'O jogo está fora do ar por alguns instantes. Pode ser uma atualização em andamento.'}
        </p>
        <p className="sm">Sua conta continua guardada. Deixe aberto: o jogo volta sozinho.</p>
        <span className="upkeep-bar" aria-hidden />
      </div>
      {onStaff ? (
        <Button variant="ghost" onClick={onStaff}>
          Sou da administração
        </Button>
      ) : null}
    </main>
  );
}

/** Lembra o admin, em qualquer tela, de que os jogadores estão do lado de fora. */
export function MaintenanceStrip() {
  return (
    <button className="upkeep-strip" onClick={() => navigate('/admin/manutencao')}>
      <Wrench size={16} /> Jogo em manutenção
    </button>
  );
}
