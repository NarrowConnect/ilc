import { useEffect, useSyncExternalStore } from 'react';
import { api } from './api';

/** "Para você hoje": resumo do que pede ação, com os contadores do menu (doc 27). */
export interface TodayItem {
  id: string;
  kind: 'votacao' | 'defesa' | 'missao' | 'homologacao' | 'moderacao' | 'copa' | 'servico';
  title: string;
  detail: string;
  route: string;
  deadline: string | null;
}
export interface TodayData {
  items: TodayItem[];
  badges: { governo: number; conflito: number; cidadao: number };
  notifications: number;
}

let data: TodayData | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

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
