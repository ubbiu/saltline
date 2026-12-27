import { still } from "@/lib/stills";

let since = 0;
/** Lets the page draw a frame once painting has taken a while, so it never holds up a scroll. */
export async function pause() {
  if (performance.now() - since < 7) return;
  await new Promise((next) => setTimeout(next));
  since = performance.now();
}

/** The clear strip of sky in the coast photograph, decoded off the main thread. Every drawn district sits under it. */
export async function skyPhoto() {
  const file = await fetch(still("coast").src).then((r) => r.blob());
  return createImageBitmap(file, 0, 0, 640, 192);
}

/** Seeded, so a scene comes out the same every time. */
export function dice(seed: number) {
  return (from = 0, to = 1) => {
    seed = (seed * 16807) % 2147483647;
    return from + (seed / 2147483647) * (to - from);
  };
}

/** The city's colours and textures, shared by the drawn districts' shaders. */
export const KIT = `
const float WIDE = 85. / 48.;
const vec3 INK = vec3(.034, .030, .062);
const vec3 PINK = vec3(1., .27, .50);
const vec3 SALT = vec3(1., .95, .88);
const vec3 CORAL = vec3(1., .42, .34);
const vec3 LAMP = vec3(1., .76, .34);
const vec3 GLASS = vec3(.31, .88, .75);

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
/* Slower, but with no rows or diagonals: for stars, where the eye would find them */
float scatter(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float drift(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }
`;

/** The moonlit sky the bridge and downtown share. `v` is measured up from the horizon, in picture heights. */
export const NIGHT = `
uniform sampler2D coast;
/* Soft edge one pixel wide: positive d is inside */
float edge(float d, float e) { return smoothstep(-.6 * e, .6 * e, d); }
/* A lit tube or a cable: stays visible, but fainter, once thinner than a pixel */
float wire(float d, float w, float e) { float t = max(w, e * .7); return edge(t - d, e) * w / t; }

vec3 nightSky(vec2 v, float horizon, vec2 moon) {
  float up = clamp(v.y / horizon, 0., 1.);
  vec3 c = mix(vec3(.19, .21, .40), vec3(.030, .048, .125), smoothstep(0., .8, up));
  vec3 photo = texture2D(coast, vec2(.05 + (v.x / WIDE + .5) * .825, .928 - up * .872)).rgb;
  c = mix(c, photo * vec3(.17, .21, .38), .62);
  c += (dot(photo, vec3(.3, .5, .2)) - .62) * vec3(.10, .10, .16);

  float star = scatter(floor(v * 210.) + 400.);
  c += SALT * step(.9975, star) * smoothstep(.5, .12, length(fract(v * 210.) - .5)) * 1.3 * up * (.35 + .35 * sin(time * 1.3 + star * 900.));

  float d = length(v - moon);
  c += vec3(.80, .86, 1.) * (.24 * exp(-d * 3.8) + .34 * exp(-d * 16.));
  c = mix(c, vec3(1.12, 1.03, .92) - .26 * drift((v - moon) * 40. + 2.), smoothstep(.052, .049, d));
  return c;
}
`;

export type Board = HTMLCanvasElement | OffscreenCanvas;

function board(w: number, h: number): Board {
  if (typeof document === "undefined") return new OffscreenCanvas(w, h);
  return Object.assign(document.createElement("canvas"), { width: w, height: h });
}

/** A black canvas where each colour channel is a separate mask for a shader. */
export function sheet(w: number, h: number) {
  const el = board(w, h);
  // Both kinds draw the same way.
  const c = el.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = "lighter";
  c.lineCap = "round";
  c.lineJoin = "round";
  return { el, c };
}
