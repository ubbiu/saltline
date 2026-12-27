import { KIT, NIGHT, dice, pause, sheet, skyPhoto } from "@/lib/paint";
import { createScene } from "@/lib/shader";

/**
 * Downtown is built from flat layers standing at real distances, in metres: far towers, a
 * middle row, the street front and palms close by. Moving sideways slides them apart.
 */

/** Matches path() in the shader: glide in along the street, then drift on and up. */
const along = (p: number) => -26 * Math.max(0, 1 - p / 0.2) ** 2 + 5 * Math.max(0, p - 0.2);
const eye = (p: number) => 1.7 + 2.5 * Math.max(0, p - 0.2);

const HORIZON = 0.72;
const LENS = 0.9;
const FRONT = 45;

/** Where a point on the street front lands in the picture, in percent. */
export const onStreet =
  (x: number, y: number) =>
  (p: number): [number, number] => [
    50 + (((x - along(p)) * LENS) / FRONT) * (48 / 85) * 100,
    (HORIZON - ((y - eye(p)) * LENS) / FRONT) * 100,
  ];

const FRAGMENT = `
uniform sampler2D far, middle, front, palm;
${KIT}
${NIGHT}
const float HORIZON = ${HORIZON.toFixed(2)};
const float LENS = ${LENS.toFixed(1)};
const float FRONT = ${FRONT.toFixed(1)};
const vec3 MIST = vec3(.25, .27, .46);

float cam, eye, px, lights;

void path() {
  float a = max(0., 1. - push / .2);
  cam = -26. * a * a + 5. * max(0., push - .2) + fog * (push < .5 ? -20. : 16.) + look.x * .5;
  eye = 1.7 + 2.5 * max(0., push - .2);
  /* Windows come on across the city, then go out until one is left */
  lights = .05 + .81 * smoothstep(-.02, .5, push) * (1. - smoothstep(.76, .97, push));
}

/* Red is the wall, green says how early each window comes on, blue is neon */
vec3 wall(vec3 c, vec3 s, vec2 at, vec3 stone, float haze, float tint) {
  vec3 glow = mix(MIST, vec3(.44, .25, .42), .55);
  c = mix(c, mix(stone * (.45 + 1.1 * s.r), glow, haze), smoothstep(.04, .22, s.r));
  float on = smoothstep(1. - lights, 1.03 - lights, s.g);
  float mood = noise(at * tint);
  vec3 lamp = mix(mix(LAMP, vec3(1., .60, .42), smoothstep(.35, .7, mood)), vec3(.62, .88, .92), smoothstep(.72, .80, mood));
  c = mix(c, lamp * (.62 + .38 * s.g), on * (1. - haze * .45));
  vec3 neon = mix(PINK, GLASS, smoothstep(.46, .54, noise(vec2(at.x * tint * .6 + 3., 2.))));
  return c + neon * s.b * (1. - haze * .5);
}

/* The city from back to front. With m = -1 it hangs upside down in the wet street. */
vec3 town(vec3 c, vec2 v, float m) {
  vec2 p = vec2(v.x * 420. / LENS + cam, (v.y * 420. / LENS + eye) * m);
  if (p.y > 0. && p.y < 330.) c = wall(c, texture2D(far, vec2(p.x / 960. + .5, 1. - p.y / 330.)).rgb, p, vec3(.15, .11, .22), .62, .03);

  p = vec2(v.x * 150. / LENS + cam, (v.y * 150. / LENS + eye) * m);
  if (p.y > 0. && p.y < 122.) c = wall(c, texture2D(middle, vec2((p.x + 205.) / 372., 1. - p.y / 122.)).rgb, p, vec3(.14, .10, .21), .34, .08);
  c = mix(c, vec3(.42, .25, .42), .34 * exp(-max(p.y, 0.) * .055));

  p = vec2(v.x * FRONT / LENS + cam, (v.y * FRONT / LENS + eye) * m);
  if (p.y < 0. || p.y > 52.) return c;
  vec3 s = texture2D(front, vec2((p.x + 98.) / 156., 1. - p.y / 52.)).rgb;
  float e = FRONT / LENS * px;
  float wallAt = smoothstep(.04, .22, s.r);
  c = mix(c, vec3(.115, .085, .175) * (.40 + 1.1 * s.r) + CORAL * .10 * exp(-p.y * .20), wallAt);
  float on = smoothstep(1. - lights, 1.03 - lights, s.g);
  float mood = hash(floor(vec2(p.x / 6.3, p.y / 3.1)));
  c = mix(c, mix(LAMP, vec3(1., .62, .46), mood) * (.60 + .40 * s.g), on * .96);
  c += (p.x < 2. ? PINK : GLASS) * s.b * 1.2;

  /* The diner spills onto the pavement */
  vec2 q = (p - vec2(-26., 2.6)) / vec2(11., 3.2);
  c += LAMP * .26 * exp(-dot(q, q) * 1.3);

  /* The elevator, up and down all night with nobody in it */
  float lift = 2.2 + 21. * (.5 - .5 * cos(time * .22));
  vec2 b = abs(p - vec2(6.8, lift));
  float cab = edge(1.15 - b.x, e) * edge(1.45 - b.y, e);
  c = mix(c, vec3(1., .90, .70) * (.82 + .18 * step(.08, abs(p.x - 6.8))), cab);
  c += LAMP * .34 * exp(-length(max(b - vec2(1.1, 1.4), 0.)) * .8) * (1. - cab);

  /* The one that stays lit, and whoever is in it */
  vec2 w = p - vec2(19.3, 23.6);
  float pane = edge(1.15 - abs(w.x), e) * edge(1.25 - abs(w.y), e);
  float body = edge(.26 - length((w - vec2(.1, .25)) * vec2(1.1, 1.)), e);
  body = max(body, edge(.46 - abs(w.x - .1) - max(0., w.y + .25) * .8, e) * step(w.y, -.02));
  float wave_ = .28 * sin(time * 3.2) * smoothstep(.80, .9, push);
  vec2 hand = w - vec2(.48, -.12);
  body = max(body, edge(.085 - abs(hand.x - hand.y * (.45 + wave_)), e) * step(0., hand.y) * step(hand.y, .75));
  float last = smoothstep(.70, .95, push);
  c = mix(c, mix(vec3(1., .84, .52) * (1. + .25 * last), vec3(.16, .08, .10), body), pane * smoothstep(-.05, .1, push));
  c += LAMP * (.12 + .42 * last) * exp(-length(max(abs(w) - vec2(1.1, 1.2), 0.)) * .75) * (1. - pane);

  /* Street lamps */
  float post = mod(p.x + 3., 22.) - 11.;
  float d = length(vec2(post, p.y - 5.6));
  c = mix(c, INK, wire(abs(post), .06, e) * step(p.y, 5.5));
  return c + LAMP * (exp(-d * d * 22.) * 1.5 + .36 * exp(-d * 1.15));
}

/* Traffic going past, side on */
vec3 car(vec3 c, vec2 v, float z, float x, float way, float wet) {
  float k = z / LENS, e = k * px;
  vec2 q = vec2((v.x * k - x) * way, v.y * k + eye);
  if (abs(q.x) > 14. || q.y > 4. || q.y < -7.) return c;
  float mass = edge(2.15 - abs(q.x), e) * edge(.36 - abs(q.y - .66), e);
  mass = max(mass, edge(1.15 - abs(q.x + .2) - max(0., q.y - .95) * .9, e) * edge(.32 - abs(q.y - 1.2), e));
  mass = max(mass, edge(.33 - length(vec2(abs(q.x) - 1.3, q.y - .33)), e));
  c = mix(c, vec3(.036, .030, .066), mass);
  float glass = edge(.88 - abs(q.x + .2) - max(0., q.y - .95) * .9, e) * edge(.17 - abs(q.y - 1.2), e) * step(.05, abs(q.x + .2));
  c = mix(c, vec3(.17, .13, .24), glass);
  float a = length(q - vec2(2.12, .72)), b = length(q - vec2(-2.12, .76));
  vec3 white = vec3(1., .88, .68), red = vec3(1., .16, .20);
  float ahead = q.x - 2.1;
  c += white * (exp(-a * a * 40.) * 1.8 + .5 * exp(-a * 2.2));
  if (ahead > 0.) c += white * .34 * exp(-ahead * .28) * exp(-pow((q.y - .62 + ahead * .03) / (.14 + ahead * .10), 2.));
  c += red * (exp(-b * b * 40.) * 1.5 + .42 * exp(-b * 2.2));
  if (q.y < 0.) c += wet * exp(q.y * .8) * (white * .5 * exp(-pow(q.x - 2.4, 2.) * 1.6) + red * .5 * exp(-pow(q.x + 2.2, 2.) * 2.5));
  return c;
}

void main() {
  vec2 uv = picture();
  vec2 v = vec2((uv.x - .5) * WIDE, HORIZON - uv.y);
  px = 1. / size.y;
  path();
  vec2 moon = vec2(-.19, .585);
  vec3 c = nightSky(v, HORIZON, moon);
  c += mix(CORAL, PINK, .55) * .42 * exp(-max(v.y, 0.) * 4.2);

  float ground = -eye * LENS / FRONT;
  float wet = 0.;
  if (v.y > ground) {
    c = town(c, v, 1.);
  } else {
    float z = eye * LENS / -v.y, x = v.x * z / LENS + cam, e = z / LENS * px;
    /* How much ground one pixel covers going away from you */
    float ez = z / -v.y * px;
    float road = step(z, 38.);
    float pool = smoothstep(.30, .70, drift(vec2(x * .16, z * .42)));
    wet = road * (.5 + .5 * pool) + (1. - road) * .4;
    vec3 tar = mix(vec3(.090, .072, .130), vec3(.046, .041, .080), road);
    tar += .016 * hash(floor(vec2(x, z) * 20.)) * exp(-z * .06);
    float joint = wire(abs(fract(x / 3.) - .5) * 3., .03, e) * (1. - road);
    tar *= 1. - .35 * joint;
    tar += LAMP * .40 * wire(abs(z - 27.), .11, ez) * smoothstep(.0, .03, fract(x / 7.)) * smoothstep(.5, .47, fract(x / 7.));
    tar += SALT * .16 * wire(abs(z - 37.6), .16, ez);
    vec2 r = v + vec2((noise(vec2(x * 3.5, z * 3.)) - .5) * .013 * (1.35 - pool), 0.);
    float shine = wet * mix(.20, .72, smoothstep(6., 34., z));
    vec3 hang = nightSky(vec2(r.x, -r.y), HORIZON, moon) + mix(CORAL, PINK, .55) * .42 * exp(r.y * 4.2);
    c = mix(tar, town(hang, r, -1.), shine);
  }

  float bank = drift(vec2(uv.x * 2.6 - time * .03, uv.y * 7. - time * .015));
  c = mix(c, vec3(.36, .25, .42), exp(-abs(v.y + .02) * 17.) * smoothstep(.3, .85, bank) * .42);

  vec2 lane = mod(vec2(0., 61.) - time * 13. - cam * 1., 118.) - 59.;
  c = car(c, v, 31., lane.x, -1., wet);
  c = car(c, v, 31., lane.y, -1., wet);
  c = car(c, v, 23., mod(74. + time * 14. - cam, 96.) - 48., 1., wet);

  /* Palms by the kerb, one every 34 m */
  vec2 near = vec2(v.x * 17. / LENS + cam, v.y * 17. / LENS + eye);
  near.x = mod(near.x + 32.5, 34.) - 17.;
  near.x += sin(time * .8) * .0016 * near.y * near.y;
  if (abs(near.x) < 7.4 && near.y > 0. && near.y < 14.8) {
    float leaf = texture2D(palm, vec2(near.x / 15. + .5, 1. - near.y / 15.)).r;
    c = mix(c, vec3(.030, .024, .058), leaf);
  }

  /* The page darkens this part to carry text: give the street its light back */
  c *= 1. + .65 * smoothstep(.48, .66, uv.y) * smoothstep(.90, .76, uv.y);
  /* Too bright to show: dim evenly, so amber stays amber */
  c /= max(1., max(c.r, max(c.g, c.b)));

  c += (hash(gl_FragCoord.xy + fract(time)) - .5) / 160.;
  gl_FragColor = vec4(fogged(c), 1.);
}`;

