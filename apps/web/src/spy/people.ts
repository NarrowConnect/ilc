import { useSyncExternalStore } from 'react';

/** Quem esta pessoa silenciou nesta sala, pelo lugar. Fica só neste aparelho. */
let muted: ReadonlySet<number> = new Set();
let room = '';
const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());
export const useMuted = () =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => void subs.delete(f);
    },
    () => muted,
  );
export function toggleMute(seat: number) {
  const next = new Set(muted);
  if (!next.delete(seat)) next.add(seat);
  muted = next;
  tell();
}
const seats = new Map<number, string>();
/** Sala nova, ou outra pessoa no mesmo lugar: o silêncio não passa para quem não tem nada com isso. */
export function syncMuted(code: string, people: { seat: number; nickname: string }[]) {
  const now = new Map(people.map((p) => [p.seat, p.nickname]));
  const keep = room === code ? [...muted].filter((s) => now.get(s) === seats.get(s)) : [];
  room = code;
  seats.clear();
  now.forEach((n, s) => seats.set(s, n));
  if (keep.length === muted.size) return;
  muted = new Set(keep);
  tell();
}
