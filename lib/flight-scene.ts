import { FOG } from "@/lib/shader";
import { nextFrame } from "@/lib/warm";

/**
 * The flight in from the sea. The two photographs are stood up as reliefs, near things nearer, and a camera
 * flies down through the first, into the fog, and out over the second. At either end the camera is exactly
 * where the photograph was taken, so the plain picture can take over unnoticed.
 */

type Point = [number, number];
type Shape = { near: number | [number, number][]; at: Point[] };
type Relief = {
  /** Height of the horizon in the picture */
  horizon: number;
  /** Where the camera heads */
  heart: Point;
  /** Things standing on the ground, far to near. `near` is 1 at the bottom edge and 0 at the horizon. */
  shapes: Shape[];
  water: Point[];
};

/** Nearness of whatever meets the ground at height `y`. */
const foot = (horizon: number, y: number) => (y - horizon) / (1 - horizon);
const box = (near: number, x0: number, y0: number, x1: number, y1: number): Shape => ({
  near,
  at: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]],
});

const c = (y: number) => foot(0.3, y);
const COAST: Relief = {
  horizon: 0.3,
  heart: [0.715, 0.56],
  shapes: [
    // Everything far off moves as one, or towers would lean on their own feet.
    { near: [[0, 0.012], [0.19, c(0.385)], [0.52, c(0.385)]], at: [[0, 0.225], [0.52, 0.225], [0.52, 0.385], [0.15, 0.385], [0, 0.31]] },
    box(c(0.385), 0.5, 0.29, 1.6, 0.385),
    { near: c(0.385), at: [[0.505, 0.23], [0.525, 0.18], [0.55, 0.2], [0.58, 0.175], [0.6, 0.19], [0.612, 0.155], [0.625, 0.14], [0.64, 0.06], [0.65, 0.06], [0.668, 0.16], [0.68, 0.19], [0.7, 0.2], [0.705, 0.16], [0.76, 0.16], [0.768, 0.385], [0.505, 0.385]] },
    box(c(0.385), 0.77, 0.225, 1.6, 0.385),
    box(c(0.405), 0.584, 0.295, 0.632, 0.405),
    box(c(0.4), 0.647, 0.284, 0.7, 0.4),
    box(c(0.41), 0.698, 0.304, 0.756, 0.41),
    { near: c(0.45), at: [[0.484, 0.35], [0.503, 0.305], [0.522, 0.35], [0.522, 0.45], [0.484, 0.45]] },
    box(c(0.47), 0.393, 0.306, 0.436, 0.47),
    box(c(0.475), 0.628, 0.383, 0.696, 0.475),
    box(c(0.475), 0.759, 0.335, 0.848, 0.475),
    box(c(0.5), 0.73, 0.41, 0.793, 0.5),
    box(c(0.49), 0.41, 0.392, 0.477, 0.49),
    box(c(0.52), 0.932, 0.38, 1.6, 0.52),
    box(c(0.55), 0.44, 0.418, 0.538, 0.55),
    // Turned a little towards the hotel, which hides the gap that opens between them
    { near: [[0.69, c(0.595)], [0.822, 0.6]], at: [[0.69, 0.472], [0.822, 0.472], [0.822, 0.595], [0.69, 0.595]] },
    box(c(0.6), 0.879, 0.472, 0.957, 0.6),
    box(c(0.61), 0.536, 0.426, 0.64, 0.61),
    box(c(0.69), 0.93, 0.555, 1.6, 0.69),
    { near: c(0.7), at: [[0.562, 0.57], [0.6, 0.56], [0.722, 0.59], [0.722, 0.68], [0.6, 0.71], [0.562, 0.67]] },
    // The hotel, a corner of it towards the camera
    {
      near: [[0.715, c(0.78)], [0.83, c(0.89)], [0.957, c(0.86)]],
      at: [[0.71, 0.612], [0.778, 0.595], [0.782, 0.55], [0.795, 0.51], [0.815, 0.475], [0.83, 0.475], [0.85, 0.51], [0.857, 0.55], [0.86, 0.64], [0.962, 0.695], [0.955, 0.86], [0.85, 0.9], [0.81, 0.87], [0.795, 0.81], [0.715, 0.775]],
    },
  ],
  water: [[-0.6, 0.3], [0.2, 0.31], [0.08, 0.385], [0.2, 0.42], [0.27, 0.48], [0.33, 0.57], [0.35, 0.68], [0.385, 0.8], [0.43, 0.88], [0.46, 1.4], [-0.6, 1.4]],
};

