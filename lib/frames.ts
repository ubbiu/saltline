import manifest from "./flight-manifest.json";

export const FRAME_COUNT = manifest.count;
export const FRAME_RATIO = manifest.width / manifest.height;

const src = (i: number) => `/flight/${String(i).padStart(3, "0")}.webp`;

/** Coarse frames first, so the whole flight is scrubbable early and then sharpens in time. */
export function loadOrder(count: number, finest: number): number[] {
  const seen = new Set<number>([0, count - 1]);
  for (const step of [16, 8, 4, 2, 1]) {
    if (step < finest) break;
    for (let i = 0; i < count; i += step) seen.add(i);
  }
  return [...seen];
}

/** Frames decoded either side of the current one. */
const REACH = 14;
/** These stay decoded all the time, so a sudden jump always has something close to show. */
const isAnchor = (i: number) => i % 16 === 0 || i === FRAME_COUNT - 1;

/**
 * Keeps every frame compressed in memory, and only the ones near the current position decoded.
 * Decoding happens off the main thread. Left to itself the browser drops decoded images and
 * decodes them again mid-scroll, which stutters on phones.
 */
export class FrameStore {
  private files = new Map<number, Blob>();
  private decoded = new Map<number, ImageBitmap>();
  private decoding = new Set<number>();
  private centre = 0;
  private cancelled = false;

  constructor(private onDecoded: () => void) {}

  /** Loads `order` a few at a time. A frame that fails is skipped; its neighbour is drawn instead. */
  async load(order: number[], onSettled: (done: number) => void, parallel = 6) {
    let next = 0;
    let done = 0;
    const worker = async () => {
      while (next < order.length && !this.cancelled) {
        const index = order[next++];
        try {
          const res = await fetch(src(index));
          if (!res.ok) throw new Error(String(res.status));
          this.files.set(index, await res.blob());
          if (this.wanted(index)) await this.decode(index);
        } catch {
          // Skipped on purpose.
        }
        if (!this.cancelled) onSettled(++done);
      }
    };
    await Promise.all(Array.from({ length: parallel }, worker));
  }

  /** Moves the decoded window. Cheap to call on every scroll update. */
  focus(index: number) {
    if (index === this.centre) return;
    this.centre = index;
    for (const [i, bitmap] of this.decoded) {
      if (this.wanted(i)) continue;
      bitmap.close();
      this.decoded.delete(i);
    }
    this.fill();
  }

  nearest(index: number): { index: number; image: ImageBitmap } | null {
    let best: { index: number; image: ImageBitmap } | null = null;
    for (const [i, image] of this.decoded) {
      if (!best || Math.abs(i - index) < Math.abs(best.index - index)) best = { index: i, image };
    }
    return best;
  }

  cancel() {
    this.cancelled = true;
    this.decoded.forEach((bitmap) => bitmap.close());
    this.decoded.clear();
  }

  private wanted(i: number) {
    return isAnchor(i) || Math.abs(i - this.centre) <= REACH;
  }

  /** Decodes the closest missing frames first, a few at a time. */
  private fill() {
    for (let d = 0; d <= REACH && this.decoding.size < 4; d++) {
      for (const i of [this.centre + d, this.centre - d]) {
        if (this.files.has(i) && !this.decoded.has(i) && !this.decoding.has(i)) {
          this.decode(i).then(() => this.fill(), () => this.files.delete(i));
        }
      }
    }
  }

  private async decode(i: number) {
    this.decoding.add(i);
    try {
      const bitmap = await createImageBitmap(this.files.get(i)!);
      if (this.cancelled || !this.wanted(i)) return bitmap.close();
      this.decoded.get(i)?.close();
      this.decoded.set(i, bitmap);
      this.onDecoded();
    } finally {
      this.decoding.delete(i);
    }
  }
}
