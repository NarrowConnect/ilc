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
import fronteira from '../art/jogo-fronteira.webp';
import obras from '../art/jogo-obras.webp';
import feira from '../art/jogo-feira.webp';
import baloes from '../art/jogo-baloes.webp';
import corrida from '../art/jogo-corrida.webp';
import carga from '../art/jogo-carga.webp';
import dados from '../art/jogo-dados.webp';
import rede from '../art/jogo-rede.webp';
import bau from '../art/jogo-bau.webp';
import preco from '../art/jogo-preco.webp';
import contradicao from '../art/jogo-contradicao.webp';
import campo from '../art/jogo-campo.webp';
import mistura from '../art/jogo-mistura.webp';
import ponte from '../art/jogo-ponte.webp';
import linha from '../art/jogo-linha.webp';
import banco from '../art/jogo-banco.webp';
import acordo from '../art/jogo-acordo.webp';
import radar from '../art/jogo-radar.webp';
import pistas from '../art/jogo-pistas.webp';
import transito from '../art/jogo-transito.webp';
import fumaca from '../art/jogo-fumaca.webp';
import vistoria from '../art/jogo-vistoria.webp';
import coleta from '../art/jogo-coleta.webp';
import separacao from '../art/jogo-separacao.webp';
import plantao from '../art/jogo-plantao.webp';
import raiox from '../art/jogo-raiox.webp';
import trajeto from '../art/jogo-trajeto.webp';
import ponto from '../art/jogo-ponto.webp';
import indicacao from '../art/jogo-indicacao.webp';
import troco from '../art/jogo-troco.webp';
import gato from '../art/jogo-gato.webp';
import quizDiario from '../art/jogo-quiz-diario.webp';
import quizConstitucional from '../art/jogo-quiz.webp';
import despacho from '../art/jogo-despacho.webp';
import memoria from '../art/jogo-memoria.webp';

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
  fronteira,
  obras,
  feira,
  baloes,
  corrida,
  carga,
  dados,
  rede,
  bau,
  preco,
  contradicao,
  campo,
  mistura,
  ponte,
  linha,
  banco,
  acordo,
  radar,
  pistas,
  transito,
  fumaca,
  vistoria,
  coleta,
  separacao,
  plantao,
  raiox,
  trajeto,
  ponto,
  indicacao,
  troco,
  gato,
  quizDiario,
  quizConstitucional,
  despacho,
  memoria,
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

/** Miniaturas dos jogos (doc 42, seção 7): um objeto grande que diz do que o jogo trata. */
const MINI = import.meta.glob<string>('../art/mini/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
/** Sem `size`, o tamanho vem do lugar (a grade da aba Jogos). */
export const GameThumb = ({ id, size }: { id: string; size?: number }) => (
  <img
    src={MINI[`../art/mini/${id}.webp`]}
    alt=""
    loading="lazy"
    className="thumb"
    style={size ? { width: size, height: size } : undefined}
  />
);
