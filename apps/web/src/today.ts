import { useEffect, useSyncExternalStore } from 'react';
import { api } from './api';

/** "Para você hoje": resumo do que pede ação, com os contadores do menu (doc 27). */
export interface TodayItem {
  id: string;
  kind:
    | 'votacao'
    | 'defesa'
    | 'missao'
    | 'promocao'
    | 'homologacao'
    | 'moderacao'
    | 'copa'
    | 'servico'
    | 'esquadrao'
    | 'evento'
    | 'empresa'
    | 'bairro'
    | 'ocorrencia'
    | 'navio'
    | 'aviao';
  title: string;
  detail: string;
  route: string;
  deadline: string | null;
}
interface PlanItem {
  id: string;
  icon: string;
  title: string;
  description: string;
  route: string;
  done: boolean;
  /** Áreas do dia: o que fazer, em poucas palavras. */
  short?: string;
  /** Áreas do dia: por que ainda não dá para fazer. */
  locked?: string | null;
}
/** Plano do dia, primeiros passos e próximo passo (doc 34). */
export interface PlanData {
  next: { icon: string; title: string; detail: string; label: string; route: string };
  daily: { areas: PlanItem[]; done: number; need: number; units: number; claimed: boolean };
  journey: { steps: PlanItem[]; units: number; complete: boolean; claimed: boolean };
  wins: { id: string; icon: string; title: string; detail: string; route: string }[];
}
export interface TodayData {
  plan: PlanData;
  items: TodayItem[];
  badges: { governo: number; conflito: number; cidadao: number };
  notifications: number;
  /** Obra do bairro que aceita ajuda agora; a API antiga não manda. */
  site?: { name: string; done: number; need: number; day: 'usado' | 'pronto' | 'sem_missao' } | null;
  /** Partes do jogo que a administração já abriu; a API antiga não manda. */
  open?: string[];
}

let data: TodayData | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Outra conta neste aparelho começa sem o retrato da anterior. */
export function resetToday() {
  data = null;
  emit();
}

export async function refreshToday() {
  try {
    data = await api<TodayData>('/today');
    emit();
  } catch {
    /* sem rede: mantém o último retrato */
  }
}

/** Mantém o retrato atualizado (a cada 60 s e ao mudar de tela). */
export function useToday(path?: string): TodayData | null {
  useEffect(() => {
    void refreshToday();
  }, [path]);
  useEffect(() => {
    const t = setInterval(() => void refreshToday(), 60_000);
    return () => clearInterval(t);
  }, []);
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => data,
  );
}
