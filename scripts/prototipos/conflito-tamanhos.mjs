// Largura e altura de cada imagem do plano do Conflito, em pixels de tela (conflito.mjs e video.mjs).
export const tam = (c) =>
  /^(s-(batalha|partes|ordem|feito|pausa|tutorial|dupla)|h-)/.test(c)
    ? [844, 390]
    : /^s-(arvorona|cam)/.test(c)
      ? c === 's-arvorona'
        ? [1500, 850]
        : [1300, 682]
      : /^[sm]-/.test(c)
        ? [390, 844]
        : ({
            capa: [1188, 520],
            'f-capa': [1188, 520],
            'f-recruta': [1188, 475],
            'f-defesa': [1188, 475],
            campo: [1188, 580],
            quartel: [1188, 520],
            'g-hoje': [800, 560],
            'g-novo': [800, 560],
          }[c] ??
          (/^i-/.test(c)
            ? [1040, 400]
            : /^[ubp]-/.test(c)
              ? [480, 300]
              : /^([na]-|x-)/.test(c)
                ? [1188, 530]
                : /^t-/.test(c)
                  ? [1000, 600]
                  : [800, 500]));
