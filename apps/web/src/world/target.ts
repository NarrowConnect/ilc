import type { CompanyTab } from '../screens/Company';

/** Para onde um atalho do Mundo leva (doc 50). `produzir`: a empresa, ou o terreno de quem não tem empresa. */
export interface Target {
  to: 'terreno' | 'empresa' | 'produzir' | 'pesquisa' | 'obra';
  /** Pesquisa cuja peça a câmera procura (doc 53, etapa 4). */
  tech?: string;
  /** Obra do bairro (doc 57). */
  work?: string;
  companyId?: string;
  tab?: CompanyTab;
}
const TABS: readonly string[] = [
  'producao',
  'mercado',
  'equipe',
  'dinheiro',
  'contas',
] satisfies CompanyTab[];

export function readTarget(hash: string): Target | null {
  const [to, companyId, tab] = hash.replace(/^#/, '').split('/');
  if (to === 'terreno' || to === 'produzir') return { to };
  if (to === 'pesquisa') return companyId ? { to, tech: companyId } : null;
  if (to === 'obra') return companyId ? { to, work: companyId } : null;
  if (to !== 'empresa') return null;
  return {
    to,
    companyId: companyId || undefined,
    tab: tab && TABS.includes(tab) ? (tab as CompanyTab) : undefined,
  };
}
