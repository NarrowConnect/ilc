import { formatDemocratas } from '@nd/shared';

export const money = (cents: number, sign = false) => formatDemocratas(cents, { sign });

/** Valor sem o símbolo, para listas (ex.: "+10,00"). */
export function amount(cents: number, dir: 'in' | 'out') {
  const v = (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return dir === 'in' ? `+${v}` : `−${v}`;
}

const TZ = 'America/Sao_Paulo';
export const date = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: TZ });

export function when(iso: string) {
  const d = new Date(iso);
  const day = (x: Date) => x.toLocaleDateString('pt-BR', { timeZone: TZ });
  const hm = d.toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
  const now = new Date();
  const yesterday = new Date(now.getTime() - 86_400_000);
  if (day(d) === day(now)) return `Hoje ${hm}`;
  if (day(d) === day(yesterday)) return `Ontem ${hm}`;
  return `${day(d)} ${hm}`;
}

export const TRAJECTORY_LABEL: Record<string, string> = {
  cidadao: 'Cidadão comum',
  empresario: 'Empresário independente',
  servidor: 'Servidor nacional',
};
export const OCCUPATION: Record<string, string> = {
  cidadao: 'Cidadão',
  empresario: 'Empresário',
  servidor: 'Servidor',
};

/** Tempo curto, no estilo de rede social: agora, 5 min, 3 h, 2 d e, depois de uma semana, a data. */
export function ago(iso: string, now = Date.now()) {
  const min = Math.floor((now - Date.parse(iso)) / 60_000);
  if (min < 1) return 'agora';
  if (min < 60) return `${min} min`;
  if (min < 1440) return `${Math.floor(min / 60)} h`;
  if (min < 7 * 1440) return `${Math.floor(min / 1440)} d`;
  return date(iso);
}

/** Preço por unidade: até três casas (o total de cada operação é que fecha em centavos). */
export const unitPrice = (cents: number) =>
  `Đ ${(cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}`;
/** Dia de jogo (AAAA-MM-DD) como 24/12/2026. */
export const dayText = (day: string) => day.split('-').reverse().join('/');

/** Momento futuro, curto: "hoje, às 18:40", "amanhã, às 9:05", "segunda, às 18:40" ou "12/01, às 18:40". */
export function whenAhead(iso: string, now = Date.now()) {
  const d = new Date(iso);
  const day = (t: number) => new Date(t).toLocaleDateString('pt-BR', { timeZone: TZ });
  const hm = d.toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
  const name =
    day(+d) === day(now)
      ? 'hoje'
      : day(+d) === day(now + 86_400_000)
        ? 'amanhã'
        : +d - now < 6 * 86_400_000
          ? d.toLocaleDateString('pt-BR', { timeZone: TZ, weekday: 'long' }).replace('-feira', '')
          : d.toLocaleDateString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit' });
  return `${name}, às ${hm}`;
}
