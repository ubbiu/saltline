// Turns the two music loops into small web files. Run with: npm run radio
// Output: public/radio/*.mp3 and lib/radio-manifest.json
import { execFile } from "node:child_process";
import { mkdir, stat, writeFile } from "node:fs/promises";
import { promisify } from "node:util";
import ffmpeg from "ffmpeg-static";

const run = promisify(execFile);
const RATE = 44100;
// MP3 adds a little silence at both ends. Each file starts with the end of the loop and ends with its start,
// so the player can loop inside it and never touch the edges.
const PAD = 0.25;
const LOUDNESS = -18;

const tracks = [
  { id: "afterglow", file: "synthwavehouse.ogg", channels: 2, bitrate: "112k" },
  { id: "slack-water", file: "LofiLoop.ogg", channels: 1, bitrate: "64k" },
];

await mkdir("public/radio", { recursive: true });
const manifest = {};
for (const { id, file, channels, bitrate } of tracks) {
  const from = `assets/radio/${file}`;
  const { stderr } = await run(ffmpeg, ["-hide_banner", "-i", from, "-af", "loudnorm=print_format=json", "-f", "null", "-"]);
  const gain = LOUDNESS - Number(/"input_i" : "(.+?)"/.exec(stderr)[1]);
  const { stdout } = await run(
    ffmpeg,
    ["-v", "error", "-i", from, "-af", `volume=${gain.toFixed(2)}dB,alimiter=limit=0.9:level=false`, "-ac", channels, "-ar", RATE, "-f", "s16le", "-"],
    { encoding: "buffer", maxBuffer: 1 << 28 },
  );
  const pad = Math.round(PAD * RATE) * channels * 2;
  const out = `public/radio/${id}.mp3`;
  const save = run(ffmpeg, [
    "-v", "error", "-y", "-f", "s16le", "-ar", RATE, "-ac", channels, "-i", "-",
    "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", bitrate, out,
  ]);
  save.child.stdin.end(Buffer.concat([stdout.subarray(-pad), stdout, stdout.subarray(0, pad)]));
  await save;
  manifest[id] = { seconds: stdout.length / (channels * 2) / RATE };
  console.log(`${out}: ${manifest[id].seconds.toFixed(2)} s, ${((await stat(out)).size / 1024) | 0} KB, ${gain.toFixed(1)} dB`);
}
await writeFile("lib/radio-manifest.json", JSON.stringify(manifest) + "\n");
