import {
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  LinearSRGBColorSpace,
  DoubleSide,
  Mesh,
  Matrix4,
  PerspectiveCamera,
  PlaneGeometry,
  Scene as World,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { garage } from "@/lib/garage";
import { CAR, loadCars, paints, ratioFor, settle, VEIL } from "@/lib/garage-scene";
import { dice, KIT, pause } from "@/lib/paint";
import { context3D, type Scene } from "@/lib/shader";

/**
 * The car you chose, on the causeway out of town, driving at the sun. The car stays put and the road runs under it.
 */

/** Distance between two palms, and how many rows there are */
const GAP = 11;
const ROWS = 7;
const MAX = 1.7e6;

const COMMON = `
precision highp float;
uniform float day, travel, time;
uniform vec3 eye, sun;
${KIT}
vec3 sky(vec3 d) {
  float up = max(d.y, 0.);
  vec3 night = mix(vec3(.34, .22, .43), vec3(.055, .06, .17), smoothstep(0., .5, up));
  vec3 low = mix(vec3(1., .60, .36), vec3(.93, .38, .46), smoothstep(0., .15, up));
  vec3 high = mix(vec3(.58, .32, .58), vec3(.20, .23, .47), smoothstep(.2, .6, up));
  vec3 c = mix(night, mix(low, high, smoothstep(.06, .34, up)), day);
  float a = length(d - sun);
  c += vec3(1., .52, .30) * (.50 * exp(-a * 4.5) + .45 * exp(-a * 15.)) * (.25 + .75 * day);
  return c;
}
/* Long bars of cloud, lit from underneath */
vec3 clouds(vec3 c, vec3 d) {
  vec2 p = d.xz / (d.y + .10);
  float n = drift(p * vec2(.45, 1.5) + vec2(time * .012, 3.));
  float m = smoothstep(.47, .72, n) * smoothstep(.02, .10, d.y) * smoothstep(.75, .25, d.y);
  float near = exp(-length(d - sun) * 2.6);
  vec3 lit = mix(vec3(.17, .13, .29), mix(vec3(.62, .30, .48), vec3(1., .66, .42), near), day);
  return mix(c, lit, m * .75);
}
vec3 haze(vec3 c, vec3 at) {
  vec3 d = at - eye;
  float far = length(d);
  return mix(c, sky(normalize(vec3(d.x, .02 * far, d.z))), 1. - exp(-far * far * .00042));
}
`;

const BACK = {
  vertexShader: `
uniform mat4 unproject;
varying vec3 ray;
void main() {
  vec4 far = unproject * vec4(position.xy, 1., 1.);
  ray = far.xyz / far.w - cameraPosition;
  gl_Position = vec4(position.xy, 1., 1.);
}`,
  fragmentShader: `${COMMON}
varying vec3 ray;
/* The city you are leaving, one window still lit */
vec3 town(vec3 c, vec3 d) {
  float x = d.x / -d.z, y = d.y / -d.z;
  float i = floor(x * 46.), f = fract(x * 46.);
  float hump = exp(-pow((x + .46) / .17, 2.)) + .25 * exp(-pow((x - .62) / .16, 2.));
  float tall = hump * (.035 + .085 * hash(vec2(i, 2.))) * step(.08, f);
  if (y > tall || d.z > 0.) return c;
  c = mix(c, mix(vec3(.13, .09, .23), vec3(.52, .27, .42), day), .88 - y * 2.);
  vec2 cell = vec2(x * 46. * 4., y * 210.);
  float on = step(.93, hash(floor(cell) + 9.)) * step(.3, fract(cell.x)) * step(.4, fract(cell.y));
  c += LAMP * on * .75 * (1. - day);
  vec2 w = vec2(x + .40, y - .038);
  c = mix(c, vec3(1., .84, .52), step(abs(w.x), .0030) * step(abs(w.y), .0038));
  return c + LAMP * .55 * exp(-length(w) * 130.);
}
void main() {
  vec3 d = normalize(ray), c;
  if (d.y > 0.) {
    c = sky(d);
    vec2 g = d.xy / max(-d.z, .1) * 170.;
    float star = scatter(floor(g) + 60.);
    c += SALT * step(.996, star) * smoothstep(.45, .1, length(fract(g) - .5)) * (1. - day) * smoothstep(.05, .3, d.y);
    float a = length(d - sun), px = fwidth(a);
    c = mix(c, mix(vec3(1., .62, .38), vec3(1., .90, .66), smoothstep(-.06, .06, d.y - sun.y)), smoothstep(px, -px, a - .068));
    c = town(clouds(c, d), d);
  } else {
    float t = (eye.y + 1.4) / max(-d.y, .0015);
    vec3 at = eye + d * t;
    vec2 q = vec2(at.x, at.z - travel);
    float calm = 1. / (1. + t * .05);
    vec2 slope = vec2(noise(q * vec2(.7, 2.2) + time * .5) - .5, noise(q * vec2(1.1, 3.1) - time * .6) - .5);
    vec3 r = normalize(vec3(d.x + slope.x * .22 * calm, -d.y + .03 + abs(slope.y) * .30 * calm, d.z));
    c = sky(r) * mix(vec3(.50, .50, .62), vec3(.86, .74, .80), smoothstep(-.25, 0., d.y));
    /* The sun's path over the water */
    float path = exp(-pow((d.x / -d.z - sun.x / -sun.z) / (.035 + .20 * -d.y), 2.));
    float chop = noise(vec2(q.x * 1.6, q.y * 5.) + time * vec2(.4, .9));
    c += vec3(1., .66, .38) * path * (.25 + .95 * smoothstep(.55, .75, chop)) * day * smoothstep(-.01, .04, sun.y);
    c = mix(c, sky(vec3(d.x, .004, d.z)), smoothstep(-.035, 0., d.y) * .8);
  }
  gl_FragColor = vec4(c, 1.);
}`,
};

const FLAT = `varying vec3 at; void main() { at = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); }`;

const ROAD = {
  vertexShader: FLAT,
  fragmentShader: `${COMMON}
uniform float ahead;
varying vec3 at;
void main() {
  vec2 q = vec2(at.x, at.z - travel);
  float px = fwidth(at.x), pz = fwidth(at.z), far = smoothstep(.05, .9, pz);
  float grit = noise(q * 9.) * (1. - far) + .5 * far;
  vec3 c = mix(vec3(.105, .085, .150), vec3(.24, .165, .215), day) * (.80 + .4 * grit);
  /* Damp, so it holds some of the sky */
  vec3 v = normalize(at - eye);
  float damp = smoothstep(.35, .75, noise(q * vec2(.9, .22))) * (1. - far * .5);
  vec3 r = normalize(vec3(v.x + (noise(q * 5.) - .5) * .05, -v.y + .02, v.z));
  c = mix(c, sky(r), (.10 + .55 * pow(1. + v.y, 8.)) * (.45 + .55 * damp));

  float dash = smoothstep(.5 + pz * .2, .5 - pz * .2, abs(fract(q.y / 5.5) - .5) * 2.);
  float line = smoothstep(.055 + px, .055 - px, abs(at.x)) * mix(dash, .5, far);
  line = max(line, smoothstep(.05 + px, .05 - px, abs(abs(at.x) - 3.1)) * .8);
  c = mix(c, mix(vec3(.62, .56, .66), vec3(1., .84, .70), day), line * .8);

  /* Under the car, and its long shadow towards you */
  vec2 k = vec2(at.x - 1.25, at.z - ahead);
  float under = length(max(abs(k) - vec2(.50, 1.05), 0.));
  float along = clamp(k.y, 0., 7.);
  float shadow = smoothstep(.75 + along * .08, .55 - along * .04, abs(k.x - along * .07)) * step(0., k.y) * smoothstep(7., 0., k.y);
  c *= 1. - .82 * exp(-under * under * 9.);
  c *= 1. - .38 * shadow * day;
  /* Brake lights on the damp road */
  c += vec3(1., .12, .18) * .22 * exp(-pow(k.x / .8, 2.) - pow((k.y - 1.9) / .8, 2.)) * (1. - .6 * day);
  gl_FragColor = vec4(haze(c, at), 1.);
}`,
};

/* Palms, lamp posts, walls and tubes: solid shapes that repeat along the road */
const PASSING = {
  vertexShader: `
attribute vec4 look;
uniform float travel;
varying vec3 at;
varying vec4 kind;
void main() {
  vec3 p = position;
  if (look.w > .5) p.z += mod(travel, ${GAP.toFixed(1)});
  at = p;
  kind = look;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
  fragmentShader: `${COMMON}
varying vec3 at;
varying vec4 kind;
void main() {
  vec3 dark = mix(vec3(.050, .040, .090), vec3(.17, .095, .17), day);
  vec3 d = normalize(at - eye);
  /* Sun coming round the edges */
  dark += vec3(1., .45, .28) * .20 * day * exp(-length(d - sun) * 4.);
  vec3 c = haze(dark, at);
  float off = 1. - .85 * smoothstep(.35, .7, day);
  if (kind.x > 0.) c = mix(c, kind.rgb * mix(1.05, .8, 1. - off), kind.x > .5 || kind.y > .5 ? max(off, .22) : 0.);
  gl_FragColor = vec4(c, 1.);
}`,
};

const BODY = {
  vertexShader: CAR.vertexShader,
  fragmentShader: `${COMMON}
uniform vec3 paint;
varying vec3 at, facing;
varying float along, made;
void main() {
  vec3 v = normalize(eye - at), n = normalize(facing), r = reflect(-v, n);
  float graze = pow(1. - max(0., dot(n, v)), 4.);
  float m = floor(made + .5), gloss = 1.;
  vec3 base = paint;
  if (m == 1.) { base = vec3(.115, .100, .165); gloss = .35; }
  else if (m == 2.) { base = vec3(.050, .045, .075); gloss = .10; }
  else if (m == 3.) { base = vec3(.62, .60, .70); gloss = .7; }
  else if (m == 4.) { base = vec3(.060, .055, .110); gloss = 1.5; }
  else if (m == 5.) { base = vec3(.92, .87, .84); }
  vec3 fill = mix(vec3(.46, .42, .62), vec3(.66, .54, .62), day);
  vec3 c = base * fill * (.62 + .45 * max(0., dot(n, v)) + .30 * max(0., n.y));
  c += base * vec3(1., .66, .42) * 1.1 * day * max(0., dot(n, sun));
  c += sky(normalize(vec3(r.x, abs(r.y) + .02, r.z))) * gloss * (.10 + .75 * graze);
  c += vec3(1., .60, .36) * day * gloss * exp(-length(r - sun) * 5.) * .7;
  if (m == 6.) c = vec3(1., .16, .22);
  if (m == 7.) c = vec3(1., .86, .60);
  c *= smoothstep(-.02, .22, at.y) * .5 + .5;
  gl_FragColor = vec4(haze(c, at), 1.);
}`,
};

/** Everything beside the road, as one shape. `look` is the light's colour, then whether it moves. */
function roadside() {
  const pos: number[] = [];
  const look: number[] = [];
  type P = [number, number, number];
  let kind = [0, 0, 0, 1];
  const quad = (a: P, b: P, c: P, d: P) => {
    for (const p of [a, b, c, a, c, d]) {
      pos.push(...p);
      look.push(...kind);
    }
  };
  const box = (x: number, y: number, z: number, w: number, h: number, d: number) => {
    const [a, b, c, e, f, g] = [x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2];
    quad([a, c, g], [b, c, g], [b, e, g], [a, e, g]);
    quad([a, e, g], [b, e, g], [b, e, f], [a, e, f]);
    quad([a, c, f], [a, c, g], [a, e, g], [a, e, f]);
    quad([b, c, f], [b, c, g], [b, e, g], [b, e, f]);
  };
  const rnd = dice(41);

  const palm = (x: number, z: number, tall: number) => {
    const lean = rnd(-0.5, 0.5);
    const top: P = [x + lean, tall, z];
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const [s, t] = [i / steps, (i + 1) / steps];
      const w = (k: number) => 0.13 - 0.06 * k;
      const mid = (k: number) => x + lean * k * k;
      quad([mid(s) - w(s), tall * s, z], [mid(s) + w(s), tall * s, z], [mid(t) + w(t), tall * t, z], [mid(t) - w(t), tall * t, z]);
    }
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2 + rnd(-0.15, 0.15);
      const long = rnd(1.5, 2.1);
      const rise = rnd(0.25, 0.75);
      const out = (k: number): P => [
        top[0] + Math.cos(a) * long * k,
        top[1] + rise * k * 1.8 - (rise + 1.15) * k * k * 1.5,
        top[2] + Math.sin(a) * long * k * 0.8,
      ];
      // Leaflets hanging from a bent spine
      for (let k = 0; k < 14; k++) {
        const [s, t] = [k / 14, (k + 1) / 14];
        const [p, q] = [out(s), out(t)];
        const drop = 0.10 + 0.52 * Math.sin(Math.PI * (0.12 + 0.86 * s));
        quad(p, q, [q[0] + 0.02, q[1] - 0.05, q[2]], [p[0] - Math.cos(a) * 0.02, p[1] - 0.05, p[2]]);
        quad(p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, p[2]], [q[0] + Math.cos(a) * 0.16, q[1] - drop, q[2] + 0.1], [q[0] + Math.cos(a) * 0.12, q[1] - drop, q[2] + 0.1]);
      }
    }
  };

  for (let i = 0; i < ROWS; i++) {
    // The nearest row starts behind you.
    const z = 3 - i * GAP;
    // Every row is the same, so one can take the place of the next without a jump.
    for (const side of [-1, 1]) {
      kind = [0, 0, 0, 1];
      const post = side * 3.75;
      const at = z - GAP / 2;
      box(post, 0, at, 0.09, 4.1, 0.09);
      box(post - side * 0.55, 4.05, at, 1.2, 0.07, 0.09);
      kind = [1, 0.76, 0.4, 1];
      box(post - side * 0.95, 3.98, at, 0.45, 0.07, 0.14);
    }
  }
  // Same tree in every row, for the same reason.
  const before = pos.length;
  kind = [0, 0, 0, 1];
  palm(-5.1, 3, 5.2);
  palm(5.3, 0.5, 4.5);
  const [tree, how] = [pos.slice(before), look.slice(before * (4 / 3))];
  for (let i = 1; i < ROWS; i++) {
    for (let k = 0; k < tree.length; k += 3) pos.push(tree[k], tree[k + 1], tree[k + 2] - i * GAP);
    for (const v of how) look.push(v);
  }
  // Low walls, with the bridge's tubes along them
  for (const side of [-1, 1]) {
    kind = [0, 0, 0, 0];
    box(side * 3.6, -0.6, -60, 0.22, 1.0, 150);
    kind = side < 0 ? [0.31, 0.88, 0.75, 0] : [1, 0.27, 0.5, 0];
    box(side * 3.47, 0.27, -60, 0.05, 0.05, 150);
  }

  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("look", new BufferAttribute(new Float32Array(look), 4));
  return g;
}

const ease = (from: number, to: number, p: number) => {
  const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export async function createSunriseScene(canvas: HTMLCanvasElement): Promise<Scene | null> {
  const context = context3D(canvas);
  if (!context) return null;
  const models = await loadCars();
  await pause();
  const sides = roadside();
  await pause();

  const renderer = new WebGLRenderer({ canvas, context });
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.outputColorSpace = LinearSRGBColorSpace;
  const world = new World();
  const camera = new PerspectiveCamera(34, 1, 0.3, 260);

  const shared = {
    day: { value: 0 },
    travel: { value: 0 },
    time: { value: 0 },
    eye: { value: new Vector3() },
    sun: { value: new Vector3() },
  };
  const paint = { value: paints[0].clone() };
  const ahead = { value: 0 };
  const unproject = { value: new Matrix4() };
  const pose = { value: new Matrix4() };

  const add = (shape: BufferGeometry, material: ShaderMaterial, order: number) => {
    const mesh = new Mesh(shape, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    world.add(mesh);
    return mesh;
  };
  // The nearest things first: whatever they cover is never worked out.
  const body = new ShaderMaterial({ ...BODY, uniforms: { ...shared, pose, paint, side: { value: 1 } }, side: DoubleSide });
  const cars = models.map((shape) => add(shape, body, 0));
  add(sides, new ShaderMaterial({ ...PASSING, uniforms: shared, side: DoubleSide }), 1);
  const road = add(new PlaneGeometry(7.3, 150), new ShaderMaterial({ ...ROAD, uniforms: { ...shared, ahead } }), 2);
  road.rotation.x = -Math.PI / 2;
  road.position.z = -65;
  add(new PlaneGeometry(2, 2), new ShaderMaterial({ ...BACK, uniforms: { ...shared, unproject }, depthWrite: false }), 3);
  const veil = { ...shared, stage: { value: new Vector2() }, fog: { value: 0 } };
  const fog = add(new PlaneGeometry(2, 2), new ShaderMaterial({ ...VEIL, uniforms: veil, transparent: true, depthTest: false }), 9);

  await settle(renderer, world, camera, MAX);

  let [w, h, ratio] = [0, 0, 0];
  return {
    draw(time, view) {
      const { clientWidth, clientHeight } = canvas;
      if (!clientWidth || !clientHeight) return;
      const wanted = ratioFor(clientWidth, clientHeight, MAX);
      if (w !== clientWidth || h !== clientHeight || ratio !== wanted) {
        [w, h, ratio] = [clientWidth, clientHeight, wanted];
        renderer.setPixelRatio(ratio);
        renderer.setSize(w, h, false);
      }
      const p = view.push;
      const still = Boolean(view.still);
      shared.time.value = time % 1000;
      shared.travel.value = still ? 4 : (time * 9) % (GAP * 500);
      shared.day.value = 0.12 + 0.88 * ease(0.08, 0.72, p);

      // The sun comes up as you scroll, and at the end the car goes on without you.
      const upright = w / h < 0.8;
      shared.sun.value.set(upright ? -0.02 : -0.05, -0.075 + (upright ? 0.14 : 0.175) * ease(0.04, 0.85, p), -1).normalize();
      const gone = ease(0.5, 0.95, p);
      ahead.value = -11 * gone;
      const bob = still ? 0 : Math.sin(time * 9) * 0.006 + Math.sin(time * 3.7) * 0.006;
      pose.value.makeRotationY(Math.PI + (still ? 0 : Math.sin(time * 0.5) * 0.02)).setPosition(1.25, bob, ahead.value);
      cars.forEach((car, i) => (car.visible = i === garage.mine));
      paint.value.copy(paints[garage.paints[garage.mine]]);

      const wide = w / h;
      camera.aspect = wide;
      camera.fov = upright ? 46 : 34;
      const swing = 1 - ease(0, 0.6, p);
      camera.position.set((upright ? 1.0 : 0.2) + view.lookX * 0.25 - swing * (upright ? 0.5 : 1.5), 1.75 + 0.5 * gone - view.lookY * 0.08, upright ? 6 : 5.9);
      camera.lookAt(upright ? 1.0 : -0.1, 1.05 + 0.4 * gone, -4);
      camera.setViewOffset(w, h, 0, h * (upright ? 0.17 : 0.10), w, h);
      camera.updateMatrixWorld();
      unproject.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
      shared.eye.value.copy(camera.position);

      veil.fog.value = view.fog;
      veil.stage.value.set(canvas.width, canvas.height);
      fog.visible = view.fog > 0;
      renderer.render(world, camera);
    },
  };
}
