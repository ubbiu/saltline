"use client";

import { District, type Spot } from "@/components/District";
import { createSwampScene } from "@/lib/swamp-scene";

const SPOTS: Spot[] = [
  {
    name: "Airboat",
    x: 33,
    y: 52,
    beat: 0.28,
    text: "The key is in it and the seat is warm. Under the tarp is a second parcel: same paper, same string. That one is empty.",
  },
  {
    name: "In the water",
    x: 54.5,
    y: 72,
    beat: 0.55,
    text: "It surfaces, looks at your parcel for a while, and sinks. The ripples all run one way, toward the bridge.",
  },
  {
    name: "Radio mast",
    x: 70,
    y: 24,
    beat: 0.85,
    text: "This is where the music stops. Under the static a voice is reading out street names. The last one is yours.",
  },
];

/** Left to right: boat, open water, mast. */
const PAN: [number, number][] = [
  [0, 0.28],
  [0.32, 0.28],
  [0.52, 0.66],
  [0.6, 0.66],
  [0.83, 0.81],
  [1, 0.81],
];

const Boat = () => (
  <g>
    <path d="M4 96h176l16-17-6-3-34 8H14z" />
    <path d="M92 84V52h26v5h-20v27zM88 40h8l4 14h-9z" />
    <circle className="boat-cage" cx="48" cy="46" r="37" />
    <path className="boat-cage" d="M48 9v74M11 46h74M22 20l52 52M74 20L22 72" />
    <path d="M40 46h36v38H34z" />
    <path className="boat-cage" d="M20 84V60M150 84V60h14" />
  </g>
);

export function Swamp({ started }: { started: boolean }) {
  return (
    <District
      id="swamp"
      title="Swamp"
      intro="The road turns to boards, and the boards turn to water. The radio is down to one voice and a lot of static."
      stop={2}
      spots={SPOTS}
      pan={PAN}
      started={started}
      blend
      drawStill
      createScene={createSwampScene}
      backdrop={<div className="swamp-sky" />}
      props={
        <svg className="boat" viewBox="0 0 200 150" aria-hidden="true">
          <g className="boat-mirror" transform="matrix(1 0 0 -.5 0 145)">
            <Boat />
            <path className="boat-neon boat-glow" d="M16 92h162l12-11" /><path className="boat-neon" d="M16 92h162l12-11" />
          </g>
          <Boat />
          <path className="boat-neon boat-glow" d="M16 92h162l12-11" /><path className="boat-neon" d="M16 92h162l12-11" />
          <circle className="boat-lamp" cx="166" cy="59" r="4.5" />
        </svg>
      }
    />
  );
}