type Pen = CanvasRenderingContext2D;

/** One tower: stepped top, piers, and a grid of windows that each come on in their own time. Sizes in pixels. */
function tower(
  c: Pen,
  rnd: ReturnType<typeof dice>,
  box: { x: number; y: number; w: number; h: number },
  tone: number,
  cell: [number, number],
  steps = 1,
) {
  const [cw, ch] = cell;
  let { x, w } = box;
  let top = box.y - box.h;
  const parts = steps === 3 ? [0.76, 0.15, 0.09] : steps === 2 ? [0.86, 0.14] : [1];
  let foot = box.y;
  for (const part of parts) {
    const h = box.h * part;
    top = foot - h;
    c.fillStyle = `rgb(${tone} 0 0)`;
    c.fillRect(x, top, w, h + 1);
    const across = Math.max(1, Math.floor((w - cw * 0.5) / cw));
    const side = (w - across * cw) / 2;
    c.fillStyle = `rgb(${Math.min(255, tone + 34)} 0 0)`;
    for (let i = 0; i <= across; i++) c.fillRect(x + side + i * cw - cw * 0.09, top, cw * 0.18, h);
    c.fillRect(x - cw * 0.12, top - ch * 0.1, w + cw * 0.24, ch * 0.24);
    for (let wy = top + ch * 0.42; wy < foot - ch * 0.8; wy += ch) {
      for (let i = 0; i < across; i++) {
        const lit = rnd() < 0.7 ? Math.round(rnd(58, 228)) : 0;
        c.fillStyle = `rgb(${Math.round(tone * 0.62)} ${lit} 0)`;
        c.fillRect(x + side + (i + 0.2) * cw, wy, cw * 0.6, ch * 0.58);
      }
    }
    foot = top;
    x += w * 0.14;
    w *= 0.72;
  }
  return { x: x + w / 2, top };
}

