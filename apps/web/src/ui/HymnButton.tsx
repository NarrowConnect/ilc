import { Music, VolumeX } from 'lucide-react';
import { setPrefs, usePrefs, wakeSound } from '../sound';

/** Liga e desliga só o hino, na tela onde ele toca. A escolha é a mesma do Perfil. */
export function HymnButton() {
  const p = usePrefs();
  const on = p.on && p.music;
  return (
    <button
      type="button"
      className="iconbtn"
      aria-label={on ? 'Desligar o hino' : 'Ligar o hino'}
      onClick={() => {
        setPrefs(on ? { music: false } : { on: true, music: true });
        wakeSound();
      }}
    >
      {on ? <Music size={22} /> : <VolumeX size={22} />}
    </button>
  );
}
