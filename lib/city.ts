import { BufferGeometry, CanvasTexture, Float32BufferAttribute } from "three";
import { COAST, RIVER, STOPS } from "@/lib/journey";
import { dice } from "@/lib/paint";

/**
 * The city as one low-poly model. It stands on the same map as the minimap:
 * x runs east, z runs south, and heights are in the same units.
 */

type P3 = [number, number, number];

const PINK: P3 = [1, 0.27, 0.5];
const GLASS: P3 = [0.31, 0.88, 0.75];
const LAMP: P3 = [1, 0.72, 0.3];
const SALT: P3 = [1, 0.95, 0.9];
const WALL: P3 = [0.2, 0.15, 0.31];

/** Side of the square the ground picture covers, and where it starts. */
export const GROUND = 340;
export const EDGE = -90;

/** Streets run at the same slant as on the minimap. */
const SLANT = 0.38;
const BLOCK = 8;

class Model {
  private pos: number[] = [];
  private norm: number[] = [];
  private tint: number[] = [];
  private look: number[] = [];

  /** Four corners in order. `size` turns windows on: width and height of the wall, and a seed. */
  quad(corners: P3[], normal: P3, tint: P3, glow = 0, size: P3 = [0, 0, 0], foot = 0) {
    const uv = [[0, foot], [size[0], foot], [size[0], foot + size[1]], [0, foot + size[1]]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.pos.push(...corners[i]);
      this.norm.push(...normal);
      this.tint.push(...tint);
      this.look.push(uv[i][0], uv[i][1], size[2], glow);
    }
  }

  box(x: number, z: number, w: number, d: number, h: number, o: { y?: number; turn?: number; tint?: P3; glow?: number; seed?: number } = {}) {
    const { y = 0, turn = 0, tint = WALL, glow = 0, seed = 0 } = o;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const at = (a: number, b: number, up: number): P3 => [x + a * c - b * s, up, z + a * s + b * c];
    const [a, b, top] = [w / 2, d / 2, y + h];
    const sides: [number, number, number, number, number, number][] = [
      [-a, b, a, b, 0, 1],
      [a, b, a, -b, 1, 0],
      [a, -b, -a, -b, 0, -1],
      [-a, -b, -a, b, -1, 0],
    ];
    sides.forEach(([x0, z0, x1, z1, nx, nz], i) =>
      this.quad(
        [at(x0, z0, y), at(x1, z1, y), at(x1, z1, top), at(x0, z0, top)],
        [nx * c - nz * s, 0, nx * s + nz * c],
        tint,
        glow,
        [i % 2 ? d : w, h, seed ? seed + i * 7 : 0],
        y,
      ),
    );
    this.quad([at(-a, -b, top), at(a, -b, top), at(a, b, top), at(-a, b, top)], [0, 1, 0], tint, glow);
  }

  /** A round thing: trunks, treetops, pins. */
  cone(x: number, z: number, y: number, h: number, foot: number, tip: number, tint: P3, glow = 0, sides = 6) {
    for (let i = 0; i < sides; i++) {
      const [p, q] = [i, i + 1].map((k) => (k / sides) * Math.PI * 2);
      const at = (a: number, r: number, up: number): P3 => [x + Math.cos(a) * r, up, z + Math.sin(a) * r];
      const m = (p + q) / 2;
      this.quad(
        [at(p, foot, y), at(q, foot, y), at(q, tip, y + h), at(p, tip, y + h)],
        [Math.cos(m) * 0.8, 0.6, Math.sin(m) * 0.8],
        tint,
        glow,
      );
      if (tip > 0.3) this.quad([at(p, tip, y + h), at(q, tip, y + h), [x, y + h, z], [x, y + h, z]], [0, 1, 0], tint, glow);
    }
  }

