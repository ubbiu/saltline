/** Shoreline and river, as drawn on the minimap and modelled in the 3D map. */
export const COAST =
  "M-60-80H260V260H96c-16-22-30-44-34-68-3-20 10-34 6-52-3-14-20-18-30-34C24 84 14 60 18 36 21 14 0-10-60-14z";
export const RIVER = "M70-80C66-40 86-20 78 12C72 38 98 52 92 78C88 100 84 122 62 146";

export type Stop = {
  id: string;
  name: string;
  time: string;
  x: number;
  y: number;
  /** How far above the ground its label floats on the 3D map */
  height: number;
};

/** The night's route. Each stop is a point on the map with the time you reach it. */
export const STOPS: Stop[] = [
  { id: "offshore", name: "Offshore", time: "19:42", x: 16, y: 122, height: 13 },
  { id: "beachfront", name: "Beachfront", time: "20:30", x: 48, y: 104, height: 19 },
  { id: "swamp", name: "Swamp", time: "22:10", x: 40, y: 44, height: 10 },
  { id: "bridge", name: "Bridge", time: "00:30", x: 82, y: 38, height: 20 },
  { id: "downtown", name: "Downtown", time: "02:45", x: 122, y: 78, height: 28 },
  { id: "garage", name: "Garage", time: "04:10", x: 100, y: 122, height: 12 },
  { id: "sunrise", name: "Sunrise", time: "06:02", x: 60, y: 140, height: 12 },
];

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

export const whereNow = () => current;

export function follow(listener: Listener) {
  listeners.add(listener);
  listener(current);
  return () => void listeners.delete(listener);
}
