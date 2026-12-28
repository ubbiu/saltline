import { BASE } from "./base";
import { follow } from "@/lib/journey";
import manifest from "@/lib/radio-manifest.json";

export const STATIONS = [
  { id: "afterglow", name: "Afterglow", dial: "88.4" },
  { id: "slack-water", name: "Slack Water", dial: "101.7" },
] as const;

export type Radio = {
  on: boolean;
  /** Index in STATIONS */
  tuned: number;
  signal: "clear" | "tuning" | "weak" | "lost";
  /** Somebody has found the switch */
  tried: boolean;
};

export const SILENT: Radio = { on: false, tuned: 0, signal: "clear", tried: false };
let radio = SILENT;
const listeners = new Set<() => void>();

export const listen = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const radioNow = () => radio;

const set = (change: Partial<Radio>) => {
  radio = { ...radio, ...change };
  listeners.forEach((l) => l());
};

const VOLUME = 0.55;
/** Looping starts inside the file, clear of the silence MP3 adds at the edges */
const INSET = 0.12;

type Parts = {
  ctx: AudioContext;
  volume: GainNode;
  /** Where the station plugs in; closes down when the signal is weak */
  aerial: BiquadFilterNode;
  hiss: GainNode;
  meter: AnalyserNode;
};
let parts: Parts | null = null;
let playing: { station: number; source: AudioBufferSourceNode; gain: GainNode } | null = null;
let weak = 0;
let asked = 0;
const tapes = new Map<number, Promise<AudioBuffer>>();

/** Nothing exists until the radio is first switched on: no sound, no downloads. */
function assemble(): Parts {
  const ctx = new AudioContext();
  const volume = new GainNode(ctx, { gain: 0 });
  const aerial = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 18000, Q: 0.4 });
  const meter = new AnalyserNode(ctx, { fftSize: 256, smoothingTimeConstant: 0.75 });
  const hiss = new GainNode(ctx, { gain: 0 });

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const air = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
  air.connect(new BiquadFilterNode(ctx, { type: "bandpass", frequency: 2600, Q: 0.6 })).connect(hiss).connect(volume);
  air.start();

  aerial.connect(meter).connect(volume).connect(ctx.destination);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) ctx.suspend();
    else if (radio.on) ctx.resume();
  });
  // The signal fades out in the swamp, as the hut's note says.
  follow(({ position: p }) => {
    const now = Math.min(1, Math.max(0, (p - 1.95) / 0.25)) * Math.min(1, Math.max(0, (3 - p) / 0.2));
    if (now === weak) return;
    weak = now;
    reception();
  });
  return { ctx, volume, aerial, hiss, meter };
}

function reception() {
  if (!parts) return;
  const { ctx, aerial, hiss } = parts;
  const tuning = radio.on && radio.signal === "tuning";
  aerial.frequency.setTargetAtTime(18000 * Math.pow(0.045, weak), ctx.currentTime, 0.15);
  hiss.gain.setTargetAtTime(tuning ? 0.09 : weak * 0.05, ctx.currentTime, tuning ? 0.03 : 0.2);
  if (radio.signal === "clear" && weak > 0.5) set({ signal: "weak" });
  else if (radio.signal === "weak" && weak <= 0.5) set({ signal: "clear" });
}

function tape(station: number) {
  let wanted = tapes.get(station);
  if (!wanted) {
    wanted = fetch(`${BASE}/radio/${STATIONS[station].id}.mp3`)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.arrayBuffer();
      })
      .then((data) => parts!.ctx.decodeAudioData(data));
    // A failed try shouldn't be remembered.
    wanted.catch(() => tapes.delete(station));
    tapes.set(station, wanted);
  }
  return wanted;
}

export async function tune(station: number) {
  parts ??= assemble();
  const { ctx, volume, aerial } = parts;
  const ticket = ++asked;
  // Asked for inside the click, which is what lets a browser make sound.
  ctx.resume();
  volume.gain.setTargetAtTime(VOLUME, ctx.currentTime, 0.08);
  if (playing?.station === station) {
    set({ on: true, tried: true, tuned: station, signal: "clear" });
    reception();
    return;
  }

  playing?.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  playing?.source.stop(ctx.currentTime + 0.4);
  playing = null;
  set({ on: true, tried: true, tuned: station, signal: "tuning" });
  reception();

  try {
    // Long enough to hear the static between stations.
    const [buffer] = await Promise.all([tape(station), new Promise((next) => setTimeout(next, 420))]);
    if (ticket !== asked) return;
    const { seconds } = manifest[STATIONS[station].id];
    const source = new AudioBufferSourceNode(ctx, { buffer, loop: true, loopStart: INSET, loopEnd: INSET + seconds });
    const gain = new GainNode(ctx, { gain: 0 });
    source.connect(gain).connect(aerial);
    // Stations carry on while you listen to the other one.
    source.start(0, INSET + (ctx.currentTime % seconds));
    gain.gain.setTargetAtTime(1, ctx.currentTime, 0.12);
    playing = { station, source, gain };
    set({ signal: "clear" });
  } catch {
    if (ticket !== asked) return;
    set({ on: false, signal: "lost" });
    volume.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  }
  reception();
}

export function toggleRadio() {
  if (!radio.on) return void tune(radio.tuned);
  const { ctx, volume } = parts!;
  volume.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
  // If it was still tuning in, that station is dropped.
  if (radio.signal === "tuning") asked++;
  set({ on: false, signal: "clear" });
  setTimeout(() => !radio.on && ctx.suspend(), 300);
}

const bins = new Uint8Array(128);
/** How loud the bass, middle and treble are right now, 0 to 1 each. */
export function levels(out: number[]) {
  if (!parts) return;
  parts.meter.getByteFrequencyData(bins);
  const edges = [1, 3, 7, 16, 40];
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    for (let k = edges[i]; k < edges[i + 1]; k++) sum += bins[k];
    out[i] = sum / (edges[i + 1] - edges[i]) / 255;
  }
}
