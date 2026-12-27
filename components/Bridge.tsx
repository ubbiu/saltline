"use client";

import { District, type Spot } from "@/components/District";
import { onBridge } from "@/lib/bridge-scene";
import { createBridgeScene } from "@/lib/scenes";

const SPOTS: Spot[] = [
  {
    name: "Toll booth",
    at: onBridge(-6.6, 5.1, 16),
    beat: 0.28,
    text: "The barrier is already up. “Paid for,” says the collector, and slides you a receipt. It has tomorrow's date on it.",
  },
  {
    name: "Mid-span",
    at: onBridge(4, 4, 62),
    beat: 0.55,
    text: "A car with its hazards on and nobody in it. There's a dent in the back seat, exactly the size of your parcel.",
  },
  {
    name: "Night fisher",
    at: onBridge(8.1, 3.4, 17),
    beat: 0.85,
    text: "“Tide's early.” They don't turn round. “The last courier asked me the way too. I said, look for the one lit window.”",
  },
];

/** Straight ahead for the drive, then booth, car, fisher. */
const PAN: [number, number][] = [
  [0, 0.5],
  [0.13, 0.5],
  [0.26, 0.24],
  [0.34, 0.24],
  [0.52, 0.57],
  [0.6, 0.57],
  [0.83, 0.88],
  [1, 0.88],
];

export function Bridge({ started }: { started: boolean }) {
  return (
    <District
      id="bridge"
      title="Bridge"
      intro="Two miles of wet steel with the tide coming up underneath. Downtown is at the far end, and it's still awake."
      stop={3}
      spots={SPOTS}
      pan={PAN}
      started={started}
      blend
      tail
      drawStill
      createScene={createBridgeScene}
      backdrop={<div className="drawn-sky" />}
    />
  );
}
