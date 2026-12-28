// Turns the source photographs into web-ready files. Run with: npm run media
// Output: public/stills/*.webp
import { mkdir } from "node:fs/promises";
import sharp from "sharp";

const STILLS = "public/stills";
await mkdir(STILLS, { recursive: true });

await Promise.all(
  ["coast", "strip"].flatMap((name) =>
    [960, 1600, 2560].map((w) =>
      sharp(`public/media/${name}.png`).resize(w).webp({ quality: 76 }).toFile(`${STILLS}/${name}-${w}.webp`),
    ),
  ),
);
