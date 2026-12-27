import { ChevronRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { planMoved } from './net';
import { newsTarget, planNews } from './plan-news';
import { PlanIcon } from './planIcons';
import { navigate } from './router';
import { refreshToday, useToday, type PlanData } from './today';
import { useToast } from './ui';

/** Diz na hora que uma tarefa contou, quanto falta e o que vem depois; tocar leva até lá (doc 50). */
export function PlanNewsWatch() {
  const plan = useToday()?.plan ?? null;
  const toast = useToast();
  const before = useRef<PlanData | null>(null);
  const said = useRef(new Set<string>());

  // Logo depois de gravar algo que pode contar, o plano é lido de novo.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const off = planMoved.on(() => {
      clearTimeout(t);
      t = setTimeout(() => void refreshToday(), 1200);
    });
    return () => {
      off();
      clearTimeout(t);
    };
  }, []);

  useEffect(() => {
    const old = before.current;
    before.current = plan;
    if (!plan) return said.current.clear();
    // Dia novo: as áreas voltam a zero e podem avisar outra vez.
    if (old && plan.daily.done < old.daily.done) said.current.clear();
    const n = planNews(old, plan);
    if (!n || said.current.has(n.id)) return;
    said.current.add(n.id);
    toast(
      <button className="plan-news" onClick={() => navigate(newsTarget(n.route, location.pathname))}>
        <PlanIcon id={n.icon} size={24} />
        <span className="grow">
          <b>{n.title}</b>
          <small>{n.detail}</small>
          <span className="trail" aria-label={`${n.done} de ${n.need}`} role="img">
            {Array.from({ length: n.need }, (_, i) => (
              <i key={i} className={i < n.done ? 'on' : ''} />
            ))}
          </span>
        </span>
        <ChevronRight size={20} />
      </button>,
      'ok',
    );
  }, [plan, toast]);
  return null;
}