  /** A bar between two points: cables, wings, neon tubes. */
  bar(from: P3, to: P3, w: number, h: number, tint: P3, glow = 0) {
    const [dx, dz] = [to[0] - from[0], to[2] - from[2]];
    const flat = Math.hypot(dx, dz);
    // An upright bar has no direction of its own along the ground.
    const [sx, sz] = flat < 0.01 ? [w / 2, 0] : [(-dz / flat) * (w / 2), (dx / flat) * (w / 2)];
    const [ux, uy, uz] = flat < 0.01 ? [0, 0, h / 2] : [0, h / 2, 0];
    const at = (p: P3, side: number, up: number): P3 => [p[0] + sx * side + ux * up, p[1] + uy * up, p[2] + sz * side + uz * up];
    const n = Math.hypot(sx, sz);
    for (const k of [-1, 1]) {
      this.quad([at(from, k, -1), at(to, k, -1), at(to, k, 1), at(from, k, 1)], [(sx * k) / n, 0, (sz * k) / n], tint, glow);
      this.quad([at(from, -1, k), at(to, -1, k), at(to, 1, k), at(from, 1, k)], flat < 0.01 ? [0, 0, k] : [0, k, 0], tint, glow);
    }
  }

  build() {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new Float32BufferAttribute(this.norm, 3));
    g.setAttribute("tint", new Float32BufferAttribute(this.tint, 3));
    g.setAttribute("look", new Float32BufferAttribute(this.look, 4));
    return g;
  }
}

const stop = (id: string) => STOPS.find((s) => s.id === id)!;
const flat = (w: number, h = w) => {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  return { el, c: el.getContext("2d")! };
};

/** Height of the road: it climbs onto the bridge. */
export function roadAt(x: number, z: number) {
  const b = stop("bridge");
  const d = Math.hypot(x - b.x, z - b.y);
  return 0.5 + 3.1 * Math.min(1, Math.max(0, (26 - d) / 10));
}