const tube = (c: Pen, width: number, glow: number, draw: () => void) => {
  c.save();
  c.globalCompositeOperation = "lighter";
  c.strokeStyle = "#00f";
  c.shadowColor = "#00f";
  c.shadowBlur = glow;
  c.lineWidth = width;
  c.beginPath();
  draw();
  c.stroke();
  c.restore();
};

/** A row of towers. `peak` gives the tallest a tower may be at each point across, 0 to 1. */
async function paintRow(w: number, h: number, seed: number, wide: [number, number], cell: [number, number], peak: (t: number) => number) {
  const { el, c } = sheet(w, h);
  c.globalCompositeOperation = "source-over";
  const rnd = dice(seed);
  for (const back of [true, false]) {
    for (let x = -20; x < w; ) {
      const bw = rnd(...wide);
      const bh = h * peak((x + bw / 2) / w) * (back ? rnd(0.55, 1) : rnd(0.28, 0.72));
      const { x: tip, top } = tower(c, rnd, { x, y: h, w: bw, h: bh }, back ? 92 : 128, cell, bh > h * 0.45 ? 3 : bh > h * 0.25 ? 2 : 1);
      if (bh > h * 0.45 && rnd() > 0.35) {
        c.fillStyle = "#900";
        c.fillRect(tip - 1.5, top - h * 0.07, 3, h * 0.07);
      }
      if (rnd() > 0.62) {
        const edge = x + bw * 0.5;
        tube(c, cell[0] * 0.2, cell[0] * 1.4, () => {
          c.moveTo(edge, h - bh * 0.7);
          c.lineTo(edge, h - bh * rnd(0.3, 0.45));
        });
      }
      x += bw * rnd(0.8, back ? 1.15 : 1.5);
      if (rnd() > 0.7) await pause();
    }
  }
  return el;
}

