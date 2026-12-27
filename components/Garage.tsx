"use client";

import { useCallback, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { District } from "@/components/District";
import { BEATS, carAt, CARS, garage, PAINTS } from "@/lib/garage";
import { landings, travelTo } from "@/lib/scroller";
import { context3D } from "@/lib/shader";

const createScene = async (canvas: HTMLCanvasElement, early?: boolean) => {
  if (early) {
    context3D(canvas);
    return null;
  }
  return import("@/lib/garage-scene").then(({ createGarageScene }) => createGarageScene(canvas));
};

const NO_SPOTS: never[] = [];
const STILL: [number, number][] = [
  [0, 0.5],
  [1, 0.5],
];

/** Three cars on a carousel. Scrolling brings each one under the light; the paint is up to you. */
export function Garage({ started }: { started: boolean }) {
  const [car, setCar] = useState(0);
  const [paints, setPaints] = useState(garage.paints);
  const [tried, setTried] = useState(false);
  // Under reduced motion the picture is only redrawn when something changes.
  const [turned, setTurned] = useState(0);
  const from = useRef<number | null>(null);

  const onProgress = useCallback((p: number) => setCar(Math.round(carAt(p))), []);

  const bring = (i: number) => {
    garage.mine = i;
    travelTo(landings.get("garage")!.at(BEATS[i]), 1.4);
  };

  const repaint = (i: number) => {
    garage.mine = car;
    garage.paints = garage.paints.map((was, k) => (k === car ? i : was));
    setPaints(garage.paints);
    setTried(true);
  };

  const drag = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      from.current = e.clientX;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => {
      if (from.current === null) return;
      garage.mine = car;
      garage.turns[car] += (e.clientX - from.current) * 0.011;
      from.current = e.clientX;
      setTurned(garage.turns[car]);
    },
    onPointerUp: () => (from.current = null),
    onPointerCancel: () => (from.current = null),
  };

  return (
    <District
      id="garage"
      title="Garage"
      intro="Below the ground floor there's one tube light and three sets of keys. Every tag is in your handwriting."
      stop={5}
      spots={NO_SPOTS}
      pan={STILL}
      started={started}
      blend
      tail
      drawStill
      patient
      createScene={createScene}
      onProgress={onProgress}
      version={`${paints}/${turned}`}
      backdrop={<div className="dark-room" />}
    >
      <div className="turner" aria-hidden="true" {...drag} />
      <div
        className="showroom"
        // Tabbing here from anywhere brings the car on screen.
        onFocus={(e) => {
          const live = e.currentTarget.closest<HTMLElement>(".stage")!.dataset.clear === "true";
          if (!live && e.target.matches(":focus-visible")) bring(car);
        }}
      >
        <div className="showroom-car">
          <div className="car-names" role="group" aria-label="Cars">
            {CARS.map(({ name }, i) => (
              <button key={name} type="button" className="car-name" aria-pressed={i === car} onClick={() => bring(i)}>
                {name}
              </button>
            ))}
          </div>
          <p role="status">{CARS[car].text}</p>
        </div>
        <fieldset className="paints" data-tried={tried}>
          <legend>
            Paint: <strong>{PAINTS[paints[car]].name}</strong>
          </legend>
          <div className="paint-row">
            {PAINTS.map(({ name, colour }, i) => (
              <label key={name} className="paint" style={{ "--paint": colour, "--i": i } as CSSProperties}>
                <input
                  type="radio"
                  name="paint"
                  value={name}
                  aria-label={name}
                  checked={paints[car] === i}
                  onChange={() => repaint(i)}
                />
                <span aria-hidden="true" />
              </label>
            ))}
          </div>
          <p className="turn-hint">Drag the car to turn it.</p>
        </fieldset>
      </div>
    </District>
  );
}
