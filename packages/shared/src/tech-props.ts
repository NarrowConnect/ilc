import { cellsOf, RESERVED_SITES, WORLD_SIZE, type WorldPlacement } from './world.js';

/**
 * O que cada pesquisa põe no bairro (doc 53, etapa 4). É só desenho: a peça não entra na tabela do mapa,
 * não ocupa lote e não muda nenhum efeito. O lugar é calculado igual em todos os aparelhos.
 */
export interface TechProp {
  id: string;
  w: number;
  h: number;
  /** Lugar preferido. Ocupado, vale o espaço livre mais perto. */
  at: readonly [number, number];
  /** Lugar guardado (`RESERVED_SITES`) que esta peça pode usar. */
  site?: string;
  /** O que se vê no mapa. */
  text: string;
}

const p = (
  id: string,
  [x, y]: [number, number],
  [w, h]: [number, number],
  text: string,
  site?: string,
): TechProp => ({ id, w, h, at: [x, y], text, ...(site ? { site } : {}) });

export const TECH_PROPS: readonly TechProp[] = [
  p('mecanizacao_agricola', [11, 2], [4, 2], 'Tratores trabalhando no campo.'),
  p('irrigacao', [15, 2], [4, 2], 'O braço de água passa sobre o trigo.'),
  p('agricultura_precisao', [11, 6], [4, 2], 'Drones cuidam da plantação.'),
  p('manejo_florestal', [15, 6], [4, 2], 'Bosque replantado em fileiras.'),
  p('educacao_basica', [21, 16], [2, 1], 'O ônibus escolar parado na porta.'),
  p('formacao_tecnica', [26, 6], [2, 2], 'Oficina dos cursos técnicos.'),
  p('universidades_avancadas', [22, 8], [2, 2], 'O bloco novo do campus.'),
  p('pos_graduacao', [25, 8], [2, 2], 'A torre de pesquisa do campus.'),
  p('rede_eletrica', [37, 6], [2, 2], 'A subestação que leva energia às ruas.'),
  p('energia_renovavel', [31, 2], [5, 2], 'Painéis solares e turbinas de vento.', 'Energia solar'),
  p('hidreletrica', [45, 1], [4, 3], 'A represa com queda d’água.', 'Água e esgoto'),
  p('rede_inteligente', [37, 3], [2, 1], 'Baterias e o painel que mede o consumo.'),
  p('automacao_industrial', [12, 28], [3, 2], 'Braço de robô e esteira na fábrica.'),
  p('logistica_industrial', [11, 25], [3, 2], 'Caminhões no pátio de carga.'),
  p('metalurgia_avancada', [15, 25], [2, 2], 'O forno novo, sempre aceso.'),
  p('industria_integrada', [17, 25], [3, 2], 'Passarela ligando as fábricas.'),
  p('rodovias_modernas', [32, 8], [3, 2], 'Posto na estrada e canteiro no meio das ruas.'),
  p('ferrovias_modernas', [47, 12], [2, 8], 'Os primeiros trilhos e um trem de carga.', 'Estação e porto'),
  p('portos_modernos', [42, 24], [4, 4], 'Guindaste e pátio de contêineres.', 'Estação e porto'),
  p('cidades_inteligentes', [27, 16], [2, 1], 'Painel digital e semáforos nos cruzamentos.'),
  p('saneamento', [41, 4], [4, 3], 'Os tanques que limpam a água.', 'Água e esgoto'),
  p('vacinacao_em_massa', [11, 14], [3, 2], 'Tendas de vacina perto da praça.'),
  p('medicina_avancada', [38, 13], [2, 2], 'Heliponto para as emergências.'),
  p('biotecnologia', [31, 6], [4, 2], 'As estufas do laboratório.', 'Estufas'),
  p('computacao_basica', [24, 16], [1, 1], 'Computador público ao lado da escola.'),
  p('redes_de_dados', [18, 14], [2, 2], 'As antenas da rede de dados.'),
  p('inteligencia_artificial', [36, 8], [2, 2], 'O centro de dados do país.'),
  p('criptografia', [13, 18], [1, 1], 'O cofre digital do Banco Central.'),
  p('comunicacoes_seguras', [37, 31], [2, 2], 'A antena protegida da Defesa.'),
  p('doutrina_defesa', [36, 37], [3, 2], 'O campo de treino da tropa.'),
  p('ciberdefesa', [38, 34], [2, 2], 'A central que protege as redes.'),
  p('logistica_militar', [32, 37], [3, 2], 'Comboio de caminhões e jipe.'),
  p('inteligencia_estrategica', [46, 46], [2, 2], 'O radar girando dia e noite.', 'Turbinas'),
  p('astronomia', [7, 7], [2, 2], 'O observatório do bairro.', 'Observatório'),
  p(
    'satelites',
    [42, 42],
    [2, 2],
    'A antena que fala com os satélites. À noite, um deles passa no céu.',
    'Turbinas',
  ),
  p('lancadores_orbitais', [46, 42], [3, 3], 'O foguete na base de lançamento.', 'Turbinas'),
  p('estacao_orbital', [42, 46], [2, 2], 'A sala de controle. À noite, a estação passa no céu.', 'Turbinas'),
  p('aviacao_civil', [31, 44], [3, 2], 'O hangar da escola de pilotos.'),
  p('carga_aerea', [35, 42], [3, 2], 'Caixas prontas para o próximo avião.'),
  p('aeroporto_internacional', [31, 46], [2, 2], 'O globo com as rotas para outros países.'),
  p('terminal_conteineres', [41, 31], [3, 3], 'O pórtico que empilha contêineres.', 'Estação e porto'),
  p('porto_automatico', [42, 35], [2, 2], 'Carrinhos que levam a carga sem motorista.', 'Estação e porto'),
];
export const techProp = (id: string) => TECH_PROPS.find((t) => t.id === id);