export function buildCity() {
  const m = new Model();
  const rnd = dice(17);

  // Asking the 2D canvas whether a point is on land, by the water or in the road
  const { c } = flat(1);
  const coast = new Path2D(COAST);
  const river = new Path2D(RIVER);
  const road = new Path2D(`M${STOPS.map((s) => `${s.x} ${s.y}`).join("L")}`);
  const within = (path: Path2D, x: number, z: number, d: number) => {
    c.lineWidth = d * 2;
    return c.isPointInStroke(path, x, z);
  };

  // Blocks everywhere, growing into towers downtown
  const town = stop("downtown");
  const marsh = stop("swamp");
  const lockup = stop("garage");
  const [cos, sin] = [Math.cos(SLANT), Math.sin(SLANT)];
  for (let i = -26; i <= 26; i++) {
    for (let j = -26; j <= 26; j++) {
      const [u, v] = [(i + 0.5) * BLOCK, (j + 0.5) * BLOCK];
      const [x, z] = [80 + u * cos - v * sin, 80 + u * sin + v * cos];
      const far = Math.hypot(x - town.x, z - town.y);
      if (Math.hypot(x - 85, z - 80) > 165 || Math.hypot(x - marsh.x, z - marsh.y) < 36) continue;
      if (Math.hypot(x - lockup.x, z - lockup.y) < 11) continue;
      if (!c.isPointInPath(coast, x, z) || within(coast, x, z, 19) || within(river, x, z, 11) || within(road, x, z, 4.4)) continue;
      const tall = 46 * Math.exp(-((far / 15) ** 2)) * rnd(0.5, 1) + 9 * Math.exp(-((far / 36) ** 2)) * rnd(0.4, 1);
      if (tall < 2 && rnd() < 0.2) continue;
      const h = 2 + rnd(0, 2.2) + tall;
      const w = rnd(4.4, 5.9);
      const d = rnd(4.4, 5.9);
      const k = rnd(0.8, 1.25);
      const tint: P3 = [WALL[0] * k, WALL[1] * k, WALL[2] * k];
      const o = { turn: SLANT, tint, seed: rnd(1, 90) };
      if (h > 17) {
        m.box(x, z, w, d, h * 0.7, o);
        m.box(x, z, w * 0.7, d * 0.7, h * 0.22, { ...o, y: h * 0.7 });
        m.box(x, z, w * 0.36, d * 0.36, h * 0.08, { ...o, y: h * 0.92, seed: 0 });
        if (rnd() > 0.35) {
          const neon = rnd() > 0.5 ? PINK : GLASS;
          const [a, b] = [w / 2 + 0.15, d / 2 + 0.15];
          const [px, pz] = [x - a * cos - b * sin, z - a * sin + b * cos];
          m.bar([px, h * 0.18, pz], [px, h * 0.68, pz], 0.42, 0.42, neon, 1);
        }
        if (h > 34) {
          m.bar([x, h, z], [x, h + 6, z], 0.3, 0.3, WALL);
          m.box(x, z, 0.9, 0.9, 0.9, { y: h + 6, tint: [1, 0.3, 0.35], glow: 1 });
        }
      } else m.box(x, z, w, d, h, o);
    }
  }

  // Beachfront: a row of deco hotels facing the sea, palms on the sand
  const hotels: [number, number, number][] = [[39, 87, 7], [42.5, 95.5, 10], [48.5, 104, 13.5], [55.5, 111.5, 9], [63, 118.5, 7]];
  hotels.forEach(([x, z, h], i) => {
    const turn = 0.85 + i * 0.05 + (i < 2 ? 0.25 : 0);
    const tint: P3 = i % 2 ? [0.42, 0.25, 0.4] : [0.34, 0.24, 0.44];
    const neon = i % 2 ? GLASS : PINK;
    m.box(x, z, 7, 5.6, h, { turn, tint, seed: 11 + i * 9 });
    m.box(x, z, 7.5, 6.1, 0.55, { turn, y: h, tint: neon, glow: 1 });
    m.box(x, z, 7.3, 5.9, 0.32, { turn, y: 2, tint: neon, glow: 1 });
    m.box(x, z, 1.9, 6.4, h + 3, { turn, tint: [0.5, 0.32, 0.47] });
    m.box(x, z, 2, 0.6, 1.4, { turn, y: h + 3, tint: LAMP, glow: 1 });
  });
  for (const [x, z] of [[27.5, 79], [31, 86], [34.5, 93], [37, 99], [42.5, 106], [47.5, 113], [55, 118.5], [62, 125]]) {
    m.cone(x, z, 0, 5.4, 0.35, 0.22, [0.17, 0.11, 0.2], 0, 4);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + x;
      m.bar([x, 5.5, z], [x + Math.cos(a) * 2.5, 4.4, z + Math.sin(a) * 2.5], 0.7, 0.2, [0.1, 0.13, 0.2]);
    }
  }

  // Swamp: dark trees, the guide's hut, the radio mast
  for (let i = 0; i < 70; i++) {
    const a = rnd(0, 6.28);
    const r = rnd(8, 33);
    const [x, z] = [marsh.x + Math.cos(a) * r, marsh.y + Math.sin(a) * r];
    if (!c.isPointInPath(coast, x, z) || within(coast, x, z, 3) || within(river, x, z, 8) || within(road, x, z, 3)) continue;
    const h = rnd(3.5, 7.5);
    const k = rnd(0.75, 1.2);
    m.cone(x, z, 0, h * 0.5, 0.5, 0.3, [0.1, 0.07, 0.14], 0, 4);
    m.cone(x, z, h * 0.3, h * 0.75, h * 0.32, 0.1, [0.13 * k, 0.15 * k, 0.25 * k], 0, 5);
  }
  const hut: P3 = [0.24, 0.16, 0.26];
  m.box(37, 40, 5.4, 4.2, 3, { y: 1.4, tint: hut, turn: 0.2 });
  m.box(37, 40, 6.6, 5.4, 0.5, { y: 4.4, tint: [0.16, 0.11, 0.2], turn: 0.2 });
  m.box(37, 40, 2, 4.5, 1.6, { y: 2, tint: LAMP, glow: 1, turn: 0.2 });
  for (const s of [-2.2, 2.2]) m.bar([37 + s, 0, 41], [37 + s, 1.5, 41], 0.4, 0.4, hut);
  for (const [dx, dz] of [[-1.3, -0.8], [1.3, -0.8], [0, 1.4]]) m.bar([54 + dx, 0, 27 + dz], [54, 17, 27], 0.3, 0.3, [0.3, 0.2, 0.38]);
  m.box(54, 27, 1.1, 1.1, 1.1, { y: 17, tint: [1, 0.3, 0.35], glow: 1 });

  // Bridge: along the road from the swamp, with two neon towers
  const b = stop("bridge");
  const long = Math.hypot(b.x - marsh.x, b.y - marsh.y);
  const [ex, ez] = [(b.x - marsh.x) / long, (b.y - marsh.y) / long];
  const on = (along: number, side: number, y: number): P3 => [b.x + ex * along - ez * side, y, b.y + ez * along + ex * side];
  const steel: P3 = [0.27, 0.17, 0.36];
  m.bar(on(-20, 0, 2.7), on(20, 0, 2.7), 5.4, 0.9, steel);
  for (const side of [-2.8, 2.8]) {
    m.bar(on(-20, side, 3.3), on(20, side, 3.3), 0.3, 0.35, GLASS, 1);
    for (const t of [-9, 9]) {
      m.bar(on(t, side, 0), on(t, side, 16), 1.2, 1.2, steel);
      m.bar(on(t, side * 1.24, 4), on(t, side * 1.24, 15.6), 0.35, 0.35, PINK, 1);
    }
    const sag = (t: number) => (Math.abs(t) > 9 ? 15.6 - (Math.abs(t) - 9) * 1.12 : 5.2 + ((t / 9) ** 2) * 10.4);
    for (let t = -20; t < 20; t += 2) {
      m.bar(on(t, side, sag(t)), on(t + 2, side, sag(t + 2)), 0.28, 0.28, [0.78, 0.6, 0.62], 0.7);
      m.bar(on(t, side, 3.2), on(t, side, sag(t)), 0.1, 0.1, [0.5, 0.36, 0.5]);
    }
  }
  for (const t of [-9, 9]) for (const y of [11, 15.8]) m.bar(on(t, -2.8, y), on(t, 2.8, y), 0.9, 0.9, y > 12 ? PINK : steel, y > 12 ? 1 : 0);

  // Garage: a long low roof, the door part open and the light on
  const shed = (a: number, b: number): [number, number] => [lockup.x + a * cos - b * sin, lockup.y + a * sin + b * cos];
  m.box(...shed(0, 0), 13, 9, 5.4, { turn: SLANT, tint: [0.27, 0.19, 0.36] });
  m.box(...shed(0, 0), 13.6, 9.6, 0.6, { y: 5.4, turn: SLANT, tint: [0.34, 0.22, 0.42] });
  m.box(...shed(-1.5, 4.55), 7.6, 0.3, 3.4, { turn: SLANT, tint: LAMP, glow: 1 });
  m.box(...shed(-1.5, 4.7), 7.6, 0.3, 1.5, { y: 2, turn: SLANT, tint: [0.2, 0.14, 0.28] });
  m.box(...shed(-1.5, 4.8), 8.6, 0.3, 0.45, { y: 4.1, turn: SLANT, tint: PINK, glow: 1 });
  m.box(...shed(4.4, 4.6), 0.5, 0.4, 4.6, { turn: SLANT, tint: GLASS, glow: 1 });

  // Sunrise: half a sun on the causeway
  const last = stop("sunrise");
  for (let i = 0; i < 14; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / 14) * Math.PI);
    const on = (r: number, t: number): P3 => [last.x + Math.cos(t) * r, 0.6 + Math.sin(t) * r, last.y];
    m.quad([on(0, a), on(5, a), on(5, b), on(0, b)], [0, 0, 1], LAMP, 1);
    m.quad([on(5.8, a), on(6.5, a), on(6.5, b), on(5.8, b)], [0, 0, 1], PINK, 1);
  }

  // Offshore: the plane you came in over the water on
  const sea = stop("offshore");
  const fly = (f: number, s: number, y: number): P3 => [sea.x + f * 0.88 - s * -0.47, 7 + y, sea.y - f * 0.47 + s * 0.88];
  m.bar(fly(-5, 0, 0), fly(4.4, 0, 0), 1.7, 1.7, [0.62, 0.45, 0.55]);
  m.bar(fly(1.2, -7, 0.9), fly(1.2, 7, 0.9), 2.4, 0.4, [0.7, 0.5, 0.58]);
  m.bar(fly(-4.4, -2.5, 0.4), fly(-4.4, 2.5, 0.4), 1.2, 0.3, [0.62, 0.45, 0.55]);
  m.bar(fly(-4.8, 0, 0.6), fly(-4.8, 0, 3), 0.9, 0.4, PINK, 1);
  m.bar(fly(0.4, 0, 1), fly(3, 0, 1), 1.2, 0.7, LAMP, 1);
  m.bar(fly(1.2, -7.3, 0.9), fly(1.2, -6.6, 0.9), 0.8, 0.8, [1, 0.3, 0.35], 1);
  m.bar(fly(1.2, 6.6, 0.9), fly(1.2, 7.3, 0.9), 0.8, 0.8, GLASS, 1);

  return m.build();
}

