"use client";

import { useCallback, useState } from "react";
import { Chevrons } from "@/components/Chevrons";
import { District } from "@/components/District";
import { CARS, garage, PAINTS } from "@/lib/garage";
import { landings, scroller, travelTo } from "@/lib/scroller";
import { context3D } from "@/lib/shader";

const createScene = async (canvas: HTMLCanvasElement, early?: boolean) => {
  if (early) {
    context3D(canvas);
    return null;
  }
  return import("@/lib/sunrise-scene").then(({ createSunriseScene }) => createSunriseScene(canvas));
};

const NO_SPOTS: never[] = [];
const STILL: [number, number][] = [
  [0, 0.5],
  [1, 0.5],
];
const END = 0.9;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** The last stretch of road, in the car you picked. */
export function Sunrise({ started }: { started: boolean }) {
  const [beat, setBeat] = useState(0);
  const [fog, setFog] = useState<"clear" | "closing" | "opening">("clear");

  const onProgress = useCallback((p: number) => setBeat(p < 0.24 ? 0 : p < 0.52 ? 1 : 2), []);

  /** Back to the coast, through the same fog that joins the districts. */
  const again = async () => {
    if (fog !== "clear") return;
    setFog("closing");
    scroller.lenis?.stop();
    await wait(750);
    travelTo(0, 0);
    await wait(250);
    setFog("opening");
    document.getElementById("offshore")?.focus({ preventScroll: true });
    await wait(700);
    setFog("clear");
  };

  const { name } = CARS[garage.mine];
  const paint = PAINTS[garage.paints[garage.mine]].name;

  return (
    <>
      <District
        id="sunrise"
        title="Sunrise"
        intro="The causeway is empty and the radio has one street left to read out."
        stop={6}
        spots={NO_SPOTS}
        pan={STILL}
        started={started}
        blend
        drawStill
        patient
        createScene={createScene}
        onProgress={onProgress}
        backdrop={<div className="dawn" />}
      >
        <div className="ending" data-shown={beat === 1}>
          <p className="ending-word">It&rsquo;s yours.</p>
          <p className="sub">Your street, your building, the one window still lit. You left the light on for whoever was bringing it.</p>
        </div>
        <div
          className="ending"
          data-shown={beat === 2}
          // Tabbing here from anywhere brings the ending on screen.
          onFocus={(e) => {
            if (beat !== 2 && e.target.matches(":focus-visible")) travelTo(landings.get("sunrise")!.at(END), 1.4);
          }}
        >
          <h3 className="ending-word">Delivered.</h3>
          <p className="sub">Inside the parcel: a car key and a note, in your handwriting. “One night. Don&rsquo;t say where.”</p>
          <div className="ending-foot">
            <button className="neon again" type="button" onClick={again}>
              <span>Ride again</span>
              <Chevrons />
            </button>
            <p>
              Tonight you drove <strong>{name}</strong> in {paint}.
            </p>
          </div>
        </div>
      </District>
      <div className="again-fog" data-fog={fog} aria-hidden="true" />
    </>
  );
}