/** Verde solto: some do desenho onde entra a peça de uma pesquisa. */
export const SOFT_KINDS: readonly string[] = ['arvore', 'pinheiro', 'flores'];

export interface TechSpot {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * O lugar de cada peça no mapa de agora. Conta todas, prontas ou não, para uma pesquisa nova nunca empurrar
 * a peça de outra. Sem espaço, a peça não aparece.
 */
export function techSpots(objects: readonly WorldPlacement[]): TechSpot[] {
  const taken = new Set<number>();
  const at = (x: number, y: number) => y * WORLD_SIZE + x;
  for (const o of objects)
    if (!SOFT_KINDS.includes(o.kind)) for (const [x, y] of cellsOf(o)) taken.add(at(x, y));
  const guard = new Map<number, string>();
  for (const s of RESERVED_SITES)
    for (let x = s.x; x < s.x + s.w; x++) for (let y = s.y; y < s.y + s.h; y++) guard.set(at(x, y), s.name);
  const fits = (t: TechProp, x: number, y: number) => {
    if (x < 0 || y < 0 || x + t.w > WORLD_SIZE || y + t.h > WORLD_SIZE) return false;
    for (let i = x; i < x + t.w; i++)
      for (let k = y; k < y + t.h; k++) {
        const g = guard.get(at(i, k));
        if (taken.has(at(i, k)) || (g && g !== t.site)) return false;
      }
    return true;
  };
  const out: TechSpot[] = [];
  for (const t of TECH_PROPS) {
    const [px, py] = t.at;
    let best: [number, number] | null = null;
    // Em volta do lugar preferido, um passo de cada vez.
    for (let r = 0; r < WORLD_SIZE && !best; r++)
      for (let dy = -r; dy <= r && !best; dy++)
        for (let dx = -r; dx <= r; dx += Math.abs(dy) === r || !r ? 1 : 2 * r)
          if (fits(t, px + dx, py + dy)) {
            best = [px + dx, py + dy];
            break;
          }
    if (!best) continue;
    const [x, y] = best;
    for (let i = x; i < x + t.w; i++) for (let k = y; k < y + t.h; k++) taken.add(at(i, k));
    out.push({ id: t.id, x, y, w: t.w, h: t.h });
  }
  return out;
}
