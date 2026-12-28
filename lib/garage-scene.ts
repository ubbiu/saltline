import { BASE } from "./base";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  LinearSRGBColorSpace,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene as World,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from "three";
import { carAt, garage, PAINTS } from "@/lib/garage";
import { pause } from "@/lib/paint";
import { context3D, FOG, type Scene } from "@/lib/shader";
import { nextFrame, resize } from "@/lib/warm";

/**
 * A dark showroom under one tube light. Three cars stand on a carousel, each on its own turntable.
 * The wet floor mirrors them: every car is drawn a second time, upside down, below a see-through floor.
 */

/** Middle of the carousel to a car, in car-sized metres */
const RADIUS = 3.5;
const WALL = 11;
const MAX = 2.1e6;
const TUBE = { half: 2.3, y: 2.36, z: -0.9 };

const COMMON = `
precision highp float;
uniform float light, time;
uniform vec3 eye;
const vec3 TUBE = vec3(${TUBE.half.toFixed(2)}, ${TUBE.y.toFixed(2)}, ${TUBE.z.toFixed(2)});
const vec3 GLOW = vec3(1., .90, .80);
const vec3 PINK = vec3(1., .27, .50);
const vec3 GLASS = vec3(.31, .88, .75);
const vec3 LAMP = vec3(1., .72, .30);

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}

/* Light from the whole length of the tube */
float lit(vec3 p, vec3 n) {
  float sum = 0.;
  for (int i = -1; i <= 1; i++) {
    vec3 to = vec3(float(i) * TUBE.x * .72, TUBE.yz) - p;
    float d2 = dot(to, to);
    sum += max(0., dot(n, to) / sqrt(d2)) / (1. + d2 * .22);
  }
  return sum * light;
}

/* Its reflection in something smooth */
float streak(vec3 p, vec3 r, float sharp) {
  if (r.y < .02) return 0.;
  vec3 hit = p + r * (TUBE.y - p.y) / r.y;
  vec2 d = vec2(max(abs(hit.x) - TUBE.x, 0.), hit.z - TUBE.z);
  return exp(-dot(d, d) * sharp) * light;
}

/* The back wall: the elevator you came down in, and a roller door with the city's light under it */
vec3 wall(vec2 p) {
  vec3 c = vec3(.095, .072, .150) * (.65 + .5 * noise(p * vec2(.6, 2.2)));
  c *= 1. - .35 * smoothstep(.05, .0, abs(fract(p.x / 3.1) - .5) * 3.1);
  c += vec3(.20, .15, .19) * light * exp(-pow(p.x / 5.5, 2.) - pow((p.y - 2.6) / 2.4, 2.));

  vec2 q = p - vec2(5., 0.);
  float in_ = step(abs(q.x), 3.1) * step(p.y, 4.);
  float slat = fract(p.y * 3.);
  c = mix(c, vec3(.120, .085, .175) * (.55 + .75 * slat) + PINK * .10 * exp(-p.y * 1.1), in_);
  float gap = step(abs(q.x), 3.1) * smoothstep(.42, .36, p.y);
  c = mix(c, mix(vec3(1., .52, .56), LAMP, .35 * noise(p * 1.4)), gap);
  float side = max(abs(q.x) - 3.1, 0.);
  c += mix(PINK, vec3(1., .48, .42), .5) * .60 * exp(-max(p.y - .4, 0.) * 1.5 - side * 1.1);

  q = p - vec2(-3.9, 0.);
  float shaft = step(abs(q.x), 1.25) * step(p.y, 3.4);
  vec3 cab = LAMP * (.50 + .38 * smoothstep(3.4, 1., p.y)) * (.86 + .14 * step(.06, abs(abs(q.x) - .62)));
  c = mix(c, mix(cab, vec3(.10, .08, .15), smoothstep(.70, .74, abs(q.x))), shaft);
  c += LAMP * .30 * exp(-length(max(abs(q - vec2(0., 1.5)) - vec2(.7, 1.6), 0.)) * 1.1) * (1. - shaft);
  float neon = length(vec2(abs(q.x) - 1.45, max(p.y - 4.2, 0.)));
  c = mix(c, GLASS * 1.1, smoothstep(.065, .035, neon));
  c += GLASS * .36 * exp(-neon * 2.4);
  return c * smoothstep(7.5, 3.5, p.y);
}
`;

