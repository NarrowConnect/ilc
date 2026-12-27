import { goalText, type AchievementView } from '@nd/shared';
import { Medal } from 'lucide-react';
import { api, ApiError } from '../api';
import { useToast } from '../ui';
import { Act, type HintInfo } from '../ui/Hint';
import { MedalIcon } from '../ui/MedalIcon';
import '../ui/skills.css';

/** O que a medalha pede e, se já foi conquistada, a publicação no Feed. */
export function useMedalInfo() {
  const toast = useToast();
  const share = async (m: AchievementView) => {
    try {
      await api('/medals/share', { body: { medal: m.id } });
      toast('Sua medalha está no Feed', 'ok');
      return true;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Não foi possível concluir', 'danger');
      return false;
    }
  };
  return (m: AchievementView): HintInfo => ({
    icon: <MedalIcon id={m.icon} />,
    title: m.name,
    text: m.earned
      ? `${m.description}. Se quiser, mostre no Feed: todos os cidadãos veem a publicação.`
      : `${m.description}.`,
    rows: [{ icon: <Medal />, label: m.earned ? 'Conquistada' : 'Progresso', value: goalText(m) }],
    ...(m.earned ? { action: { label: 'Publicar', run: () => share(m) } } : {}),
  });
}

/** Uma medalha na grade: dourada quando conquistada, com o progresso quando falta. */
export function MedalTile({ m }: { m: AchievementView }) {
  const info = useMedalInfo();
  return (
    <Act className={`medal ${m.earned ? 'on' : ''}`} info={info(m)}>
      <span className="medal-ico">
        <MedalIcon id={m.icon} size={28} />
      </span>
      <span>{m.name}</span>
      {m.earned || m.goal === 1 ? null : <small>{goalText(m)}</small>}
    </Act>
  );
}
