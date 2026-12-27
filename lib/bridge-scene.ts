import { KIT, dice, pause, skyPhoto } from "@/lib/paint";
import { createScene } from "@/lib/shader";

/**
 * The bridge is a small 3D world, in metres, worked out per pixel: a wet deck, towers every
 * 70 m and cables hung between them. Scrolling drives along it, so the cables really pass.
 */

/** Distance driven at a given progress: a fast approach, then a slow roll. Matches drive() in the shader. */
export const driven = (p: number) => -36 * Math.max(0, 1 - p / 0.2) ** 2 + 5 * Math.max(0, p - 0.2);

const HORIZON = 0.52;
const EYE = 1.7;
const LENS = 0.9;

/** Where a point on the bridge lands in the picture, in percent. */
export function onBridge(x: number, y: number, z: number) {
  return (p: number): [number, number] => {
    const scale = LENS / Math.max(2, z - driven(p));
    return [50 + ((x * scale * 48) / 85) * 100, (HORIZON - (y - EYE) * scale) * 100];
  };
}

const FRAGMENT = `
uniform sampler2D coast, city, people;
${KIT}
const float HORIZON = ${HORIZON.toFixed(2)};
const float EYE = ${EYE.toFixed(1)};
const float LENS = ${LENS.toFixed(1)};
const float SIDE = 10.4;
const float SPAN = 70.;
const vec3 MIST = vec3(.25, .27, .46);

float cam, px, side;
/* How far off each oncoming car is */
vec4 ahead;

float drive() {
  float a = max(0., 1. - push / .2);
  /* Already moving as the fog clears, and moving on as it closes */
  return -36. * a * a + 5. * max(0., push - .2) + fog * (push < .5 ? -55. : 40.);
}
/* Soft edge one pixel wide: positive d is inside */
float edge(float d, float e) { return smoothstep(-.6 * e, .6 * e, d); }
/* A lit tube or a cable: stays visible, but fainter, once thinner than a pixel */
float wire(float d, float w, float e) { float t = max(w, e * .7); return edge(t - d, e) * w / t; }

vec3 sky(vec2 v) {
  float up = clamp(v.y / HORIZON, 0., 1.);
  vec3 c = mix(vec3(.19, .21, .40), vec3(.030, .048, .125), smoothstep(0., .8, up));
  vec3 photo = texture2D(coast, vec2(.05 + (v.x / WIDE + .5) * .825, .928 - up * .872)).rgb;
  c = mix(c, photo * vec3(.17, .21, .38), .62);
  c += (dot(photo, vec3(.3, .5, .2)) - .62) * vec3(.10, .10, .16);

  float star = scatter(floor(v * 210.) + 400.);
  c += SALT * step(.9975, star) * up * (.35 + .35 * sin(time * 1.3 + star * 900.));

  float d = length(v - vec2(-.19, .385));
  c += vec3(.80, .86, 1.) * (.24 * exp(-d * 3.8) + .34 * exp(-d * 16.));
  c = mix(c, vec3(1.12, 1.03, .92) - .26 * drift((v - vec2(-.19, .385)) * 40. + 2.), smoothstep(.052, .049, d));

  /* Downtown, still awake */
  c += mix(CORAL, PINK, .55) * .52 * exp(-v.x * v.x * 3.2 - max(v.y, 0.) * 6.5);
  float grow = 1. + .12 * push;
  vec2 t = vec2(v.x / (1.3 * grow) + .5, 1. - v.y / (.183 * grow));
  if (t.x > 0. && t.x < 1. && t.y > 0.) {
    vec3 s = texture2D(city, t).rgb;
    c = mix(c, mix(vec3(.13, .10, .22), vec3(.34, .19, .33), t.y * t.y), s.r);
    float room = hash(floor(t * vec2(310., 44.)));
    c += LAMP * s.g * (.35 + .65 * step(.02, fract(room + time * .01)));
    c += (hash(vec2(floor(t.x * 24.), 4.)) < .55 ? PINK : GLASS) * s.b;
  }
  return c;
}

/* Everything standing on the deck. With m = -1 it is seen upside down in the wet road. */
vec3 stand(vec3 c, vec2 v, float m) {
  float first = ceil((cam - 29.) / SPAN);
  for (int i = 0; i < 3; i++) {
    float z = 30. + SPAN * (first + 2. - float(i)) - cam;
    float x = abs(v.x * z / LENS + side), y = (v.y * z / LENS + EYE) * m, e = z / LENS * px;
    if (x > 16. || y < 0. || y > 36.) continue;
    float far = 1. - exp(-z / 170.);
    float leg = .8 + .3 * step(y, 9.) + .35 * step(y, 3.5);
    float mass = edge(leg - abs(x - SIDE), e) * edge(30. - y, e);
    mass = max(mass, edge(SIDE - x, e) * max(edge(.8 - abs(y - 9.8), e), edge(1.2 - abs(y - 26.6), e)));
    /* Deco fins on the crossbeams */
    mass = max(mass, edge(SIDE - x, e) * edge(.12 - abs(fract(x / 1.3) - .5) * 1.3, e) * edge(.9 - abs(y - 11.2), e));
    vec3 stone = vec3(.085, .070, .150) + CORAL * .16 * exp(-y * .16) + PINK * .05;
    c = mix(c, mix(stone, MIST, far), mass);
    float a = abs(x - 9.25), b = abs(y - 8.85);
    float upright = step(2., y) * step(y, 29.), across = step(x, 9.);
    c += PINK * (1. - far * .5) * upright * (wire(a, .07, e) * 1.2 + .30 * exp(-a * 2.6));
    c += GLASS * (1. - far * .5) * across * (wire(b, .07, e) + .22 * exp(-b * 2.6));
    float l = length(vec2(x - SIDE, y - 30.8));
    c += CORAL * pow(.5 + .5 * sin(time * 2.4), 3.) * (edge(max(.25, e) - l, e) + .5 * exp(-l * 1.4));
  }

  /* The cables hang in two upright planes, one along each side */
  float s = v.x < 0. ? -1. : 1.;
  float z = (SIDE - side * s) * LENS / max(abs(v.x), .001);
  float y = (v.y * z / LENS + EYE) * m;
  if (z < 230. && y > 0.) {
    float at = z + cam, e = z / LENS * px, ez = z / max(abs(v.x), .001) * px;
    float t = fract((at - 30.) / SPAN) * 2. - 1.;
    float hang = 5. + 24. * t * t, slope = abs(t) * 1.37;
    float clear = exp(-z / 95.);
    /* Headlights run along the cables as cars go by */
    vec4 d = z - ahead;
    float beam = dot(exp(-d * d * .035), vec4(1.));
    vec3 steel = mix(MIST, vec3(.23, .20, .34) + LAMP * beam * .75, clear);
    c = mix(c, steel, wire(abs(y - hang), .2, e + ez * slope) * .95);
    float rope = abs(fract(at / 5.) - .5) * 5.;
    c = mix(c, steel * 1.12, wire(rope, .055, ez) * step(y, hang) * .95);
    c = mix(c, mix(INK * 1.5, MIST, 1. - clear), edge(1.05 - y, e) * .92);
    float r = abs(y - 1.1);
    c += GLASS * clear * (wire(r, .035, e) * .8 + .16 * exp(-r * 5.));
    /* A lamp on every seventh rope */
    float l = length(vec2(mod(at, 35.) - 2.5, y - 5.2));
    float near = smoothstep(9., 14., z);
    c += LAMP * clear * near * (edge(max(.16, e) - l, max(e, ez)) * 1.2 + .5 * exp(-l * 1.5));
  }
  return c;
}

/* Booth on the left half of the picture, fisher on the right */
vec3 person(vec3 c, vec2 v, vec2 spot, float size, float half_, vec3 neon) {
  float z = spot.y - cam;
  if (z < 2.) return c;
  float x = (v.x * z / LENS + side - spot.x) / size + .5, y = (v.y * z / LENS + EYE) / size;
  if (x < .01 || x > .99 || abs(y) > .99) return c;
  vec3 s = texture2D(people, vec2((x + half_) * .5, 1. - abs(y))).rgb;
  float k = (y < 0. ? .30 * (1. + y) : 1.) * smoothstep(2., 5., z);
  c = mix(c, mix(vec3(.060, .048, .105), MIST, .5 * (1. - exp(-z / 80.))), s.r * k);
  return c + (LAMP * s.g * 1.05 + neon * s.b * 1.3) * k;
}

vec3 car(vec3 c, vec2 v, float z, float x, vec3 light, float wet) {
  if (z < 1.6 || z > 185.) return c;
  float k = LENS / z, e = px / k;
  vec2 q = (v - vec2(x - side, .7 - EYE) * k) / k;
  if (abs(q.x) > 9. || q.y > 9.) return c;
  float seen = exp(-z / 95.) * smoothstep(1.6, 9., z);
  float mass = edge(.95 - abs(q.x), e) * edge(.42 - abs(q.y + .08), e);
  mass = max(mass, edge(.72 - abs(q.x) - max(0., q.y - .3) * .35, e) * edge(.32 - abs(q.y - .62), e));
  c = mix(c, vec3(.040, .034, .075), mass * smoothstep(1.6, 2.4, z));
  float a = abs(q.x) - .66;
  float d = length(vec2(a, q.y));
  c += light * seen * (exp(-d * d / max(.022, e * e * 1.6)) * 2.9 + .75 * exp(-d * 1.9) + .16 * exp(-d * .55));
  /* Smeared down the wet road */
  if (q.y < -.7) c += light * seen * wet * .55 * exp(-a * a * 5.) * exp((q.y + .7) * .38);
  return c;
}

void main() {
  vec2 uv = picture();
  vec2 v = vec2((uv.x - .5) * WIDE, HORIZON - uv.y);
  cam = drive();
  side = look.x * .22;
  px = 1. / size.y;
  ahead = mod(vec4(0., 51.2, 88.2, 151.1) - time * 17. - cam, 190.) - 3.;
  vec3 c;
  float wet = 0.;

  if (v.y >= 0.) {
    c = sky(v);
  } else {
    float z = EYE * LENS / max(-v.y, .0004), x = v.x * z / LENS + side, at = z + cam;
    if (abs(x) < SIDE) {
      float e = z / LENS * px;
      float pool = smoothstep(.30, .72, drift(vec2(x * .55, at * .11)));
      wet = .45 + .55 * pool;
      vec2 r = v + vec2((noise(vec2(x * 7., at * 2.2)) - .5) * .016 * (1.3 - pool), 0.);
      vec3 tar = vec3(.050, .045, .085) + .018 * hash(floor(vec2(x, at) * 26.)) * exp(-z * .12);
      float dash = wire(abs(x), .09, e) * smoothstep(.02, .05, fract(at / 8.)) * smoothstep(.5, .47, fract(at / 8.));
      float line = wire(abs(abs(x) - 5.4), .07, e);
      tar += (LAMP * .42 * dash + SALT * .24 * line) * exp(-z / 70.);
      float shine = wet * .74 * smoothstep(3.6, 42., z);
      c = tar;
      if (shine > .004) c = mix(tar, stand(sky(vec2(r.x, -r.y)), r, -1.), shine);
    } else {
      /* The tide, a long way down */
      float deep = -v.y;
      float wave = sin(v.y * 520. / (.4 + deep * 3.) + sin(v.x * 21. + time * .6) * 2. + time * 1.3) * .005 * (.2 + deep * 2.);
      c = sky(vec2(v.x + wave, deep * .92 + wave)) * mix(vec3(.72, .70, .82), vec3(.34, .33, .48), min(1., deep * 2.4));
      c += vec3(.84, .88, 1.) * .16 * exp(-abs(v.x + .19) * 16.) * smoothstep(0., .004, wave);
    }
  }
  float bank = drift(vec2(uv.x * 2.4 + time * .03, uv.y * 7.));
  c = mix(c, mix(MIST, vec3(.42, .27, .42), exp(-v.x * v.x * 5.)), exp(-abs(v.y) * 26.) * bank * .8);

  c = stand(c, v, 1.);
  c = person(c, v, vec2(-6.6, 16.), 4.6, 0., PINK);
  c = person(c, v, vec2(8.1, 17.), 3.6, 1., SALT);

  /* The one car that isn't moving */
  c = car(c, v, 62. - cam, 4., LAMP * step(.5, fract(time * .8)) * 1.6, wet);
  for (int i = 0; i < 3; i++) {
    float n = float(i);
    c = car(c, v, mod(n * 63. + 7. * sin(n * 5.) + time * 15. - cam, 190.) - 3., 2.5, vec3(1., .16, .20) * .8, wet);
  }
  vec3 white = vec3(1., .88, .68);
  c = car(c, v, ahead.x, -2.6, white, wet);
  c = car(c, v, ahead.y, -2.6, white, wet);
  c = car(c, v, ahead.z, -2.6, white, wet);
  c = car(c, v, ahead.w, -2.6, white, wet);

  c += (hash(gl_FragCoord.xy + fract(time)) - .5) / 160.;
  gl_FragColor = vec4(fogged(c), 1.);
}`;

