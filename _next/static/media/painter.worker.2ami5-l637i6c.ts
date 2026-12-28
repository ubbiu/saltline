import { paintBridge } from "@/lib/bridge-scene";
import { paintDowntown } from "@/lib/downtown-scene";
import type { Board } from "@/lib/paint";
import { paintSwamp } from "@/lib/swamp-scene";

const PAINTERS = { swamp: paintSwamp, bridge: paintBridge, downtown: paintDowntown };
const post = self.postMessage as (message: unknown, transfer: Transferable[]) => void;

self.onmessage = async (e: MessageEvent<keyof typeof PAINTERS>) => {
  const boards: Record<string, Board> = await PAINTERS[e.data]();
  const pictures = Object.fromEntries(
    Object.entries(boards).map(([name, el]) => [name, (el as OffscreenCanvas).transferToImageBitmap()]),
  );
  post(pictures, Object.values(pictures));
};
