// Veículos e prédios propostos no doc 57. Os aviões, a reciclagem e o pronto-socorro já estão no aplicativo.
import { jet } from '../../apps/web/src/world/aircraft';

export { bimotor, cargueiro, jatao, tecoteco } from '../../apps/web/src/world/aircraft';
export {
  coletor,
  onibusNovo,
  pontoTaxi,
  prontoSocorro,
  reciclagem,
  taxi,
  terminalOnibus,
} from '../../apps/web/src/world/service-models';
/** Nível II: o jato que o jogo já tem. */
export const jatinho = jet;
/** Altura do centro com as rodas no chão. */
export const ALTURA = { teco: 0.44, bi: 0.51, jato: 0.43, grande: 0.7 };

// ───────────── Prédios ([0, w] × [0, h]) ─────────────
export const LIXEIRAS: [string, string][] = [
  ['Papel', '#3f74c9'],
  ['Plástico', '#d9443c'],
  ['Vidro', '#3f9a48'],
  ['Metal', '#edbb35'],
  ['Orgânico', '#8a5f3d'],
];