/** The pin over where you are, with its point at the origin. */
export function buildPin() {
  const m = new Model();
  m.cone(0, 0, 0, 5, 0, 2.3, LAMP, 0.85, 4);
  m.cone(0, 0, 5, 1.6, 2.3, 0, SALT, 0.9, 4);
  return m.build();
}

/** The road as a flat ribbon, up to the last stop that can be visited. */
export function buildRoute(count: number) {
  const pos: number[] = [];
  const run: number[] = [];
  const HALF = 2.4;
  let along = 0;
  for (let i = 1; i < count; i++) {
    const [a, b] = [STOPS[i - 1], STOPS[i]];
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    const [ex, ez] = [(b.x - a.x) / long, (b.y - a.y) / long];
    const steps = Math.ceil(long / 2);
    const edge = (t: number, side: number) => {
      const [x, z] = [a.x + ex * long * t, a.y + ez * long * t];
      pos.push(x - ez * side * HALF, roadAt(x, z), z + ex * side * HALF);
      run.push(along + long * t, side);
    };
    for (let k = 0; k < steps; k++) {
      const [t, u] = [k / steps, (k + 1) / steps];
      for (const [q, s] of [[t, -1], [u, -1], [u, 1], [t, -1], [u, 1], [t, 1]]) edge(q, s);
    }
    along += long;
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("run", new Float32BufferAttribute(run, 2));
  return g;
}

/** Land, streets, river and the light they give off, seen from straight above. */
export function paintGround(size: number) {
  const coast = new Path2D(COAST);
  const river = new Path2D(RIVER);
  const setUp = (px: number) => {
    const { el, c } = flat(px);
    c.scale(px / GROUND, px / GROUND);
    c.translate(-EDGE, -EDGE);
    c.lineJoin = c.lineCap = "round";
    return { el, c };
  };
  const { el, c } = setUp(size);
  const line = (path: Path2D, width: number, colour: string) => {
    c.lineWidth = width;
    c.strokeStyle = colour;
    c.stroke(path);
  };
  const glow = (x: number, z: number, r: number, rgb: string, a: number) => {
    const g = c.createRadialGradient(x, z, 0, x, z, r);
    g.addColorStop(0, `rgb(${rgb} / ${a})`);
    g.addColorStop(0.45, `rgb(${rgb} / ${a * 0.42})`);
    g.addColorStop(1, `rgb(${rgb} / 0)`);
    c.fillStyle = g;
    c.fillRect(x - r, z - r, r * 2, r * 2);
  };

  c.fillStyle = "#191b38";
  c.fillRect(EDGE, EDGE, GROUND, GROUND);
  for (let w = 44; w > 2; w -= 1.5) line(coast, w, "rgb(130 88 132 / 0.024)");
  c.save();
  c.clip(coast);
  c.fillStyle = "#231a37";
  c.fillRect(EDGE, EDGE, GROUND, GROUND);

  // Streets between the blocks, with a lit avenue every fourth
  c.save();
  c.translate(80, 80);
  c.rotate(SLANT);
  for (let i = -26; i <= 26; i++) {
    const avenue = i % 4 === 0;
    const street = new Path2D(`M${i * BLOCK} -210V210M-210 ${i * BLOCK}H210`);
    line(street, avenue ? 1.5 : 0.9, avenue ? "#5b3f63" : "#3a2b50");
    if (avenue) line(street, 0.35, "rgb(255 184 77 / 0.75)");
  }
  c.restore();

  // Wet ground round the swamp
  const { x: mx, y: my } = stop("swamp");
  const bog = c.createRadialGradient(mx, my, 24, mx, my, 40);
  bog.addColorStop(0, "#1a1730");
  bog.addColorStop(1, "rgb(26 23 48 / 0)");
  c.fillStyle = bog;
  c.fillRect(mx - 42, my - 42, 84, 84);
  const rnd = dice(8);
  for (let i = 0; i < 22; i++) {
    c.beginPath();
    c.ellipse(mx + rnd(-26, 28), my + rnd(-28, 28), rnd(3, 8), rnd(1.4, 3.4), rnd(-0.4, 0.4), 0, 7);
    c.fillStyle = "#2a3157";
    c.fill();
    c.strokeStyle = "rgb(79 224 192 / 0.28)";
    c.lineWidth = 0.35;
    c.stroke();
  }

  line(coast, 15, "#4c3550");
  line(coast, 10, "#84596a");
  line(river, 13.5, "#6b4a68");
  line(river, 12, "#1f2146");
  c.restore();

  // The shoreline catches the light, except where the river runs out
  const shore = setUp(size);
  shore.c.lineWidth = 0.9;
  shore.c.strokeStyle = "#ffc9a3";
  shore.c.stroke(coast);
  shore.c.globalCompositeOperation = "destination-out";
  shore.c.lineWidth = 13;
  shore.c.stroke(river);
  c.drawImage(shore.el, EDGE, EDGE, GROUND, GROUND);

  c.globalCompositeOperation = "lighter";
  const at = (id: string) => [stop(id).x, stop(id).y] as const;
  glow(...at("downtown"), 48, "255 77 134", 0.5);
  glow(...at("beachfront"), 34, "255 122 107", 0.5);
  glow(...at("bridge"), 26, "255 77 134", 0.34);
  glow(...at("swamp"), 30, "79 224 192", 0.16);

  const mask = setUp(512);
  mask.c.fillStyle = "#fff";
  mask.c.fillRect(EDGE, EDGE, GROUND, GROUND);
  mask.c.fillStyle = "#000";
  mask.c.fill(coast);
  mask.c.strokeStyle = "#fff";
  mask.c.lineWidth = 11;
  mask.c.stroke(river);

  return [el, mask.el].map((canvas) => {
    const t = new CanvasTexture(canvas);
    t.flipY = false;
    t.anisotropy = 8;
    return t;
  });
}

const COMMON = `
uniform float time;
uniform vec3 focus;
varying vec3 at;
const vec3 MIST = vec3(.092, .078, .160);
/* The place being pointed at stands out from the rest, and the edges sink into the night. */
vec3 finish(vec3 c) {
  float near = smoothstep(34., 12., distance(at.xz, focus.xy));
  c *= mix(1., mix(.62, 1.22, near), focus.z);
  return mix(c, MIST, smoothstep(72., 150., distance(at.xz, vec2(82., 76.))));
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
`;

const PLACE = `at = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.);`;

export const CITY = {
  vertexShader: `
attribute vec3 tint;
attribute vec4 look;
varying vec3 at, colour, facing;
varying vec4 wall;
void main() { colour = tint; wall = look; facing = normal; ${PLACE} }`,
  fragmentShader: `${COMMON}
varying vec3 colour, facing;
varying vec4 wall;
void main() {
  vec3 n = normalize(facing);
  float moon = max(0., dot(n, normalize(vec3(-.55, .62, .35))));
  vec3 c = colour * (.42 + .95 * moon);
  /* Street light creeping up the walls */
  c += vec3(.42, .16, .24) * exp(-max(at.y, 0.) * .30) * .42 * (1. - abs(n.y));
  if (wall.z > 0.) {
    vec2 g = wall.xy / vec2(1.15, 1.55), id = floor(g), f = abs(fract(g) - .5), soft = fwidth(g);
    float pane = smoothstep(.31 + soft.x, .31 - soft.x, f.x) * smoothstep(.29 + soft.y, .29 - soft.y, f.y);
    float r = hash(id + floor(wall.z));
    vec3 lamp = mix(vec3(1., .72, .32), vec3(1., .55, .42), step(.75, r));
    lamp = mix(lamp, vec3(.55, .86, .92), step(.93, r));
    c = mix(c, lamp * (.72 + .4 * hash(id * 1.7 + wall.z)), pane * step(.50, r));
  }
  c = mix(c, colour, wall.w);
  gl_FragColor = vec4(finish(c), 1.);
}`,
};

export const LAND = {
  vertexShader: `varying vec3 at; void main() { ${PLACE} }`,
  fragmentShader: `${COMMON}
uniform sampler2D art, water;
uniform vec2 here;
void main() {
  vec2 uv = (at.xz - ${EDGE.toFixed(1)}) / ${GROUND.toFixed(1)};
  vec3 c = texture2D(art, uv).rgb;
  float wet = texture2D(water, uv).r;
  float swell = noise(at.xz * vec2(.16, .55) + vec2(time * .22, time * .1)) * noise(at.xz * vec2(.34, 1.3) - vec2(time * .3, 0.));
  c += wet * smoothstep(.34, .70, swell) * vec3(.42, .34, .52) * .42;
  /* Moonlight on the open sea */
  c += wet * smoothstep(.26, .55, swell) * vec3(.9, .75, .7) * .42 * exp(-pow((at.x + 12. - at.z * .1) / 13., 2.));
  float d = distance(at.xz, focus.xy);
  c += vec3(.31, .88, .75) * focus.z * (smoothstep(.9, .0, abs(d - 15.)) * .8 + .10 * smoothstep(15., 4., d));
  float t = fract(time * .45), r = distance(at.xz, here);
  c += vec3(1., .72, .30) * smoothstep(.9, 0., abs(r - 2. - t * 9.)) * (1. - t);
  gl_FragColor = vec4(finish(c), 1.);
}`,
};

export const ROUTE = {
  vertexShader: `attribute vec2 run; varying vec2 path; varying vec3 at; void main() { path = run; ${PLACE} }`,
  fragmentShader: `${COMMON}
varying vec2 path;
void main() {
  float dash = fract(path.x / 5. - time * .55), soft = fwidth(path.x) / 5.;
  float core = smoothstep(.30, .18, abs(path.y)) * smoothstep(0., soft + .04, dash) * smoothstep(.64 + soft, .60, dash);
  vec3 c = finish(vec3(1., .48, .42)) * core * 1.25 + vec3(1., .40, .38) * .22 * pow(1. - abs(path.y), 2.) * smoothstep(120., 80., distance(at.xz, vec2(82., 76.)));
  gl_FragColor = vec4(c, 1.);
}`,
};