const s = (y: number) => foot(0.645, y);
const STREET: Relief = {
  horizon: 0.645,
  heart: [0.5, 0.63],
  shapes: [
    box(0.035, -0.6, 0.5, 0.5, 0.665),
    box(0.035, 0.385, 0.39, 0.51, 0.67),
    box(s(0.685), 0.497, 0.295, 0.64, 0.685),
    {
      near: [[0.6, s(0.69)], [0.72, s(0.7)], [1, s(0.708)]],
      at: [[0.597, 0.35], [0.665, 0.34], [0.67, 0.2], [0.685, 0.09], [0.718, 0.01], [0.738, 0.01], [0.78, 0.08], [0.798, 0.18], [0.85, 0.195], [0.87, 0.195], [0.91, 0.23], [1.6, 0.255], [1.6, 0.71], [0.6, 0.69]],
    },
    // These three stand a little closer together than they should, which keeps the sky between them whole.
    { near: 0.19, at: [[0.215, 0.24], [0.3, 0.19], [0.385, 0.32], [0.4, 0.55], [0.4, 0.69], [0.28, 0.7], [0.22, 0.5]] },
    box(0.2, 0.364, 0.52, 0.381, 0.72),
    { near: 0.34, at: [[-0.6, -0.6], [0.14, -0.6], [0.235, 0.05], [0.235, 0.2], [0.222, 0.36], [0.17, 0.44], [0.09, 0.44], [0.082, 0.79], [0.056, 0.79], [0.062, 0.44], [-0.6, 0.42]] },
  ],
  water: [[-0.6, 0.65], [0.24, 0.66], [0.2, 0.7], [0.08, 0.76], [-0.6, 0.8]],
};

/** The relief runs past the picture on every side, where the picture carries on in mirror image. */
const [LEFT, TOP, WIDE, HIGH] = [-0.5, -0.4, 2, 1.8];
const [COLS, ROWS] = [400, 220];

/** Nearness and water at every point of the relief, painted as shapes and read back. */
function measure({ horizon, shapes, water }: Relief) {
  const [w, h] = [COLS + 1, ROWS + 1];
  const el = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const pen = el.getContext("2d", { willReadFrequently: true })!;
  const X = (x: number) => ((x - LEFT) / WIDE) * COLS;
  const Y = (y: number) => ((y - TOP) / HIGH) * ROWS;
  const red = (near: number) => `rgb(${Math.round(Math.min(1, Math.max(0.012, near) / 1.6) * 255)} 0 0)`;
  const fill = (at: Point[]) => {
    pen.beginPath();
    at.forEach(([x, y]) => pen.lineTo(X(x), Y(y)));
    pen.fill();
  };

  pen.fillStyle = red(0);
  pen.fillRect(0, 0, w, h);
  const ground = pen.createLinearGradient(0, Y(horizon), 0, Y(1.4));
  ground.addColorStop(0, red(0));
  ground.addColorStop(1, red(foot(horizon, 1.4)));
  pen.fillStyle = ground;
  pen.fillRect(0, Y(horizon), w, h);
  for (const { near, at } of shapes) {
    if (typeof near === "number") pen.fillStyle = red(near);
    else {
      const [from, to] = [near[0][0], near[near.length - 1][0]];
      const across = pen.createLinearGradient(X(from), 0, X(to), 0);
      near.forEach(([x, n]) => across.addColorStop((x - from) / (to - from), red(n)));
      pen.fillStyle = across;
    }
    fill(at);
  }
  // Adds blue without touching the red
  pen.globalCompositeOperation = "lighter";
  pen.fillStyle = "#00f";
  fill(water);

  const seen = pen.getImageData(0, 0, w, h).data;
  // Empty sky leans towards whatever stands in front of it, so it stretches smoothly and no rooftop is torn.
  const empty = new Uint8Array(w * h);
  const skyline = Math.floor(Y(horizon));
  for (let i = 0; i < skyline * w; i++) empty[i] = Number(seen[i * 4] < 7);
  const lean = (i: number, from: number, by: number) => {
    if (empty[i] && seen[from * 4] * by > seen[i * 4]) seen[i * 4] = seen[from * 4] * by;
  };
  for (let i = w; i < skyline * w; i++) {
    lean(i, i - 1, 0.982);
    lean(i, i - w, 0.978);
  }
  for (let i = skyline * w - 1; i >= 0; i--) {
    lean(i, i + 1, 0.982);
    lean(i, i + w, 0.978);
  }
  // A cell wider all round, so a wall's edge belongs to the wall.
  const wide = seen.slice();
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      wide[i * 4] = Math.max(seen[i * 4], seen[(i - 1) * 4], seen[(i + 1) * 4], seen[(i - w) * 4]);
    }
  }
  const points = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Softened a little, so edges bend rather than tear.
      let [near, wet, sum] = [0, 0, 0];
      for (let v = Math.max(0, y - 1); v <= Math.min(h - 1, y + 1); v++) {
        for (let u = Math.max(0, x - 1); u <= Math.min(w - 1, x + 1); u++) {
          const weight = (u === x ? 2 : 1) * (v === y ? 2 : 1);
          near += wide[(v * w + u) * 4] * weight;
          wet += seen[(v * w + u) * 4 + 2] * weight;
          sum += weight;
        }
      }
      points.set([LEFT + (x / COLS) * WIDE, TOP + (y / ROWS) * HIGH, ((near / sum) * 1.6) / 255, wet / sum / 255], (y * w + x) * 4);
    }
  }
  return points;
}

