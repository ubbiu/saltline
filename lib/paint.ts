import { still } from "@/lib/stills";

/** Lets the page draw a frame, so painting never holds up a scroll. */
export const pause = () => new Promise((next) => setTimeout(next, 16));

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
