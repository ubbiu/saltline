let begin = () => {};
let over = false;
const ready = new Promise<void>((go) => (begin = go));
/** One job at a time: compiling several at once freezes the title screen on a phone. */
const lines: Record<"quick" | "slow", Promise<unknown>> = { quick: ready, slow: ready };

/** Waits for the next frame, so two heavy pieces of work never share one. */
export const nextFrame = () => new Promise<void>((go) => requestAnimationFrame(() => setTimeout(go)));

const quiet = () =>
  new Promise<void>((go) => ("requestIdleCallback" in window ? requestIdleCallback(() => go(), { timeout: 400 }) : setTimeout(go, 60)));

export const titleReady = () => begin();
/** Whatever is left is done on the way instead, so the flight starts clean. */
export const titleOver = () => void (over = true);

/** Graphics setup done while the visitor is still reading the title. Quick jobs don't queue behind slow ones. */
export function warmUp(job: () => Promise<unknown>, kind: "quick" | "slow") {
  lines[kind] = lines[kind].then(async () => {
    if (!over) await quiet();
    if (!over) await job().catch(() => {});
  });
}

/** A new size means new buffers for each side, so one side a frame. */
export async function resize(canvas: HTMLCanvasElement, width: number, height: number) {
  await nextFrame();
  canvas.width = width;
  await nextFrame();
  canvas.height = height;
}