const sheet = (w: number, h: number) => {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  const c = el.getContext("2d", { willReadFrequently: true })!;
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = "lighter";
  c.lineCap = "round";
  c.lineJoin = "round";
  return { el, c };
};

/** Red: buildings, green: windows, blue: neon. */
async function paintCity() {
  const W = 1536;
  const H = 216;
  const { el, c } = sheet(W, H);
  const rnd = dice(23);
  // Tallest in the middle, down to low roofs at the ends
  const crowd = (x: number) => Math.exp(-(((x / W - 0.5) * 3.1) ** 2));

  c.fillStyle = "#700";
  for (let x = -20; x < W; x += rnd(16, 34)) c.fillRect(x, H - 14 - 118 * crowd(x) * rnd(0.4, 1), rnd(20, 44), H);
  await pause();

  for (let x = 10; x < W - 30; ) {
    const w = rnd(24, 54);
    const h = 12 + 178 * crowd(x + w / 2) * rnd(0.32, 1);
    const steps = h > 90 ? 3 : h > 45 ? 2 : 1;
    c.fillStyle = "#f00";
    for (let s = 0; s < steps; s++) c.fillRect(x + s * w * 0.13, H - h * (1 - (steps - 1 - s) * 0.13), w * (1 - s * 0.26), h);
    if (steps === 3 && rnd() > 0.4) c.fillRect(x + w / 2 - 1, H - h - 18, 2.5, 20);
    for (let wy = H - h * 0.72; wy < H - 6; wy += 6) {
      for (let wx = x + 4; wx < x + w - 5; wx += 6) {
        if (rnd() > 0.4) continue;
        c.fillStyle = `rgb(0 ${Math.round(rnd(70, 230))} 0)`;
        c.fillRect(wx, wy, 2.6, 2.8);
      }
    }
    if (rnd() > 0.5 && h > 34) {
      c.fillStyle = "#00f";
      if (rnd() > 0.5) c.fillRect(x + steps * w * 0.13, H - h - 1, w * (1 - steps * 0.26), 2.4);
      else c.fillRect(x + w * 0.5 - 1.2, H - h * 0.92, 2.4, h * rnd(0.25, 0.5));
    }
    x += w + rnd(-7, 5);
  }
  return el;
}