export const CAR = {
  vertexShader: `
attribute float part;
uniform mat4 pose;
uniform float side;
varying vec3 at, facing;
varying float along, made;
void main() {
  vec4 w = pose * vec4(position, 1.);
  at = w.xyz;
  facing = mat3(pose) * normal;
  along = position.z;
  made = part;
  gl_Position = projectionMatrix * viewMatrix * vec4(w.x, w.y * side, w.z, 1.);
}`,
  fragmentShader: `${COMMON}
uniform vec3 paint, before;
uniform float wipe, side;
varying vec3 at, facing;
varying float along, made;
void main() {
  /* The mirrored car is lit as if seen from under the floor */
  vec3 v = normalize(vec3(eye.x, eye.y * side, eye.z) - at), n = normalize(facing), r = reflect(-v, n);
  float graze = pow(1. - max(0., dot(n, v)), 4.);

  /* New paint runs from the nose to the tail, with a bright edge */
  float line = 1.55 - wipe * 3.1;
  vec3 coat = mix(before, paint, smoothstep(line - .05, line + .05, along));
  float edge = exp(-abs(along - line) * 16.) * step(.001, wipe) * step(wipe, .999);

  float m = floor(made + .5);
  vec3 base = coat;
  float gloss = 1., rough = 9.;
  if (m == 1.) { base = vec3(.115, .100, .165); gloss = .35; rough = 3.; }
  else if (m == 2.) { base = vec3(.050, .045, .075); gloss = .12; rough = 2.; }
  else if (m == 3.) { base = vec3(.62, .60, .70); gloss = .8; rough = 5.; }
  else if (m == 4.) { base = vec3(.060, .055, .110); gloss = 1.1; rough = 14.; }
  else if (m == 5.) { base = vec3(.92, .87, .84); }

  /* The room gives a little back from where you stand, so a colour reads as itself */
  float fill = .30 + .42 * max(0., dot(n, v)) * (.4 + .6 * light);
  vec3 c = base * (fill * smoothstep(9., 1., length(at.xz)) + .10 + .80 * lit(at, n));
  /* What the bodywork mirrors: dark floor below, the pink door and the green shaft behind */
  vec3 room = mix(vec3(.05, .04, .09), vec3(.20, .14, .30), smoothstep(-.15, .35, r.y));
  float level = exp(-pow((r.y - .08) * 3.6, 2.));
  room += PINK * .75 * level * smoothstep(.2, .95, dot(r, normalize(vec3(.40, 0., -.9))));
  room += GLASS * .55 * level * smoothstep(.55, 1., dot(r, normalize(vec3(-.34, 0., -.9))));
  c += room * gloss * (.16 + .84 * graze);
  c += GLOW * streak(at, r, rough) * gloss * .85;
  c += PINK * .20 * graze * smoothstep(.2, -.8, n.z);
  if (m == 6.) c = vec3(1., .16, .22);
  if (m == 7.) c = vec3(1., .86, .60);
  if (m == 0.) c += (paint * .6 + .4) * edge;

  c *= smoothstep(-.02, .22, at.y) * .5 + .5;
  if (side < 0.) c *= exp(-at.y * .9);
  gl_FragColor = vec4(c, 1.);
}`,
};

const FLAT = `varying vec3 at; void main() { at = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); }`;

