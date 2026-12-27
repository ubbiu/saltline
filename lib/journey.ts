/** The night's route. Each stop is a point on the map with the time you reach it. */
export const STOPS = [
  { name: "Offshore", time: "19:42", x: 22, y: 118 },
  { name: "Beachfront", time: "20:30", x: 70, y: 104 },
  { name: "Swamp", time: "22:10", x: 40, y: 44 },
  { name: "Bridge", time: "00:30", x: 96, y: 34 },
  { name: "Downtown", time: "02:45", x: 122, y: 78 },
  { name: "Garage", time: "04:10", x: 100, y: 122 },
  { name: "Sunrise", time: "06:02", x: 60, y: 140 },
] as const;

const minutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  // The route runs past midnight.
  return (h < 12 ? h + 24 : h) * 60 + m;
};

export type Place = { position: number; stop: number; clock: string; night: number; x: number; y: number };

/** `position` is a stop number plus how far along the road to the next one: 1.5 is halfway to stop 2. */
export function placeAt(position: number): Place {
  const stop = Math.min(Math.max(Math.floor(position), 0), STOPS.length - 1);
  const from = STOPS[stop];
  const to = STOPS[Math.min(stop + 1, STOPS.length - 1)];
  const t = Math.min(Math.max(position - stop, 0), 1);
  const at = Math.round(minutes(from.time) + (minutes(to.time) - minutes(from.time)) * t);
  const two = (n: number) => String(n).padStart(2, "0");
  return {
    position,
    stop,
    clock: `${two(Math.floor(at / 60) % 24)}:${two(at % 60)}`,
    // 0 at sunset, 1 from about 22:30 to 04:30, back to 0 at sunrise.
    night: Math.min(1, Math.max(0, (at - 1230) / 120), Math.max(0, (1802 - at) / 92)),
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
  };
}

type Listener = (place: Place) => void;
const listeners = new Set<Listener>();
let current = placeAt(0);

/** Sections call this as they scroll. */
export function report(position: number) {
  current = placeAt(position);
  listeners.forEach((l) => l(current));
}

export function follow(listener: Listener) {
  listeners.add(listener);
  listener(current);
  return () => void listeners.delete(listener);
}
