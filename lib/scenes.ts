import { FRAGMENT as BRIDGE, paintBridge } from "@/lib/bridge-scene";
import { FRAGMENT as DOWNTOWN, paintDowntown } from "@/lib/downtown-scene";
import { skyPhoto, type Board } from "@/lib/paint";
import { createScene, prepare, type Scene } from "@/lib/shader";
import { FRAGMENT as SWAMP, paintSwamp } from "@/lib/swamp-scene";

type Painter = () => Promise<Record<string, Board>>;

/** Paints a district's scenery on another thread, so the scroll never waits for it. Falls back to this one. */
function paintAway(name: string, paintHere: Painter) {
  return new Promise<Record<string, TexImageSource>>((done, fail) => {
    const here = () => paintHere().then((boards) => done(boards as Record<string, TexImageSource>), fail);
    // Older browsers have no 2D drawing off the page.
    if (typeof OffscreenCanvas === "undefined" || !new OffscreenCanvas(1, 1).getContext("2d")) return void here();
    try {
      const worker = new Worker(new URL("./painter.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = (e) => {
        done(e.data);
        worker.terminate();
      };
      worker.onerror = () => {
        worker.terminate();
        here();
      };
      worker.postMessage(name);
    } catch {
      here();
    }
  });
}

const drawn = (name: string, fragment: string, painter: Painter, maxPixels: number) => {
  const paint = async () => {
    const [coast, boards] = await Promise.all([skyPhoto(), paintAway(name, painter)]);
    return { coast, ...boards };
  };
  return async (canvas: HTMLCanvasElement, early?: boolean): Promise<Scene | null> => {
    if (!early) return createScene(canvas, fragment, paint(), maxPixels);
    await prepare(canvas, fragment);
    return null;
  };
};

export const createSwampScene = drawn("swamp", SWAMP, paintSwamp, 1.3e6);
export const createBridgeScene = drawn("bridge", BRIDGE, paintBridge, 1.05e6);
export const createDowntownScene = drawn("downtown", DOWNTOWN, paintDowntown, 1.2e6);
