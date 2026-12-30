import { BadPlay, clampScore, isInt, moveList, pick, roll, type ArcadeGame, type Rand } from './base.js';

/**
 * Contradição (jurista): ler o depoimento, comparar com as provas e tocar na frase que não bate.
 * Cada prova guarda um valor; a frase sobre ela afirma outro valor. Pessoas e lugares são fictícios.
 */
interface Fact {
  /** Valores possíveis. A frase que não bate usa um valor diferente do que está na prova. */
  values: string[];
  /** Título e linhas do papel. */
  proof: (v: string) => [string, string, string];
  says: (v: string) => string;
}
const PLACES = ['na praça', 'na escola', 'no museu', 'no mercado', 'na estação', 'na biblioteca'];
const at = (v: string) => v.replace(/^n([ao]) /, '');
export const CONTRADICAO_FACTS: Record<string, Fact> = {
  onibus: {
    values: ['7h10', '9h40', '12h15', '15h30', '19h55'],
    proof: (v) => ['Bilhete de ônibus', 'Linha 12, chegada', v],
    says: (v) => `Desci do ônibus às ${v}.`,
  },
  recibo: {
    values: ['2 pães', '1 bolo', '3 sucos', '5 laranjas', '1 caderno'],
    proof: (v) => ['Recibo da loja', 'Item vendido', v],
    says: (v) => `Na loja, comprei só ${v}.`,
  },
  valor: {
    values: ['Đ 4', 'Đ 9', 'Đ 15', 'Đ 28', 'Đ 40'],
    proof: (v) => ['Extrato da carteira', 'Pagamento feito', v],
    says: (v) => `Paguei ${v} e guardei o comprovante.`,
  },
  camera: {
    values: PLACES,
    proof: (v) => ['Câmera da rua', 'Pessoa vista às 16h', at(v)],
    says: (v) => `Às 16h eu estava ${v}.`,
  },
  clima: {
    values: ['sol forte', 'chuva', 'neblina', 'vento forte'],
    proof: (v) => ['Boletim do tempo', 'Tarde daquele dia', v],
    says: (v) => `Lembro bem do tempo naquela tarde: ${v}.`,
  },
  veiculo: {
    values: ['bicicleta', 'caminhão', 'moto', 'carro azul', 'carro verde'],
    proof: (v) => ['Foto da vaga', 'Veículo parado', v],
    says: (v) => `O que estava parado na vaga era: ${v}.`,
  },
  portaria: {
    values: ['sozinho', 'em dupla', 'em três', 'em quatro'],
    proof: (v) => ['Livro da portaria', 'Entrada do grupo', v],
    says: (v) =>
      `Entramos no prédio ${v}, pela porta da frente.`.replace(
        'Entramos no prédio sozinho',
        'Entrei no prédio sem mais ninguém',
      ),
  },
  agenda: {
    values: ['segunda', 'terça', 'quarta', 'quinta', 'sexta'],
    proof: (v) => ['Agenda da escola', 'Dia da reunião', v],
    says: (v) => `A reunião foi na ${v}, e eu fui.`,
  },
  luz: {
    values: ['18h', '19h30', '21h', '22h15'],
    proof: (v) => ['Aviso da rede', 'A luz do bairro caiu às', v],
    says: (v) => `A luz da rua apagou às ${v}.`,
  },
  objeto: {
    values: ['guarda-chuva', 'mochila', 'violão', 'chapéu', 'caixa de ferramentas'],
    proof: (v) => ['Achados e perdidos', 'Objeto deixado', v],
    says: (v) => `Esqueci lá uma coisa minha: ${v}.`,
  },
};
const CHAT = [
  'Fiquei ali mais um pouco e fui embora.',
  'Não conheço bem a outra pessoa.',
  'Falei com um vizinho no caminho.',
  'Contei tudo isso para minha família.',
  'Ninguém me avisou do problema.',
  'Só soube do caso no dia seguinte.',
];
const NAMES = ['Lina', 'Caio', 'Nara', 'Ravi', 'Dora', 'Beto', 'Iara', 'Gael', 'Mila', 'Otto'];
export interface ContradicaoCase {
  name: string;
  look: { skin: number; hair: number; style: number; glasses: boolean };
  proofs: { fact: string; value: number }[];
  /** `fact` vazio: frase solta (número em CHAT), sobre a qual não há prova. */
  lines: { fact: string; value: number }[];
  /** Do nível 4 em diante, a resposta pode ser "tudo bate". */
  none?: boolean;
}
export interface ContradicaoPublic {
  cases: ContradicaoCase[];
}
export const contradicaoProof = (p: { fact: string; value: number }) => {
  const f = CONTRADICAO_FACTS[p.fact]!;
  return f.proof(f.values[p.value]!);
};
export const contradicaoLine = (l: { fact: string; value: number }) => {
  const f = CONTRADICAO_FACTS[l.fact];
  return f ? f.says(f.values[l.value]!) : CHAT[l.value]!;
};
/** A frase que não bate com a prova; igual à quantidade de frases quando tudo bate. */
export const contradicaoAnswer = (c: ContradicaoCase) => {
  const i = c.lines.findIndex((l) => c.proofs.some((p) => p.fact === l.fact && p.value !== l.value));
  return i < 0 ? c.lines.length : i;
};