/** Red: silhouette, green: warm light, blue: neon. Two 320 px squares, side by side. */
function paintPeople() {
  const N = 320;
  const { el, c } = sheet(N * 2, N);
  const fill = (colour: string, d: string) => {
    c.fillStyle = colour;
    c.fill(new Path2D(d));
  };
  const stroke = (colour: string, width: number, d: string) => {
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.stroke(new Path2D(d));
  };

  // Toll booth: kerb, walls round a lit window, a deep roof, a sign, and the barrier standing open
  fill("#f00", "M40 306h240v14H40zM92 196h136v112H92zM92 118h10v80h-10zM218 118h10v80h-10zM155 118h7v80h-7zM70 98h180l-10 22H80z");
  fill("#0c0", "M102 122h53v74h-53zM162 122h56v74h-56z");
  stroke("#0f0", 3, "M84 124h152");
  // The collector, cut out of the light
  c.globalCompositeOperation = "source-over";
  fill("#f00", "M178 196c0-22 6-31 17-32-7-4-9-20 3-21 12 0 12 17 4 21 11 2 16 11 16 32z");
  c.globalCompositeOperation = "lighter";
  stroke("#f00", 5, "M104 98V62M216 98V62");
  const letters = "M102 46h28M116 46v34M144 46h22v34h-22zM182 46v34h22M218 46v34h22";
  stroke("#004", 13, letters);
  stroke("#00f", 5, letters);
  fill("#f00", "M250 262h16v46h-16z");
  stroke("#f00", 7, "M258 268L292 118");
  stroke("#00a", 3, "M262 250l4-17M270 214l4-17M278 179l4-17M286 143l4-17");

  // Night fisher: hat, long coat, rod out over the rail, bucket and lantern
  c.save();
  c.translate(N, 0);
  fill("#f00", "M118 318l6-82c-14-34-8-72 14-84-8-8-9-24-1-32l-15 1v-6l18-3c3-15 27-15 30 0l17 4v6h-14c7 10 5 25-4 31 16 7 22 22 25 40l27 14-5 11-31-9c2 20 0 34-2 42l7 67h-26l-8-58-10 58z");
  stroke("#f00", 3.4, "M196 208L300 84");
  stroke("#500", 1.6, "M300 84c5 60 7 130 6 200");
  fill("#f00", "M52 280h34l-4 39H56z");
  stroke("#f00", 2.4, "M54 282c2-20 28-20 30 0M232 318v-32h22v32zM234 286c2-14 16-14 18 0");
  fill("#0f0", "M237 291h12v22h-12z");
  const glow = c.createRadialGradient(243, 302, 4, 243, 302, 62);
  glow.addColorStop(0, "rgb(0 130 0)");
  glow.addColorStop(1, "#000");
  c.fillStyle = glow;
  c.fillRect(180, 238, 130, 82);
  c.restore();
  return el;
}

export async function createBridgeScene(canvas: HTMLCanvasElement) {
  const coast = await skyPhoto();
  const city = await paintCity();
  await pause();
  const people = paintPeople();
  await pause();
  return createScene(canvas, FRAGMENT, { coast, city, people }, 1.05e6);
}