const VERTEX = `
attribute vec4 point;
uniform vec2 stage, size, focus, heart, lean;
uniform vec3 eye;
varying vec2 uv;
varying float wet, near;
void main() {
  uv = point.xy;
  near = point.z;
  wet = point.w;
  float w = 1. - eye.z * near;
  vec2 v = (point.xy - heart - eye.xy * near) * size;
  v = vec2(v.x * lean.x - v.y * lean.y, v.x * lean.y + v.y * lean.x);
  vec2 px = ((stage - size) * focus + heart * size) * w + v;
  gl_Position = vec4(px.x / stage.x * 2. - w, w - px.y / stage.y * 2., .9 * w - .1 * near, w);
}`;

const FRAGMENT = `
precision highp float;
uniform sampler2D photo;
uniform vec2 stage;
uniform float time, fog, wake, dusk, warm;
varying vec2 uv;
varying float wet, near;
${FOG}
void main() {
  /* Slides the mirrored parts along, so the big palm grows a crown rather than a kaleidoscope. */
  float over = max(0., -uv.y), beside = max(0., -uv.x);
  vec2 at = abs(vec2(uv.x + over * .7, uv.y + beside * .9 * smoothstep(.62, .3, uv.y)));
  /* Away from the palm, just more sky */
  if (uv.y < 0.) at.y = over * mix(1., .1, smoothstep(.26, .34, uv.x));
  at = 1. - abs(1. - at);
  float swell = sin(at.y * 330. + time * 1.4 + sin(at.x * 34. + time * .6) * 2.2);
  at += wake * wet * vec2(swell * .0007, sin(at.x * 90. + time) * .0006);
  vec3 c = texture2D(photo, at).rgb;
  /* Sun catching the waves */
  c += wake * wet * smoothstep(.55, 1., c.r) * vec3(.22, .11, .08) * max(0., swell);
  /* Night coming on, while anything lit keeps its light */
  float high = max(c.r, max(c.g, c.b)), low = min(c.r, min(c.g, c.b));
  float lit = smoothstep(.28, .5, high - low) * smoothstep(.5, .8, high) * step(.3, uv.y);
  /* So does the sun */
  vec2 sun = (uv - vec2(.282, .225)) * vec2(1.77, 1.);
  lit = max(lit, exp(-dot(sun, sun) * 900.));
  c = mix(c, c * mix(vec3(.52, .46, .70), vec3(1.15), lit), dusk);
  vec4 veil = fogLayer();
  veil.rgb *= mix(vec3(1.), vec3(1.75, 1.32, 1.22), warm);
  gl_FragColor = vec4(mix(c, veil.rgb, veil.a), 1.);
}`;

