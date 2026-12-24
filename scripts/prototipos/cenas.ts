// Protótipos visuais dos mini jogos do doc 41. Não fazem parte do aplicativo: servem para aprovar a ideia.
import { carreiras } from './carreiras';
import { jogos } from './jogos';
import { cam, F, renderer, scene } from './kit';

const jogo = new URLSearchParams(location.search).get('jogo') ?? 'fronteira';
await document.fonts.load(F(20), 'aĐ');
await document.fonts.ready;
({ ...jogos, ...carreiras })[jogo]!();
renderer.render(scene, cam);
document.title = 'pronto';