/** The street front: 156 m by 52 m at 15 px to the metre, starting 98 m to the left. */
async function paintFront() {
  const U = 15;
  const { el, c } = sheet(156 * U, 52 * U);
  c.globalCompositeOperation = "source-over";
  const rnd = dice(41);
  // Work in metres, with y pointing up
  const X = (m: number) => (m + 98) * U;
  const Y = (m: number) => (52 - m) * U;
  const box = (r: number, g: number, x: number, y: number, w: number, h: number) => {
    c.fillStyle = `rgb(${r} ${g} 0)`;
    c.fillRect(X(x), Y(y + h), w * U, h * U);
  };
  const block = (x: number, w: number, h: number, tone: number, steps = 1) =>
    tower(c, rnd, { x: X(x), y: Y(0), w: w * U, h: h * U }, tone, [2.4 * U, 3.1 * U], steps);

  block(-98, 15, 25, 120, 2);
  block(-81, 12, 37, 104, 3);
  block(-68, 13, 17, 132);
  block(-54, 12.5, 32, 112, 2);
  await pause();
  block(-11, 11.5, 9.6, 126);
  block(28, 11, 18.8, 120);
  block(40.5, 17, 34, 108, 2);
  await pause();

  // The tower with the elevator: eight floors and a flat roof you can stand on
  block(4, 21, 26, 134);
  box(168, 0, 3.6, 25.6, 21.8, 0.9);
  // Room for the window that stays lit
  box(134, 0, 16.95, 22, 4.9, 3.2);
  box(74, 0, 17.8, 22.1, 3, 3);
  // Lift shaft, glazed from the street up
  box(134, 0, 8.4, 0, 1.05, 25.4);
  box(66, 0, 5.1, 0, 3.4, 27.4);
  box(150, 0, 4.9, 27.2, 3.8, 0.6);
  for (let y = 3; y < 27; y += 3.1) box(120, 0, 5.1, y, 3.4, 0.16);
  tube(c, 2.6, 12, () => {
    for (const x of [5, 8.6]) {
      c.moveTo(X(x), Y(0.4));
      c.lineTo(X(x), Y(27.2));
    }
  });
  // Entrance under a canopy
  box(110, 255, 12.4, 0, 4.2, 2.7);
  box(120, 0, 14.4, 0, 0.2, 2.7);
  box(190, 0, 11.2, 3, 6.6, 0.5);
  // On the roof: water tank, stair hut, a chair, and a string of bulbs
  box(120, 0, 10.2, 26, 0.25, 2.2);
  box(120, 0, 13, 26, 0.25, 2.2);
  box(142, 0, 9.8, 28, 3.8, 2.7);
  c.fillStyle = "rgb(160 0 0)";
  c.beginPath();
  c.moveTo(X(9.5), Y(30.7));
  c.lineTo(X(11.7), Y(32.2));
  c.lineTo(X(13.9), Y(30.7));
  c.fill();
  box(128, 0, 20.8, 26, 3.6, 2.9);
  box(100, 255, 21.6, 26, 1, 2);
  c.strokeStyle = "rgb(150 0 0)";
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(X(16), Y(26.4));
  c.lineTo(X(16.3), Y(27.2));
  c.lineTo(X(17.3), Y(27.2));
  c.lineTo(X(17.9), Y(28.3));
  c.moveTo(X(17.3), Y(27.2));
  c.lineTo(X(17.6), Y(26.4));
  c.stroke();
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    c.fillStyle = "rgb(120 255 0)";
    c.beginPath();
    c.arc(X(13.7 + t * 7.2), Y(29.4 - 2.6 * t * (1 - t)), 2.7, 0, 7);
    c.fill();
  }
  await pause();

  // All-night diner: a long low room with rounded ends and a sign on the roof
  c.fillStyle = "rgb(150 0 0)";
  c.beginPath();
  c.roundRect(X(-37.5), Y(5.4), 23 * U, 5.6 * U, [2.4 * U, 2.4 * U, 0, 0]);
  c.fill();
  box(196, 0, -36.8, 4.7, 21.6, 0.3);
  c.fillStyle = "rgb(120 255 0)";
  c.beginPath();
  c.roundRect(X(-36.3), Y(4), 20.6 * U, 2.6 * U, 0.8 * U);
  c.fill();
  // Pendant lamps, a counter, and the few who are still up
  for (let x = -33.8; x < -17; x += 3.4) {
    box(110, 0, x, 3.4, 0.06, 0.6);
    box(110, 0, x - 0.3, 3.2, 0.66, 0.22);
  }
  box(96, 0, -36.3, 1.4, 20.6, 0.62);
  for (const [x, tall] of [[-33.2, 1], [-31.6, 0.92], [-27.4, 1.3], [-22.6, 0.95]]) {
    c.fillStyle = "rgb(96 0 0)";
    c.beginPath();
    c.arc(X(x), Y(2.35 + 0.5 * tall), 0.25 * U, 0, 7);
    c.fill();
    c.beginPath();
    c.roundRect(X(x - 0.42), Y(2 + 0.55 * tall), 0.84 * U, 0.9 * tall * U, 0.3 * U);
    c.fill();
  }
  for (let x = -36.3; x < -15.6; x += 2.95) box(150, 0, x, 1.4, 0.13, 2.6);
  // Door
  box(150, 0, -20, 0, 2.2, 3.7);
  box(110, 255, -19.7, 0.25, 1.6, 3.2);
  for (const y of [5.15, 0.95]) {
    tube(c, 2.4, 13, () => {
      c.moveTo(X(-37), Y(y));
      c.lineTo(X(-15), Y(y));
    });
  }
  box(130, 0, -31.6, 5.4, 0.2, 1.2);
  box(130, 0, -20.4, 5.4, 0.2, 1.2);
  // A dark board, so the sign reads against lit windows
  box(70, 0, -33, 5.9, 14.2, 4.2);
  box(132, 0, -33.15, 10, 14.5, 0.25);
  const letters = new Path2D(
    "M0 0v10h4.6l3-3V3l-3-3zM12 0v10M16.4 10V0l7 10V0M35 0h-7v10h7M28 5h5.4M39.4 10V0h7v5h-7M42.6 5l3.8 5",
  );
  c.save();
  c.globalCompositeOperation = "lighter";
  c.translate(X(-32), Y(9.3));
  c.scale(U * 0.262, U * 0.262);
  c.strokeStyle = "#00f";
  c.shadowColor = "#00f";
  c.shadowBlur = 16;
  c.lineWidth = 1.15;
  c.stroke(letters);
  c.restore();
  return el;
}

