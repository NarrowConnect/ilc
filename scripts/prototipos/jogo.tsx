/** @jsxImportSource react */
import '@fontsource-variable/archivo/wdth.css';
// Abre um mini jogo sozinho, sem servidor: jogo.html?id=obras&nivel=2&semente=7. Fora do aplicativo.
import { arcade } from '@nd/shared';
import { createRoot } from 'react-dom/client';
import ArcadePlay from '../../apps/web/src/arcade/Shell';
import '../../apps/web/src/tokens.css';
import '../../apps/web/src/ui/ui.css';

const q = new URLSearchParams(location.search);
const id = q.get('id') ?? 'obras';
const level = Number(q.get('nivel') ?? 1) as arcade.ArcadeLevel;
const g = arcade.arcadeGame(id)!;
const { pub, secret } = g.setup(arcade.seeded(Number(q.get('semente') ?? 7)), level);
Object.assign(window, { jogo: { pub, secret } });
createRoot(document.getElementById('root')!).render(
  <ArcadePlay
    id={id}
    level={level}
    board={pub}
    onDone={(moves) => Object.assign(window, { fim: { moves, ...g.replay(pub, secret, moves) } })}
    onQuit={() => Object.assign(window, { fim: 'saiu' })}
  />,
);