export const CONTRADICAO_CASES = 5;
function draw(r: Rand, level: number, name: string, honest: boolean): ContradicaoCase {
  const ids = Object.keys(CONTRADICAO_FACTS);
  const facts: string[] = [];
  while (facts.length < (level === 5 ? 4 : Math.min(3, level + 1))) {
    const f = pick(r, ids);
    if (!facts.includes(f)) facts.push(f);
  }
  const proofs = facts.map((fact) => ({ fact, value: roll(r, CONTRADICAO_FACTS[fact]!.values.length) }));
  const wrong = honest ? -1 : roll(r, proofs.length);
  const lines = proofs.map((p, i) => {
    const n = CONTRADICAO_FACTS[p.fact]!.values.length;
    return i === wrong ? { fact: p.fact, value: (p.value + 1 + roll(r, n - 1)) % n } : { ...p };
  });
  const chat = roll(r, CHAT.length);
  for (let k = 0; k < (level === 2 || level === 5 ? 1 : 2); k++)
    lines.push({ fact: '', value: (chat + k) % CHAT.length });
  for (let i = lines.length - 1; i > 0; i--) {
    const j = roll(r, i + 1);
    [lines[i], lines[j]] = [lines[j]!, lines[i]!];
  }
  const look = { skin: roll(r, 4), hair: roll(r, 5), style: roll(r, 4), glasses: r() < 0.35 };
  return { name, look, proofs, lines, ...(level > 3 ? { none: true } : {}) };
}

/** Toques: a frase escolhida em cada depoimento; null = não deu tempo. */
export const contradicao: ArcadeGame<ContradicaoPublic, null> = {
  id: 'contradicao',
  title: 'Contradição',
  building: 'tribunal',
  career: 'jurista',
  grade: 1,
  minSeconds: 10,
  maxSeconds: 120,
  setup(r, level) {
    const first = roll(r, NAMES.length);
    // Em cima, um dos cinco depoimentos é todo verdadeiro.
    const honest = level > 3 ? roll(r, CONTRADICAO_CASES) : -1;
    const cases = Array.from({ length: CONTRADICAO_CASES }, (_, i) =>
      draw(r, level, NAMES[(first + i * 3) % NAMES.length]!, i === honest),
    );
    return { pub: { cases }, secret: null };
  },
  replay(pub, _secret, moves) {
    const list = moveList(moves, pub.cases.length);
    if (list.length !== pub.cases.length) throw new BadPlay('faltam respostas');
    let hits = 0;
    pub.cases.forEach((c, i) => {
      if (list[i] === null) return;
      if (!isInt(list[i], 0, c.lines.length - (c.none ? 0 : 1))) throw new BadPlay('frase inválida');
      if (list[i] === contradicaoAnswer(c)) hits++;
    });
    return {
      score: clampScore((hits / pub.cases.length) * 100),
      playMs: 0,
      summary: { hits, total: pub.cases.length },
    };
  },
};
