/**
 * Brings the strip photograph to life: depth as the pointer moves, faulty neon,
 * moving water and a shimmer on the wet road. Plain WebGL, so it costs no library.
 */
const VERTEX = `attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

const FRAGMENT = `precision highp float;
uniform sampler2D photo, guide;
uniform vec2 stage, size, focus, look;
uniform float time, night, push, wake;

float hash(float n) { return fract(sin(n) * 43758.5453); }

/* A tube that mostly holds, with a soft stumble every few seconds. */
float tube(float seed) {
  float beat = floor(time / 1.7 + seed);
  float t = fract(time / 1.7 + seed);
  float stumble = step(.72, hash(beat + seed * 7.)) * smoothstep(0., .18, t) * smoothstep(.55, .3, t);
  return 1. - .8 * stumble;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, stage.y - gl_FragCoord.y);
  vec2 uv = (px - (stage - size) * focus) / size;

  /* guide: red is nearness, green is road, blue is sea */
  vec3 g = texture2D(guide, uv).rgb;
  uv += wake * look * (g.r - .35) * vec2(.009, .006);
  uv = mix(uv, vec2(.6, .64), push * g.r * .018);

  float ripple = sin(uv.y * 210. + time * 1.5 + sin(uv.x * 26. + time * .7) * 2.);
  uv.x += wake * g.g * ripple * .0011;
  uv += wake * g.b * vec2(sin(uv.y * 260. - time * 1.1) * .0009, sin(uv.x * 60. + time) * .0011);
  uv = clamp(uv, .001, .999);

  vec3 c = texture2D(photo, uv).rgb;
  float high = max(c.r, max(c.g, c.b));
  float sat = high - min(c.r, min(c.g, c.b));

  /* Lit things keep their light as the sky goes dark. The sunset is left of .42. */
  float lit = smoothstep(.3, .55, sat) * smoothstep(.5, .8, high) * smoothstep(.40, .46, uv.x);
  float lamps = smoothstep(.72, .95, high) * smoothstep(.45, .5, uv.y);
  /* The bright sky low on the left is sunset, not lamplight. */
  lamps *= max(smoothstep(.34, .36, uv.x), smoothstep(.64, .67, uv.y));
  vec3 dark = c * mix(vec3(1.), vec3(.36, .42, .62), night * .8);

  float sign = step(.672, uv.x) * step(uv.x, .702) * step(.30, uv.y) * step(uv.y, .60);
  float power = mix(tube(.13), tube(.57), sign);
  /* The road answers the sign it reflects. */
  power = mix(power, tube(.57), g.g);

  vec3 glow = c * (1.12 + .35 * night) * mix(.35, 1., power);
  /* At wake 0 this is the plain photograph, so it takes over from the flight unnoticed. */
  gl_FragColor = vec4(mix(c, mix(dark, glow, max(lit, lamps * .8)), wake), 1.);
}`;

/** A small hand-placed guide to what is near, wet or sea in the photograph. */
function paintGuide() {
  const el = document.createElement("canvas");
  el.width = 256;
  el.height = 144;
  const c = el.getContext("2d")!;
  // Opaque, or WebGL reads the faint blurred edges at full strength and tears the picture.
  c.fillRect(0, 0, 256, 144);
  c.globalCompositeOperation = "lighter";
  c.filter = "blur(7px)";
  const shape = (colour: string | CanvasGradient, points: number[][]) => {
    c.fillStyle = colour;
    c.beginPath();
    points.forEach(([x, y]) => c.lineTo(x * 256, y * 144));
    c.fill();
  };
  const near = c.createLinearGradient(0, 0.66 * 144, 0, 144);
  near.addColorStop(0, "rgb(40 0 0)");
  near.addColorStop(1, "rgb(235 0 0)");
  shape(near, [[-0.1, 0.66], [1.1, 0.66], [1.1, 1.1], [-0.1, 1.1]]);
  // Hotel, then the palms from near to far
  shape("rgb(95 0 0)", [[0.6, 0.36], [0.68, 0.28], [0.73, 0.03], [0.78, 0.2], [1.1, 0.26], [1.1, 0.67], [0.6, 0.67]]);
  shape("rgb(175 0 0)", [[-0.1, -0.1], [0.14, -0.1], [0.22, 0.2], [0.18, 0.4], [0.08, 0.42], [0.08, 0.7], [0.05, 0.7], [0.05, 0.42], [-0.1, 0.4]]);
  shape("rgb(110 0 0)", [[0.23, 0.32], [0.3, 0.2], [0.38, 0.33], [0.31, 0.45], [0.31, 0.67], [0.28, 0.67], [0.27, 0.42]]);
  shape("rgb(0 255 0)", [[0.44, 0.69], [0.62, 0.69], [1.1, 0.74], [1.1, 1.1], [0.18, 1.1], [0.42, 0.78]]);
  shape("rgb(0 0 255)", [[-0.1, 0.655], [0.23, 0.665], [0.2, 0.7], [0.08, 0.76], [-0.1, 0.76]]);
  return el;
}

export type StripView = { fx: number; fy: number; night: number; push: number; wake: number; lookX: number; lookY: number };

/** Returns null where WebGL is missing; the photograph underneath is then simply left showing. */
export function createStripScene(canvas: HTMLCanvasElement, photo: HTMLImageElement) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;

  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error("Strip scene:", gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  [photo, paintGuide()].forEach((image, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  });
  const at = (name: string) => gl.getUniformLocation(program, name);
  gl.uniform1i(at("photo"), 0);
  gl.uniform1i(at("guide"), 1);
  const u = Object.fromEntries(
    ["stage", "size", "focus", "look", "time", "night", "push", "wake"].map((n) => [n, at(n)]),
  );

  return {
    draw(time: number, v: StripView) {
      const { clientWidth: w, clientHeight: h } = canvas;
      // Capped, because the photograph has no more detail to give.
      const scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(2.2e6 / (w * h)));
      const cw = Math.round(w * scale);
      const ch = Math.round(h * scale);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
        gl.viewport(0, 0, cw, ch);
      }
      const width = Math.max(cw, (ch * 85) / 48);
      gl.uniform2f(u.stage, cw, ch);
      gl.uniform2f(u.size, width, (width * 48) / 85);
      gl.uniform2f(u.focus, v.fx, v.fy);
      gl.uniform2f(u.look, v.lookX, v.lookY);
      gl.uniform1f(u.time, time % 1000);
      gl.uniform1f(u.night, v.night);
      gl.uniform1f(u.push, v.push);
      gl.uniform1f(u.wake, v.wake);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