const FLOOR = {
  vertexShader: FLAT,
  fragmentShader: `${COMMON}
uniform vec3 cars[3], paint;
varying vec3 at;
void main() {
  vec3 v = normalize(eye - at);
  float px = fwidth(length(at.xz));
  float worn = noise(at.xz * 1.3) * .6 + noise(at.xz * 4.7) * .4;
  float damp = smoothstep(.35, .7, noise(at.xz * .55 + 3.));
  vec3 c = vec3(.105, .080, .150) * (.7 + .6 * worn);
  c *= .30 + 1.15 * lit(at, vec3(0., 1., 0.));

  float shade = 1.;
  for (int i = 0; i < 3; i++) {
    vec2 q = at.xz - cars[i].xy;
    float a = cars[i].z;
    q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
    float d = length(max(abs(q) - vec2(.42, 1.02), 0.));
    shade *= 1. - .88 * exp(-d * d * 7.);
  }
  c *= shade;

  /* Turntables, with the one under the light switched on */
  for (int i = 0; i < 3; i++) {
    float d = length(at.xz - cars[i].xy), front = smoothstep(1.2, .0, length(cars[i].xy));
    float ring = smoothstep(.028 + px, .012, abs(d - 1.72));
    c += mix(vec3(.16, .12, .22), GLASS, front) * ring;
    c += (GLASS * .13 * exp(-abs(d - 1.72) * 5.) + paint * .10 * exp(-max(d - 1., 0.) * 1.4) * light) * front;
  }

  /* Mirror image of the wall and the tube, broken up by the wet */
  vec3 n = normalize(vec3((noise(at.xz * vec2(5., 2.)) - .5) * .030, 1., (noise(at.xz * vec2(4., 3.) + 9.) - .5) * .05));
  vec3 r = reflect(-v, n);
  float graze = .16 + .84 * pow(1. - max(0., v.y), 3.);
  if (r.z < -.02) c += wall((at + r * (-${WALL.toFixed(1)} - at.z) / r.z).xy) * graze * (.45 + .40 * damp) * (.35 + .65 * shade);
  c += GLOW * streak(at, r, 14.) * .55 * shade * smoothstep(2.8, 1.2, at.z);

  gl_FragColor = vec4(c, mix(.80, .60, damp));
}`,
};

const BACK = {
  vertexShader: FLAT,
  fragmentShader: `${COMMON}
varying vec3 at;
void main() { gl_FragColor = vec4(wall(at.xy), 1.); }`,
};

const LIGHT = {
  vertexShader: FLAT,
  fragmentShader: `${COMMON}
varying vec3 at;
void main() {
  vec2 p = vec2(max(abs(at.x) - TUBE.x, 0.), at.y - TUBE.y);
  float d = length(p), px = fwidth(at.y);
  float core = smoothstep(.045 + px, .045 - px, d);
  /* Housing above, and the two wires it hangs on */
  float top = smoothstep(px, -px, abs(at.y - TUBE.y - .11) - .045) * step(abs(at.x), TUBE.x + .08);
  float wire = smoothstep(.012 + px, .012 - px, abs(abs(at.x) - 1.7)) * step(TUBE.y + .1, at.y);
  float a = max(max(core, top), wire * .8);
  vec3 c = mix(vec3(.05, .04, .08), mix(vec3(.22, .19, .28), vec3(1., .97, .92), light), core);
  float glow = (.42 * exp(-d * 3.4) + .10 * exp(-d * .9)) * light;
  gl_FragColor = vec4(c * a + GLOW * glow, a);
}`,
};

