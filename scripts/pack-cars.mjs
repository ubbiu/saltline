// Packs the garage's cars into one small file: `npm run cars`.
// Each vertex keeps its place, its direction and what it is made of, so the site can repaint the paint and nothing else.
import fs from "node:fs";

const CARS = ["sedan-sports", "suv-luxury", "race-future"];
const SCALE = 8192;

/** Kenney's models take their colours from a sheet of swatches, 16 across and 4 down. */
const PARTS = { paint: 0, trim: 1, tyre: 2, rim: 3, glass: 4, stripe: 5, tail: 6, head: 7 };
function partOf(col, row) {
  if (row === 1) return "paint";
  if (row === 2) return { 2: "tyre", 3: "tyre", 4: "tyre", 5: "tyre", 6: "trim", 7: "trim", 8: "trim", 9: "trim", 10: "rim", 11: "rim", 12: "stripe", 13: "stripe" }[col];
  if (row === 3) return { 0: "glass", 1: "glass", 2: "head", 3: "head", 4: "tail", 5: "tail" }[col];
}

const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const TYPE = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

const chunks = [];
let at = 0;
const push = (typed) => {
  const start = at;
  const pad = (4 - (typed.byteLength % 4)) % 4;
  chunks.push(Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength), Buffer.alloc(pad));
  at += typed.byteLength + pad;
  return start;
};

const cars = CARS.map((name) => {
  const file = fs.readFileSync(`assets/cars/${name}.glb`);
  const length = file.readUInt32LE(12);
  const gltf = JSON.parse(file.subarray(20, 20 + length));
  const bin = file.subarray(28 + length);
  const read = (i) => {
    const a = gltf.accessors[i];
    const v = gltf.bufferViews[a.bufferView];
    const Type = TYPE[a.componentType];
    const start = bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return new Type(bin.buffer.slice(start, start + a.count * SIZE[a.type] * Type.BYTES_PER_ELEMENT));
  };

  const seen = new Map();
  const place = [];
  const facing = [];
  const index = [];
  const count = {};
  for (const node of gltf.nodes) {
    if (node.mesh === undefined) continue;
    const [dx, dy, dz] = node.translation ?? [0, 0, 0];
    for (const { attributes, indices } of gltf.meshes[node.mesh].primitives) {
      const [p, n, uv, ix] = [attributes.POSITION, attributes.NORMAL, attributes.TEXCOORD_0, indices].map(read);
      for (let k = 0; k < ix.length; k += 3) {
        const [a, b, c] = ix.subarray(k, k + 3);
        const col = Math.floor(((uv[a * 2] + uv[b * 2] + uv[c * 2]) / 3) * 16);
        const row = Math.floor(((uv[a * 2 + 1] + uv[b * 2 + 1] + uv[c * 2 + 1]) / 3) * 4);
        const part = partOf(col, row);
        if (!part) throw new Error(`${name}: unknown swatch ${col},${row}`);
        count[part] = (count[part] ?? 0) + 1;
        for (const i of [a, b, c]) {
          const v = [
            Math.round((p[i * 3] + dx) * SCALE),
            Math.round((p[i * 3 + 1] + dy) * SCALE),
            Math.round((p[i * 3 + 2] + dz) * SCALE),
            PARTS[part],
          ];
          const f = [0, 1, 2].map((q) => Math.round(n[i * 3 + q] * 127));
          const key = `${v} ${f}`;
          if (!seen.has(key)) {
            seen.set(key, seen.size);
            place.push(...v);
            facing.push(...f, 0);
          }
          index.push(seen.get(key));
        }
      }
    }
  }
  console.log(name, `${seen.size} points, ${index.length / 3} triangles`, count);
  return { points: seen.size, triangles: index.length / 3, place: push(Int16Array.from(place)), facing: push(Int8Array.from(facing)), index: push(Uint16Array.from(index)) };
});

const head = Buffer.from(JSON.stringify(cars).padEnd(Math.ceil(JSON.stringify(cars).length / 4) * 4));
const size = Buffer.alloc(4);
size.writeUInt32LE(head.length);
fs.mkdirSync("public/cars", { recursive: true });
fs.writeFileSync("public/cars/cars.bin", Buffer.concat([size, head, ...chunks]));
console.log(`public/cars/cars.bin ${(fs.statSync("public/cars/cars.bin").size / 1024).toFixed(0)} KB`);