/** One palm, 15 m square. */
function paintPalm() {
  const { el, c } = sheet(640, 640);
  const rnd = dice(5);
  c.fillStyle = "#f00";
  c.strokeStyle = "#f00";
  c.beginPath();
  c.moveTo(302, 640);
  c.bezierCurveTo(314, 480, 300, 330, 322, 176);
  c.lineTo(334, 176);
  c.bezierCurveTo(322, 330, 338, 480, 336, 640);
  c.fill();
  for (let i = 0; i < 15; i++) {
    const a = -Math.PI * 1.13 + (i / 14) * Math.PI * 1.26 + rnd(-0.06, 0.06);
    const long = rnd(165, 225);
    const [ex, ey] = [328 + Math.cos(a) * long, 178 + Math.sin(a) * long * 0.62 + 62];
    const [mx, my] = [328 + Math.cos(a) * long * 0.55, 178 + Math.sin(a) * long * 0.78 - 26];
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(328, 180);
    c.quadraticCurveTo(mx, my, ex, ey);
    c.stroke();
    // Leaflets hang from the rib
    for (let k = 4; k < 34; k++) {
      const t = k / 34;
      const [bx, by] = [
        (1 - t) ** 2 * 328 + 2 * t * (1 - t) * mx + t * t * ex,
        (1 - t) ** 2 * 180 + 2 * t * (1 - t) * my + t * t * ey,
      ];
      const drop = 46 * Math.sin(Math.PI * (0.15 + t * 0.8));
      c.lineWidth = 3.4 * (1 - t * 0.5);
      c.beginPath();
      c.moveTo(bx, by);
      c.lineTo(bx + Math.cos(a) * 15 + rnd(-4, 4), by + drop);
      c.stroke();
    }
  }
  return el;
}

async function paint() {
  const coast = await skyPhoto();
  // Tallest near the middle, falling away to the sides
  const far = await paintRow(1536, 528, 11, [44, 92], [7, 8], (t) => 0.26 + 0.7 * Math.exp(-(((t - 0.47) * 4.2) ** 2)));
  await pause();
  const middle = await paintRow(2048, 672, 29, [74, 138], [15, 18], (t) => 0.5 + 0.36 * Math.sin(t * 19 + 1.1));
  await pause();
  const front = await paintFront();
  await pause();
  const palm = paintPalm();
  await pause();
  return { coast, far, middle, front, palm };
}

export const createDowntownScene = (canvas: HTMLCanvasElement) => createScene(canvas, FRAGMENT, paint(), 1.2e6);