const ease = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The camera at `f` through the flight: across, down and forward from where the photograph was taken. */
function camera(f: number) {
  if (f < 0.5) {
    const t = f / 0.5;
    const go = 0.72 * t ** 1.35;
    return { street: false, eye: [0.03 * go, 0.06 * go, go], roll: -0.04 * ease(0.05, 1, t) };
  }
  // In over the road from behind and above, settling onto it
  const back = (1 - ease(0.3, 1, f)) * 1.15;
  return { street: true, eye: [0.17 * back, -0.27 * back, -0.6 * back], roll: 0.045 * back };
}

export type Flight = {
  /** The second photograph can arrive while the first is being flown over. */
  land(picture: ImageBitmap): Promise<void>;
  draw(time: number, f: number, look: { x: number; y: number }): void;
};

export async function createFlight(canvas: HTMLCanvasElement, picture: ImageBitmap): Promise<Flight | null> {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "low-power" });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "point");
  gl.linkProgram(program);
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  while (parallel && !gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
    await new Promise((done) => setTimeout(done, 20));
  }
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.error("Flight:", gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.enableVertexAttribArray(0);

  const order = new Uint32Array(COLS * ROWS * 6);
  for (let y = 0, i = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const a = y * (COLS + 1) + x;
      const b = a + COLS + 1;
      order.set([a, b, a + 1, a + 1, b, b + 1], i);
      i += 6;
    }
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);

  const sharpest = gl.getExtension("EXT_texture_filter_anisotropic");
  const stand = async (relief: Relief, image: ImageBitmap) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, measure(relief), gl.STATIC_DRAW);
    await nextFrame();
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (sharpest) gl.texParameterf(gl.TEXTURE_2D, sharpest.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    image.close();
    return { buffer, texture, heart: relief.heart };
  };
  const coast = await stand(COAST, picture);
  let street: Awaited<ReturnType<typeof stand>> | null = null;

  const names = ["stage", "size", "focus", "heart", "lean", "eye", "time", "fog", "wake", "dusk", "warm"] as const;
  const u = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(program, n)]));

  return {
    async land(image) {
      street = await stand(STREET, image);
    },
    draw(time, f, look) {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      // The photographs are 1445 pixels tall: more than this would only be stretching them.
      const scale = Math.min(devicePixelRatio, 2, Math.max(1, Math.sqrt(3.4e6 / (w * h))));
      const [cw, ch] = [Math.round(w * scale), Math.round(h * scale)];
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
        gl.viewport(0, 0, cw, ch);
      }
      const view = camera(f);
      const scene = view.street && street ? street : coast;
      // Still waiting for the second picture? The fog stays.
      const fog = view.street && !street ? 1 : f < 0.5 ? ease(0.41, 0.495, f) : 1 - ease(0.505, 0.59, f);
      const width = Math.max(cw, (ch * 85) / 48);
      const awake = ease(0, 0.08, f) * (1 - ease(0.88, 1, f));

      gl.bindBuffer(gl.ARRAY_BUFFER, scene.buffer);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, scene.texture);
      gl.uniform2f(u.stage, cw, ch);
      gl.uniform2f(u.size, width, (width * 48) / 85);
      gl.uniform2f(u.focus, lerp(0.79, 0.8, f), lerp(0.25, 0.6, f));
      gl.uniform2f(u.heart, ...scene.heart);
      gl.uniform2f(u.lean, Math.cos(view.roll), Math.sin(view.roll));
      gl.uniform3f(u.eye, view.eye[0] + look.x * 0.012 * awake, view.eye[1] + look.y * 0.008 * awake, view.eye[2]);
      gl.uniform1f(u.time, time % 1000);
      gl.uniform1f(u.fog, fog);
      gl.uniform1f(u.wake, awake);
      gl.uniform1f(u.dusk, view.street ? 0 : ease(0.12, 0.5, f));
      gl.uniform1f(u.warm, 1 - ease(0.3, 0.7, f));
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_INT, 0);
    },
  };
}
