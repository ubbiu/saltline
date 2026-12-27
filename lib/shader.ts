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
  lookX: number;
  lookY: number;
};

export type Scene = { draw(time: number, view: View): void };

const VERTEX = `attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

const HEADER = `precision highp float;
uniform vec2 stage, size, focus, look;
uniform float time, night, push, wake;
/* Position in the 85:48 picture, cropped the way object-fit: cover would. */
vec2 picture() {
  vec2 px = vec2(gl_FragCoord.x, stage.y - gl_FragCoord.y);
  return (px - (stage - size) * focus) / size;
}
`;

/** A full-screen fragment shader. Returns null where WebGL is missing, leaving what is underneath. */
export function createScene(
  canvas: HTMLCanvasElement,
  fragment: string,
  textures: Record<string, TexImageSource>,
  maxPixels: number,
): Scene | null {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;

  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, HEADER + fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error("Scene:", gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const at = (name: string) => gl.getUniformLocation(program, name);
  Object.entries(textures).forEach(([name, image], unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(at(name), unit);
  });
  const u = Object.fromEntries(
    ["stage", "size", "focus", "look", "time", "night", "push", "wake"].map((n) => [n, at(n)]),
  );

  return {
    draw(time, v) {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      const scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(maxPixels / (w * h)));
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
