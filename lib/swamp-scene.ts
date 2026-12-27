import { createScene } from "@/lib/shader";
import { still } from "@/lib/stills";

/**
 * The swamp is drawn, not photographed. Silhouettes are painted once into a texture
 * (red: far trees, green: cypresses and mast, blue: reeds), then lit, fogged and
 * reflected in the shader. The clouds are real, from the coast photograph, so the swamp
 * opens under the same dusk as the city and only slowly turns to night.
 */
const FRAGMENT = `
uniform sampler2D shapes, coast;
const float SHORE = .58;
const float WIDE = 85. / 48.;
const vec3 INK = vec3(.034, .030, .062);
const vec3 PINK = vec3(1., .27, .50);
const vec3 SALT = vec3(1., .95, .88);
const vec3 CORAL = vec3(1., .42, .34);
const vec3 LAMP = vec3(1., .76, .34);
const vec3 GLASS = vec3(.31, .88, .75);

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float drift(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }

/* Nearer things slide further as you move. */
vec2 shift(float near) { return vec2(look.x * .006 + (push - .5) * .02, look.y * .003) * near; }

/* 0 is the dusk you drove in under, 1 is full night. */
float late() { return smoothstep(.04, .8, push); }
vec3 mist() { return mix(vec3(.43, .28, .38), vec3(.25, .31, .48), late()); }

/* A lit tube from a to b */
vec3 tube(vec2 uv, vec2 a, vec2 b, vec3 colour) {
  vec2 k = vec2(WIDE, 1.);
  vec2 pa = (uv - a) * k, ba = (b - a) * k;
  float d = length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.));
  return mix(colour, vec3(1.), .45 * smoothstep(.0028, .0008, d)) * (smoothstep(.0030, .0014, d) + .5 * exp(-d * 60.));
}

/* Everything above the water. Called again, upside down, for the reflection. */
vec3 above(vec2 uv) {
  float up = clamp((SHORE - uv.y) / SHORE, 0., 1.);
  float dusk = 1. - late();
  vec3 c = mix(mix(vec3(.18, .24, .42), vec3(.46, .25, .34), dusk), mix(vec3(.030, .050, .130), vec3(.090, .150, .270), dusk), smoothstep(0., .85, up));

  /* The clear stretch of sky left of the towers in the coast photograph */
  vec3 photo = texture2D(coast, vec2(.05 + uv.x * .825, .056 + clamp(uv.y / SHORE, 0., 1.) * .872)).rgb;
  float body = dot(photo, vec3(.3, .5, .2));
  c = mix(c, photo * mix(vec3(.17, .23, .40), mix(vec3(.50, .36, .50), vec3(.20, .30, .46), smoothstep(.05, .7, up)), dusk), mix(.62, .80, dusk));
  c += (body - .62) * vec3(.10, .10, .16);

  /* The city you left, glowing behind the trees, with its signs along the shore */
  vec2 city = (uv - vec2(.02, SHORE)) * vec2(1., 1.9);
  c += CORAL * mix(.38, .62, dusk) * exp(-dot(city, city) * 8.);

  float star = hash(floor(uv * vec2(WIDE, 1.) * 210.));
  c += SALT * late() * step(.9975, star) * up * (.35 + .35 * sin(time * 1.3 + star * 900.));

  vec2 moon = (uv - vec2(.535, .33 - .08 * push)) * vec2(WIDE, 1.);
  float d = length(moon);
  /* Bent by a slower noise, so the clouds never line up into bands */
  vec2 air = uv * vec2(2.6, 5.) + vec2(time * .010, 0.);
  float cloud = drift(air + 1.4 * noise(air * .8 + 4.));
  c += mix(vec3(1., .78, .74), vec3(.80, .86, 1.), late()) * mix(.45, 1., late()) * (.30 * exp(-d * 3.6) + .38 * exp(-d * 15.));
  c = mix(c, vec3(1.12, 1.03, .92) - .26 * drift(moon * 34. + 2.), smoothstep(.067, .063, d) * mix(.62, 1., late()));
  /* Clouds catch the moonlight near it and are only shadows further off */
  vec3 lit = mix(vec3(.07, .09, .19), vec3(.20, .18, .31), dusk) + vec3(.36, .36, .44) * exp(-d * 5.);
  c = mix(c, lit, smoothstep(.5, .9, cloud) * mix(.25, .5, smoothstep(.05, .2, d)));

  float far = texture2D(shapes, uv + shift(.1)).r;
  c = mix(c, mix(INK, mist(), .34), far);

  /* Marlight Avenue, small and far off */
  if (uv.x < .26 && up < .12) for (int i = 0; i < 7; i++) {
    float n = float(i);
    vec2 a = vec2(.008 + n * .031, SHORE - .012 - .016 * hash(vec2(n, 5.)));
    float on = .7 + .3 * step(.12, fract(time * .31 + hash(vec2(n, 9.))));
    c += tube(uv, a, a + vec2(.007 + .009 * hash(vec2(n, 3.)), 0.), mod(n, 2.) < .5 ? PINK : GLASS) * on * .75;
  }

  /* Fog lies between the far trees and the near ones */
  float bank = drift(vec2(uv.x * 3. - time * .035, uv.y * 8.));
  c = mix(c, mist(), exp(-pow((uv.y - SHORE + .02) / .10, 2.)) * bank * .85);

  float mid = texture2D(shapes, uv + shift(.35)).g;
  c = mix(c, mix(INK, mist(), .05 + .17 * smoothstep(.30, SHORE, uv.y)), mid);

  /* The bait hut keeps its neon on */
  vec2 hut = uv + shift(.35);
  if (abs(hut.x - .7288) < .08 && up < .26) {
    c += tube(hut, vec2(.7085, .5605), vec2(.7288, .5375), PINK);
    c += tube(hut, vec2(.7288, .5375), vec2(.7490, .5605), PINK);
    c += tube(hut, vec2(.7150, .5760), vec2(.7430, .5760), GLASS) * .9;
  }

  /* Warning light on the mast */
  vec2 light = (uv + shift(.35) - vec2(.70, .100)) * vec2(WIDE, 1.);
  float blink = pow(.5 + .5 * sin(time * 2.4), 3.);
  float l = length(light);
  c += CORAL * (.25 + .75 * blink) * (exp(-l * l * 26000.) * 2. + .45 * exp(-l * 28.));
  return c;
}

void main() {
  vec2 uv = picture();
  vec3 c;

  vec2 eyes = vec2(.545, .800);
  float seen = smoothstep(.05, .3, push);

  if (uv.y < SHORE) {
    c = above(uv);
  } else {
    float near = (uv.y - SHORE) / (1. - SHORE);
    vec2 r = (uv - eyes) * vec2(WIDE, 2.7);
    float ring = length(r);
    float wave = sin(uv.y * 330. / (.35 + near) + sin(uv.x * 17. + time * .5) * 2.2 + time * 1.2) * .0032 * (.25 + near);
    wave += seen * sin(ring * 150. - time * 3.4) * .0055 * exp(-ring * 6.);
    vec2 mirror = vec2(uv.x + wave, SHORE - (uv.y - SHORE) * .92 + wave * .8);
    c = above(mirror) * mix(vec3(.84, .80, .86), vec3(.44, .42, .56), near);
    /* Moonlight broken up on the ripples */
    float path = exp(-abs(uv.x - .535) * (26. - 14. * near));
    c += mix(vec3(1., .74, .70), vec3(.84, .88, 1.), late()) * .30 * path * smoothstep(.35, 1., wave / (.0032 * (.25 + near)));

    /* Something looks back, and now and then it blinks */
    float awake = seen * step(.06, fract(time * .23));
    vec2 e = (uv - eyes) * vec2(WIDE, 1.);
    e.x = abs(e.x) - .0125;
    float eye = length(e * vec2(1., 1.6));
    c += GLASS * awake * (smoothstep(.0052, .0032, eye) + .35 * exp(-eye * 95.));
  }

  /* Low fog over the water */
  float bank = drift(vec2(uv.x * 2.4 + time * .045, uv.y * 6. - time * .01));
  c = mix(c, mist() * .92, exp(-pow((uv.y - SHORE - .035) / .085, 2.)) * smoothstep(.25, .8, bank) * .72);

  for (int i = 0; i < 26; i++) {
    float n = float(i);
    vec2 seed = vec2(hash(vec2(n, 1.)), hash(vec2(n, 2.)));
    vec2 fly = vec2(seed.x, .42 + seed.y * .42);
    fly += vec2(sin(time * (.21 + seed.y * .2) + n * 2.), cos(time * (.27 + seed.x * .2) + n)) * vec2(.030, .035);
    float glow = pow(max(0., sin(time * (.7 + seed.x * .6) + n * 1.7)), 2.);
    float f = length((uv + shift(.7) - fly) * vec2(WIDE, 1.));
    c += LAMP * glow * wake * (exp(-f * f * 90000.) * 1.8 + .42 * exp(-f * 62.));
  }

  float sway = (sin(time * .9 + uv.x * 9.) + .5 * sin(time * 1.7 + uv.x * 23.)) * .0035 * smoothstep(1., .55, uv.y);
  float reeds = texture2D(shapes, clamp(uv + shift(1.6) + vec2(sway, 0.), .001, .999)).b;
  c = mix(c, INK * .55, reeds);

  c += (hash(gl_FragCoord.xy + fract(time)) - .5) / 160.;
  gl_FragColor = vec4(fogged(c), 1.);
}`;

