import { useEffect, useState } from 'react';
import { NewsSheet, useNews } from './News';
import { PlanIcon } from './planIcons';
import { navigate } from './router';
import { useToday } from './today';
import { Button, Sheet } from './ui';
import { buzz, play, useHymnCut } from './sound';
import { celebrate } from './ui/celebrate';

const KEY = 'nd.wins';
const read = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
};
/** Marca uma conquista como já comemorada (ex.: a promoção que o Conflito mostrou na hora). */
export function markWin(id: string) {
  try {
    // As conquistas só ficam 3 dias no servidor: guardar as últimas basta.
    localStorage.setItem(KEY, JSON.stringify([...read().filter((x) => x !== id), id].slice(-30)));
  } catch {
    /* sem armazenamento: a comemoração pode repetir */
  }
}

/** Telas onde a comemoração pode aparecer sem interromper um jogo ou o mapa. */
const CALM = ['/', '/plano', '/cidadao', '/carreiras', '/carteira', '/governo'];

/** Comemora, uma por vez, o que terminou enquanto a pessoa estava fora: obra pronta, patente nova. */
export function Wins({ path }: { path: string }) {
  const [news, closeNews] = useNews(CALM.includes(path));
  // Uma janela por vez: primeiro as novidades, depois a comemoração.
  return news.length ? <NewsSheet items={news} onClose={closeNews} /> : <Win path={path} />;
}

function Win({ path }: { path: string }) {
  const today = useToday();
  const [, bump] = useState(0);
  const seen = read();
  const win = CALM.includes(path) ? today?.plan.wins.find((w) => !seen.includes(w.id)) : undefined;
  const won = win?.id;
  const rank = !!won?.startsWith('patente:');
  useHymnCut(rank);
  useEffect(() => {
    if (!won) return;
    if (!won.startsWith('patente:')) play('conquista');
    buzz([20, 60, 40]);
    celebrate();
  }, [won]);
  if (!win) return null;
  const close = () => {
    markWin(win.id);
    bump((n) => n + 1);
  };
  return (
    <Sheet open onClose={close}>
      <div className="hint">
        <span className="hint-ico won">
          <PlanIcon id={win.icon} />
        </span>
        <h2>{win.title}</h2>
        <p>{win.detail}</p>
        <div className="hint-btns">
          <Button variant="ghost" onClick={close}>
            Continuar
          </Button>
          <Button
            onClick={() => {
              close();
              navigate(win.route);
            }}
          >
            Ver
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
