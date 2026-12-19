/** SNPP (doc 23): categorias de proposta e matérias reservadas ao Alto Comando. */
export const SNPP_CATEGORIES = [
  { id: 'pesquisa', label: 'Pesquisa e tecnologia', reserved: false },
  { id: 'infraestrutura', label: 'Infraestrutura', reserved: false },
  { id: 'economia', label: 'Economia', reserved: false },
  { id: 'social', label: 'Saúde, educação e social', reserved: false },
  { id: 'defesa', label: 'Defesa nacional', reserved: true },
  { id: 'estrategia', label: 'Direção estratégica', reserved: true },
  { id: 'nomeacoes', label: 'Nomeações ministeriais', reserved: true },
  { id: 'sucessao', label: 'Sucessão do Líder Supremo', reserved: true },
] as const;
export type SnppCategory = (typeof SNPP_CATEGORIES)[number]['id'];
export const SNPP_CATEGORY_IDS = SNPP_CATEGORIES.map((c) => c.id) as [SnppCategory, ...SnppCategory[]];
export const snppReserved = (id: string) => SNPP_CATEGORIES.some((c) => c.id === id && c.reserved);
export const SNPP_CHOICES = ['sim', 'nao', 'branco'] as const;
export type SnppChoice = (typeof SNPP_CHOICES)[number];
