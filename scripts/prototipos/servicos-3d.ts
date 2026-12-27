// As cenas moram no aplicativo (doc 49): aqui só se escolhe uma e o instante, para fotos e vídeo.
import { mountService } from '../../apps/web/src/conflict/services/scenes';

export async function monta(id: string) {
  const palco = await mountService(document.getElementById('palco')!, id === 'comboio' ? 'resgate' : id);
  return (u: number) => palco!.draw(u);
}
