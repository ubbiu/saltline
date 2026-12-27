import { createScene } from "@/lib/shader";

/**
 * The swamp is drawn, not photographed. Silhouettes are painted once into a texture
 * (red: far trees, green: cypresses and mast, blue: reeds), then lit, fogged and
 * reflected in the shader.
 */
const FRAGMENT = `
uniform sampler2D shapes;
const float SHORE = .58;
const float WIDE = 85. / 48.;
const vec3 INK = vec3(.016, .040, .050);
const vec3 MIST = vec3(.30, .47, .44);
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

/* Everything above the water. Called again, upside down, for the reflection. */
vec3 above(vec2 uv) {
  float up = clamp((SHORE - uv.y) / SHORE, 0., 1.);
  vec3 c = mix(vec3(.15, .36, .36), vec3(.018, .048, .105), smoothstep(0., .8, up));

  /* The city you left, glowing behind the trees */
  vec2 city = (uv - vec2(.02, SHORE)) * vec2(1., 1.9);
  c += CORAL * .85 * exp(-dot(city, city) * 8.) * mix(1., .45, push);

  float star = hash(floor(uv * vec2(WIDE, 1.) * 210.));
  c += SALT * step(.9975, star) * up * (.35 + .35 * sin(time * 1.3 + star * 900.));

  vec2 moon = (uv - vec2(.535, .33 - .08 * push)) * vec2(WIDE, 1.);
  float d = length(moon);
  /* Bent by a slower noise, so the clouds never line up into bands */
  vec2 air = uv * vec2(2.6, 5.) + vec2(time * .010, 0.);
  float cloud = drift(air + 1.4 * noise(air * .8 + 4.));
  c += vec3(.80, .95, .86) * (.34 * exp(-d * 3.6) + .42 * exp(-d * 15.));
  c = mix(c, vec3(1.12, 1.06, .94) - .26 * drift(moon * 34. + 2.), smoothstep(.067, .063, d));
  /* Clouds catch the moonlight near it and are only shadows further off */
  vec3 lit = vec3(.05, .11, .15) + vec3(.34, .42, .38) * exp(-d * 5.);
  c = mix(c, lit, smoothstep(.46, .85, cloud) * mix(.35, .7, smoothstep(.05, .2, d)));

  float far = texture2D(shapes, uv + shift(.1)).r;
  c = mix(c, mix(INK, MIST, .30), far);

  /* Fog lies between the far trees and the near ones */
  float bank = drift(vec2(uv.x * 3. - time * .035, uv.y * 8.));
  c = mix(c, MIST, exp(-pow((uv.y - SHORE + .02) / .10, 2.)) * bank * .85);

  float mid = texture2D(shapes, uv + shift(.35)).g;
  c = mix(c, mix(INK, MIST, .07 + .16 * smoothstep(.30, SHORE, uv.y)), mid);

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
    c = above(mirror) * mix(vec3(.74, .84, .82), vec3(.36, .46, .46), near);
    /* Moonlight broken up on the ripples */
    float path = exp(-abs(uv.x - .535) * (26. - 14. * near));
    c += vec3(.85, .95, .84) * .30 * path * smoothstep(.35, 1., wave / (.0032 * (.25 + near)));

    /* Something looks back, and now and then it blinks */
    float awake = seen * step(.06, fract(time * .23));
    vec2 e = (uv - eyes) * vec2(WIDE, 1.);
    e.x = abs(e.x) - .0125;
    float eye = length(e * vec2(1., 1.6));
    c += GLASS * awake * (smoothstep(.0052, .0032, eye) + .35 * exp(-eye * 95.));
  }

  /* Low fog over the water */
  float bank = drift(vec2(uv.x * 2.4 + time * .045, uv.y * 6. - time * .01));
  c = mix(c, MIST * .92, exp(-pow((uv.y - SHORE - .035) / .085, 2.)) * smoothstep(.25, .8, bank) * .72);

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
  gl_FragColor = vec4(c, 1.);
}`;

const W = 2048;
const H = 1156;

function paintShapes() {
  const el = document.createElement("canvas");
  el.width = W;
  el.height = H;
  const c = el.getContext("2d")!;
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
  cypress(0.165 * W, 0.625 * H, 0.1 * H, 22);
  cypress(0.245 * W, 0.6 * H, 0.27 * H, 13);
  cypress(0.425 * W, 0.598 * H, 0.32 * H, 11);
  cypress(0.82 * W, 0.61 * H, 0.2 * H, 17);
  cypress(0.945 * W, 0.68 * H, -80, 42);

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

  // Reeds, tall at the sides and low in the middle
  ink("#00f");
  for (let i = 0; i < 620; i++) {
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

export const createSwampScene = async (canvas: HTMLCanvasElement) =>
  createScene(canvas, FRAGMENT, { shapes: paintShapes() }, 1.3e6);