export const VEIL = {
  vertexShader: `void main() { gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: `precision highp float;
uniform vec2 stage;
uniform float time, fog;
${FOG}
void main() { gl_FragColor = fogLayer(); }`,
};

type Models = BufferGeometry[];
let models: Promise<Models> | null = null;
/** Fetched once: the garage and the sunrise share them. */
export function loadCars() {
  models ??= unpack();
  models.catch(() => (models = null));
  return models;
}

async function unpack(): Promise<Models> {
  const file = await fetch(`${BASE}/cars/cars.bin`).then((r) => {
    if (!r.ok) throw new Error("cars.bin");
    return r.arrayBuffer();
  });
  const head = new DataView(file).getUint32(0, true);
  const list = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, head))) as {
    points: number;
    triangles: number;
    place: number;
    facing: number;
    index: number;
  }[];
  const base = 4 + head;
  return list.map((car) => {
    const packed = new Int16Array(file, base + car.place, car.points * 4);
    const position = new Float32Array(car.points * 3);
    const part = new Float32Array(car.points);
    for (let i = 0; i < car.points; i++) {
      for (let k = 0; k < 3; k++) position[i * 3 + k] = packed[i * 4 + k] / 8192;
      part[i] = packed[i * 4 + 3];
    }
    const normal = new Float32Array(car.points * 3);
    const turned = new Int8Array(file, base + car.facing, car.points * 4);
    for (let i = 0; i < car.points; i++) for (let k = 0; k < 3; k++) normal[i * 3 + k] = turned[i * 4 + k] / 127;
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(position, 3));
    g.setAttribute("normal", new BufferAttribute(normal, 3));
    g.setAttribute("part", new BufferAttribute(part, 1));
    g.setIndex(new BufferAttribute(new Uint16Array(file, base + car.index, car.triangles * 3), 1));
    return g;
  });
}

// Colours are written as they should appear on screen, as in every other scene here.
export const paints = PAINTS.map(({ colour }) => new Color().setStyle(colour, LinearSRGBColorSpace));

export const ratioFor = (w: number, h: number, maxPixels: number) =>
  Math.min(devicePixelRatio, 1.5, Math.sqrt(maxPixels / (w * h)));

/** Compiles and draws each part once, a frame apart, so the first real picture has nothing left to prepare. */
export async function settle(renderer: WebGLRenderer, world: World, camera: PerspectiveCamera, maxPixels: number) {
  const parts = [...world.children];
  for (const part of parts) {
    await nextFrame();
    await renderer.compileAsync(part, camera, world);
  }
  for (const part of parts) part.visible = false;
  for (const part of parts) {
    await nextFrame();
    part.visible = true;
    renderer.render(world, camera);
    part.visible = false;
  }
  for (const part of parts) part.visible = true;

  const { domElement: canvas } = renderer;
  const { clientWidth: w, clientHeight: h } = canvas;
  if (w && h) {
    const ratio = ratioFor(w, h, maxPixels);
    await resize(canvas, Math.floor(w * ratio), Math.floor(h * ratio));
  }
  await nextFrame();
}

export async function createGarageScene(canvas: HTMLCanvasElement): Promise<Scene | null> {
  const context = context3D(canvas);
  if (!context) return null;
  // One piece of work per frame, so the scroll keeps moving meanwhile.
  const models = await loadCars();
  await pause();

  const renderer = new WebGLRenderer({ canvas, context });
  // Reading the logs back would hold up the page.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setClearColor(0x0a0814, 1);
  const world = new World();
  const camera = new PerspectiveCamera(30, 1, 0.5, 60);

  const shared = {
    light: { value: 1 },
    time: { value: 0 },
    eye: { value: new Vector3() },
  };
  const slots = [new Vector3(), new Vector3(), new Vector3()];
  const front = { value: paints[garage.paints[0]].clone() };

  const add = (shape: BufferGeometry, material: ShaderMaterial, order: number) => {
    const mesh = new Mesh(shape, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    world.add(mesh);
    return mesh;
  };

  const cars = models.map((shape, i) => {
    const paint = paints[garage.paints[i]];
    const own = {
      pose: { value: new Matrix4() },
      paint: { value: paint.clone() },
      before: { value: paint.clone() },
      wipe: { value: 1 },
    };
    // Mirror image first, then the floor over it, then the car itself
    for (const side of [-1, 1]) {
      const material = new ShaderMaterial({ ...CAR, uniforms: { ...shared, ...own, side: { value: side } }, side: DoubleSide });
      // Drawn with the see-through things, to keep this order.
      material.transparent = true;
      add(shape, material, side < 0 ? 1 : 3);
    }
    return { ...own, shown: garage.paints[i], since: -10 };
  });

  const back = add(new PlaneGeometry(60, 9), new ShaderMaterial({ ...BACK, uniforms: shared }), 0);
  back.position.set(0, 4.5, -WALL);
  const floor = add(
    new PlaneGeometry(60, WALL + 20),
    new ShaderMaterial({ ...FLOOR, uniforms: { ...shared, cars: { value: slots }, paint: front }, transparent: true }),
    2,
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 10 - WALL / 2;
  const tube = add(
    new PlaneGeometry(14, 9),
    new ShaderMaterial({ ...LIGHT, uniforms: shared, transparent: true, depthWrite: false, premultipliedAlpha: true }),
    4,
  );
  tube.position.set(0, TUBE.y, TUBE.z);
  const veil = { ...shared, stage: { value: new Vector2() }, fog: { value: 0 } };
  const fog = add(new PlaneGeometry(2, 2), new ShaderMaterial({ ...VEIL, uniforms: veil, transparent: true, depthTest: false }), 9);

  await settle(renderer, world, camera, MAX);

  const full = new Vector4();
  let still = false;
  return {
    draw(time, view) {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      const ratio = ratioFor(w, h, MAX);
      renderer.getViewport(full);
      if (full.z !== w || full.w !== h || renderer.getPixelRatio() !== ratio) {
        renderer.setPixelRatio(ratio);
        renderer.setSize(w, h, false);
      }
      still = Boolean(view.still);

      const p = view.push;
      // The tube takes two goes to catch.
      const on = still ? 1 : Math.min(1, Math.max(0, p / 0.05));
      shared.light.value = on >= 1 ? 1 : on < 0.25 ? on * 1.6 : on < 0.55 ? 0.4 - (on - 0.25) * 0.9 : 0.13 + (on - 0.55) * 1.933;
      shared.time.value = time % 1000;

      const turn = still ? Math.round(carAt(p)) : carAt(p);
      cars.forEach((car, i) => {
        const wanted = garage.paints[i];
        if (wanted !== car.shown) {
          // Start from whatever is on the car now, even halfway through the last change.
          car.before.value.lerpColors(car.before.value, car.paint.value, car.wipe.value);
          car.paint.value.copy(paints[wanted]);
          car.shown = wanted;
          car.since = time;
        }
        car.wipe.value = still ? 1 : Math.min(1, (time - car.since) / 0.9);

        const a = ((i - turn) * Math.PI * 2) / 3;
        const x = Math.sin(a) * RADIUS;
        const z = (Math.cos(a) - 1) * RADIUS;
        const yaw = 0.72 + i * 0.5 * (still ? 0 : 1) + garage.turns[i] + (still ? 0 : time * 0.32);
        car.pose.value.makeRotationY(yaw).setPosition(x, 0, z);
        slots[i].set(x, z, yaw);
      });
      const lead = cars[Math.round(turn)];
      front.value.lerpColors(lead.before.value, lead.paint.value, lead.wipe.value);

      const wide = w / h;
      const upright = wide < 0.8;
      const reach = 2 * Math.tan((camera.fov * Math.PI) / 360);
      const enter = 1 - Math.min(1, p / 0.14);
      const away = Math.max(upright ? 0 : 8.1, 3.15 / (reach * wide)) * (1 + (still ? 0 : 0.4 * enter * enter));
      camera.aspect = wide;
      camera.position.set(view.lookX * 0.45, 1.55 - view.lookY * 0.12, away);
      camera.lookAt(0, upright ? 0.72 : 0.84, 0);
      // Leaves room for the words below.
      camera.setViewOffset(w, h, 0, h * (!upright ? 0.12 : h < 640 ? 0.2 : 0.1), w, h);
      camera.updateMatrixWorld();
      shared.eye.value.copy(camera.position);

      veil.fog.value = view.fog;
      veil.stage.value.set(canvas.width, canvas.height);
      fog.visible = view.fog > 0;
      renderer.render(world, camera);
    },
  };
}
