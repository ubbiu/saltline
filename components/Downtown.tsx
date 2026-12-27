"use client";

import { District, type Spot } from "@/components/District";
import { onStreet } from "@/lib/downtown-scene";
import { createDowntownScene } from "@/lib/scenes";

const SPOTS: Spot[] = [
  {
    name: "Diner",
    at: onStreet(-26, 12),
    beat: 0.28,
    text: "“Back already?” The waitress sets down the usual. It is your usual, too. You have never been in here before.",
  },
  {
    name: "Elevator",
    at: onStreet(6.8, 14),
    beat: 0.55,
    text: "Every button is dark except one, below the ground floor. It isn't numbered. Somebody has scratched a car next to it.",
  },
  {
    name: "Rooftop",
    at: onStreet(15.8, 30.4),
    beat: 0.85,
    text: "The city goes out one window at a time until a single one is left. Someone is standing in it. They're waving at you.",
  },
];

/** The street, then diner, elevator, rooftop. */
const PAN: [number, number][] = [
  [0, 0.46],
  [0.12, 0.46],
  [0.26, 0.1],
  [0.34, 0.1],
  [0.52, 0.6],
  [0.6, 0.6],
  [0.83, 0.73],
  [1, 0.73],
];

export function Downtown({ started }: { started: boolean }) {
  return (
    <District
      id="downtown"
      title="Downtown"
      intro="A quarter to three, and the windows are all coming on. You're looking for the one that stays."
      stop={4}
      spots={SPOTS}
      pan={PAN}
      started={started}
      blend
      tail
      drawStill
      createScene={createDowntownScene}
      backdrop={<div className="drawn-sky" />}
    />
  );
}
