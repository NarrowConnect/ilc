import casas from '../art/casas.webp';
import ciencia from '../art/ciencia.webp';
import cidade from '../art/cidade.webp';
import congresso from '../art/congresso.webp';
import escola from '../art/escola.webp';
import fabrica from '../art/fabrica.webp';
import frente from '../art/frente.webp';
import guerra from '../art/guerra.webp';
import ministerio from '../art/ministerio.webp';
import mundo from '../art/mundo.webp';
import museu from '../art/museu.webp';
import orla from '../art/orla.webp';
import praca from '../art/praca.webp';
import tesouro from '../art/tesouro.webp';
import tropa from '../art/tropa.webp';

/** Fotos do próprio jogo (Mundo 3D e Conflito), usadas no lugar de ilustrações (doc 35). */
const ART = {
  casas,
  ciencia,
  cidade,
  congresso,
  escola,
  fabrica,
  frente,
  guerra,
  ministerio,
  mundo,
  museu,
  orla,
  praca,
  tesouro,
  tropa,
};
export type ArtId = keyof typeof ART;

/** Foto larga: no topo da tela (`bleed`) ou no topo de um cartão. */
export const Art = ({
  id,
  height,
  bleed,
  className = '',
}: {
  id: ArtId;
  height?: number;
  bleed?: boolean;
  className?: string;
}) => (
  <img
    src={ART[id]}
    alt=""
    loading="lazy"
    className={`art ${bleed ? 'bleed' : ''} ${className}`}
    style={height ? { height } : undefined}
  />
);
/** Foto quadrada pequena, para linhas de lista. */
export const Thumb = ({ id, size = 60 }: { id: ArtId; size?: number }) => (
  <img src={ART[id]} alt="" loading="lazy" className="thumb" style={{ width: size, height: size }} />
);
