"use client";

import { useCallback, useRef } from "react";
import { District, type Spot } from "@/components/District";
import { still } from "@/lib/stills";
import { createStripScene, warmStripScene } from "@/lib/strip-scene";

const SPOTS: Spot[] = [
  {
    name: "Hotel sign",
    at: [68.7, 40],
    beat: 0.28,
    text: "The night clerk doesn't look up. “Not ours. But a voice rang the desk an hour ago, asking if you'd arrived yet.”",
  },
  {
    name: "Wet road",
    at: [53, 74],
    beat: 0.55,
    text: "It hasn't rained in nine days. The water is coming up through the storm drains, and it tastes of salt.",
  },
  {
    name: "Lifeguard hut",
    at: [16.6, 59.5],
    beat: 0.85,
    text: "Shut for the night, lamp still on. Chalked across the door: go inland, and follow the radio until it stops.",
  },
];

/** From the hotel, over the road, to the beach. Starts on the flight's last crop. */
const PAN: [number, number][] = [
  [0, 0.8],
  [0.32, 0.8],
  [0.52, 0.54],
  [0.6, 0.54],
  [0.83, 0.05],
  [1, 0.05],
];

const strip = still("strip");

export function Beachfront({ started }: { started: boolean }) {
  const photo = useRef<HTMLImageElement>(null);
  const scene = useCallback(async (canvas: HTMLCanvasElement, early?: boolean) => {
    if (early) return warmStripScene(canvas);
    await photo.current!.decode();
    // From the cache, and decoded off the main thread: handing over the <img> would stall the scroll.
    const file = await fetch(photo.current!.currentSrc).then((r) => r.blob());
    return createStripScene(canvas, await createImageBitmap(file));
  }, []);

  return (
    <District
      id="beachfront"
      title="Beachfront"
      intro="Marlight Avenue. The hotel sign is lit and the road is still wet. Somebody here is expecting you."
      stop={1}
      spots={SPOTS}
      pan={PAN}
      started={started}
      tail
      createScene={scene}
      backdrop={
        <img
          ref={photo}
          src={started ? strip.src : undefined}
          srcSet={started ? strip.srcSet : undefined}
          sizes={strip.sizes}
          alt=""
        />
      }
      props={
        <svg className="hut" viewBox="0 0 90 100" aria-hidden="true">
          <path d="M6 40L45 14l39 26v6h-8v26h6v5H8v-5h6V46H6z" />
          <path d="M18 77l-5 23M72 77l5 23M45 77v23M20 98l24-20M70 98L46 78M76 74l14 26" className="hut-legs" />
          <rect className="hut-lamp" x="38" y="50" width="14" height="14" />
        </svg>
      }
    />
  );
}
