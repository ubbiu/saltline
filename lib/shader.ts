import { nextFrame, resize } from "@/lib/warm";

/** What a district tells its scene on every frame. */
export type View = {
  /** Crop position, 0 to 1 */
  fx: number;
  fy: number;
  night: number;
  /** Progress through the district, 0 to 1 */
  push: number;
  /** Fades movement in as the district begins */
  wake: number;
  /** Sea fog over the scene: 1 hides it completely, which is when districts change over */
  fog: number;
  lookX: number;
  lookY: number;
  /** One still picture, for reduced motion */
  still?: boolean;
};

export type Scene = { draw(time: number, view: View): void };

const VERTEX = `attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

/** Needs `stage`, `time` and `fog`. The same fog in every scene, tied to the screen, so one can be swapped for another inside it. */
export const FOG = `
float fogHash(vec2 p) { return fract(sin(dot(p, vec2(27.6, 157.3))) * 43758.5453); }
float fogNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(fogHash(i), fogHash(i + vec2(1, 0)), f.x), mix(fogHash(i + vec2(0, 1)), fogHash(i + 1.), f.x), f.y);
}
vec4 fogLayer() {
  vec2 q = gl_FragCoord.xy / stage.y;
  float n = fogNoise(q * 2.3 + vec2(time * .05, 0.)) * .6 + fogNoise(q * 5.1 - vec2(time * .04, time * .02)) * .4;
  float level = exp(-pow((q.y - .40) / .30, 2.));
  float density = smoothstep(0., 1., fog * 2.3 - (1. - level) * .6 - n * .7);
  vec3 veil = mix(vec3(.17, .18, .32), vec3(.56, .35, .42), level) * (.78 + .44 * n);
  /* Neon still glowing somewhere behind it */
  float across = q.x * stage.y / stage.x;
  veil += vec3(1., .26, .48) * .16 * exp(-pow((across - .68) / .16, 2.) - pow((q.y - .55) / .2, 2.));
  veil += vec3(.20, .80, .72) * .09 * exp(-pow((across - .28) / .18, 2.) - pow((q.y - .42) / .16, 2.));
  return vec4(veil, density);
}
`;

const HEADER = `#extension GL_EXT_shader_texture_lod : enable
precision highp float;
/* No picture here has smaller copies. Saying so spares the driver working out which one to use, and seconds of compiling. */
#ifdef GL_EXT_shader_texture_lod
vec4 plain(sampler2D picture, vec2 at) { return texture2DLodEXT(picture, at, 0.); }
#define texture2D plain
#endif
uniform vec2 stage, size, focus, look;
uniform float time, night, push, wake, fog;
/* Position in the 85:48 picture, cropped the way object-fit: cover would. */
vec2 picture() {
  vec2 px = vec2(gl_FragCoord.x, stage.y - gl_FragCoord.y);
  return (px - (stage - size) * focus) / size;
}
${FOG}
vec3 fogged(vec3 c) {
  vec4 veil = fogLayer();
  return mix(c, veil.rgb, veil.a);
}
`;

type Ready = { gl: WebGLRenderingContext; program: WebGLProgram };
const prepared = new WeakMap<HTMLCanvasElement, Promise<Ready | null>>();

/** The slow half of a scene: starting the graphics chip and compiling. Safe to ask for early; it is only done once. */
export function prepare(canvas: HTMLCanvasElement, fragment: string) {
  if (!prepared.has(canvas)) prepared.set(canvas, compile(canvas, fragment));
  return prepared.get(canvas)!;
}

async function compile(canvas: HTMLCanvasElement, fragment: string): Promise<Ready | null> {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;

  gl.getExtension("EXT_shader_texture_lod");
  const program = gl.createProgram()!;
  const shaders = ([[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, HEADER + fragment]] as const).map(([type, source]) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  gl.linkProgram(program);
  // Asking for the result too early would stop the page until the driver has finished.
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  while (parallel && !gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
    await new Promise((done) => setTimeout(done, 30));
  }
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.error("Scene:", ...shaders.map((s) => gl.getShaderInfoLog(s)));
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  return { gl, program };
}

/** What the 3D library asks about as it starts */
const ASKED = [
  "EXT_color_buffer_float",
  "EXT_color_buffer_half_float",
  "WEBGL_clip_cull_distance",
  "OES_texture_float_linear",
  "WEBGL_multisampled_render_to_texture",
  "WEBGL_render_shared_exponent",
  "EXT_texture_filter_anisotropic",
  "KHR_parallel_shader_compile",
];

/** The same head start for the scenes that use the 3D library, without fetching it. */
export function context3D(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "low-power" });
  // The first question makes the page wait for the chip, so ask it now.
  gl?.getParameter(gl.MAX_TEXTURE_SIZE);
  for (const name of ASKED) gl?.getExtension(name);
  return gl;
}

/** A full-screen fragment shader. Returns null where WebGL is missing, leaving what is underneath. */
export async function createScene(
  canvas: HTMLCanvasElement,
  fragment: string,
  /** May still be being painted: the shader is prepared meanwhile */
  painting: Record<string, TexImageSource> | Promise<Record<string, TexImageSource>>,
  maxPixels: number,
): Promise<Scene | null> {
  const [made, textures] = await Promise.all([prepare(canvas, fragment), painting]);
  if (!made || made.gl.isContextLost()) return null;
  const { gl, program } = made;

  const at = (name: string) => gl.getUniformLocation(program, name);
  for (const [unit, [name, image]] of Object.entries(textures).entries()) {
    // Large pictures: one a frame
    await nextFrame();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(at(name), unit);
  }
  const u = Object.fromEntries(
    ["stage", "size", "focus", "look", "time", "night", "push", "wake", "fog"].map((n) => [n, at(n)]),
  );

  const wanted = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    const scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(maxPixels / (w * h || 1)));
    return [Math.round(w * scale), Math.round(h * scale)];
  };
  const [w, h] = wanted();
  if (w && h) await resize(canvas, w, h);
  gl.viewport(0, 0, w, h);
  await nextFrame();

  return {
    draw(time, v) {
      const [cw, ch] = wanted();
      if (!cw || !ch) return;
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
      gl.uniform1f(u.fog, v.fog);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