const W = 2048;
const H = 1156;

/** Lets the page draw a frame, so painting never holds up a scroll. */
const pause = () => new Promise((next) => setTimeout(next, 16));

async function paintShapes() {
  const el = document.createElement("canvas");
  el.width = W;
  el.height = H;
  const c = el.getContext("2d", { willReadFrequently: true })!;
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = "lighter";
  c.lineCap = "round";

  // Seeded, so the swamp grows the same way every time.
  let seed = 7;
  const rnd = (from = 0, to = 1) => {
    seed = (seed * 16807) % 2147483647;
    return from + (seed / 2147483647) * (to - from);
  };
  const ink = (colour: string) => {
    c.fillStyle = colour;
    c.strokeStyle = colour;
  };
  const shore = 0.58 * H;

  // Far tree line
  ink("#f00");
  for (let x = -40; x < W + 40; x += 9) {
    const swell = 24 + 20 * Math.sin(x / 170) + 12 * Math.sin(x / 61 + 2);
    c.beginPath();
    c.ellipse(x, shore, rnd(9, 26), Math.max(12, swell + rnd(-8, 22)), 0, 0, 7);
    c.fill();
  }

  await pause();

  // Bald cypresses: flared feet, thin tops, flat ragged branches hung with moss
  ink("#0f0");
  const cypress = (x: number, foot: number, top: number, w: number) => {
    const h = foot - top;
    const lean = rnd(-0.03, 0.03) * h;
    c.beginPath();
    c.moveTo(x - w * 2.1, foot);
    c.bezierCurveTo(x - w * 0.8, foot - h * 0.07, x - w * 0.6, foot - h * 0.2, x - w * 0.42 + lean / 2, foot - h * 0.5);
    c.lineTo(x + lean, top);
    c.lineTo(x + w * 0.42 + lean / 2, foot - h * 0.5);
    c.bezierCurveTo(x + w * 0.6, foot - h * 0.2, x + w * 0.8, foot - h * 0.07, x + w * 2.1, foot);
    c.fill();
    // Knees standing in the water
    for (let k = 0; k < 5; k++) {
      const kx = x + rnd(-w * 5, w * 5);
      c.beginPath();
      c.ellipse(kx, foot, w * 0.22, rnd(w * 0.5, w * 1.4), 0, 0, 7);
      c.fill();
    }
    const tiers = Math.round(h / 52);
    for (let i = 0; i < tiers; i++) {
      const up = 0.42 + (i / tiers) * 0.58;
      const y = foot - h * up;
      const reach = w * rnd(3, 6.2) * (1.35 - up * 0.75);
      const side = i % 2 ? 1 : -1;
      const sx = x + lean * up;
      const ex = sx + side * reach;
      const ey = y - rnd(4, 26);
      c.lineWidth = Math.max(2, w * 0.17 * (1.3 - up));
      c.beginPath();
      c.moveTo(sx, y);
      c.quadraticCurveTo(sx + side * reach * 0.5, y + 8, ex, ey);
      c.stroke();
      for (let b = 0; b < 15; b++) {
        const t = rnd(0.2, 1.08);
        const bx = sx + (ex - sx) * t;
        const by = y + (ey - y) * t;
        c.beginPath();
        c.ellipse(bx, by - rnd(0, 9), rnd(10, 27), rnd(4, 11), rnd(-0.3, 0.3), 0, 7);
        c.fill();
        if (b % 2) continue;
        const drop = rnd(18, 84);
        c.beginPath();
        c.moveTo(bx - 4, by);
        c.quadraticCurveTo(bx - 2, by + drop * 0.6, bx + rnd(-4, 4), by + drop);
        c.quadraticCurveTo(bx + 4, by + drop * 0.5, bx + 5, by);
        c.fill();
      }
    }
  };
  cypress(0.055 * W, 0.67 * H, -60, 38);
  await pause();
  cypress(0.165 * W, 0.625 * H, 0.1 * H, 22);
  await pause();
  cypress(0.245 * W, 0.6 * H, 0.27 * H, 13);
  await pause();
  cypress(0.425 * W, 0.598 * H, 0.32 * H, 11);
  await pause();
  cypress(0.82 * W, 0.61 * H, 0.2 * H, 17);
  await pause();
  cypress(0.945 * W, 0.68 * H, -80, 42);
  await pause();

  // Radio mast: lattice, stay wires and a hut at its foot
  const mx = 0.7 * W;
  const [mt, mb] = [0.1 * H, 0.6 * H];
  c.lineWidth = 3;
  const half = (y: number) => 3 + ((y - mt) / (mb - mt)) * 15;
  c.beginPath();
  for (const s of [-1, 1]) {
    c.moveTo(mx + s * half(mt), mt);
    c.lineTo(mx + s * half(mb), mb);
  }
  let flip = 1;
  for (let y = mt; y < mb - 22; y += 22, flip = -flip) {
    c.moveTo(mx + flip * half(y), y);
    c.lineTo(mx - flip * half(y + 22), y + 22);
  }
  c.stroke();
  c.lineWidth = 1.4;
  c.beginPath();
  for (const s of [-1, 1]) {
    for (const [from, reach] of [[0.13, 0.115], [0.3, 0.085]]) {
      c.moveTo(mx, from * H);
      c.lineTo(mx + s * reach * W, 0.595 * H);
    }
  }
  c.stroke();
  c.fillRect(mx + 22, 0.558 * H, 74, 46);
  c.beginPath();
  c.moveTo(mx + 14, 0.56 * H);
  c.lineTo(mx + 59, 0.535 * H);
  c.lineTo(mx + 104, 0.56 * H);
  c.fill();

  await pause();

  // Reeds, tall at the sides and low in the middle
  ink("#00f");
  for (let i = 0; i < 620; i++) {
    if (i % 100 === 99) await pause();
    const x = rnd(-0.02, 1.02);
    const edge = Math.pow(Math.abs(x - 0.52) * 2, 2.2);
    const tall = (0.05 + 0.4 * edge) * rnd(0.45, 1.1) * H;
    const bx = x * W;
    const lean = rnd(-0.24, 0.24) * tall;
    const w = rnd(2.5, 6.5);
    c.beginPath();
    c.moveTo(bx - w, H + 4);
    c.quadraticCurveTo(bx - w * 0.5 + lean * 0.2, H - tall * 0.6, bx + lean, H - tall);
    c.quadraticCurveTo(bx + w * 0.7 + lean * 0.2, H - tall * 0.55, bx + w, H + 4);
    c.fill();
    if (i % 9 === 0 && tall > 0.12 * H) {
      c.beginPath();
      c.ellipse(bx + lean * 0.93, H - tall * 0.95, 6, 25, lean / tall, 0, 7);
      c.fill();
    }
  }
  return el;
}

export async function createSwampScene(canvas: HTMLCanvasElement) {
  const photo = await fetch(still("coast").src).then((r) => r.blob());
  // Only the strip of sky is used. Decoded off the main thread.
  const coast = await createImageBitmap(photo, 0, 0, 640, 192);
  const shapes = await paintShapes();
  await pause();
  return createScene(canvas, FRAGMENT, { shapes, coast }, 1.3e6);
}
