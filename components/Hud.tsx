"use client";

import { useEffect, useRef, useState } from "react";
import { follow, STOPS } from "@/lib/journey";

/** Minimap and clock. The marker stays put and the city moves under it. */
export function Hud() {
  const hud = useRef<HTMLElement>(null);
  const world = useRef<SVGGElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const [stop, setStop] = useState(0);

  useEffect(
    () =>
      follow((p) => {
        world.current!.setAttribute("transform", `translate(${(50 - p.x).toFixed(2)} ${(50 - p.y).toFixed(2)})`);
        clock.current!.textContent = p.clock;
        // On phones the map waits until the title has left the top of the screen.
        hud.current!.dataset.early = String(p.position < 0.14);
        setStop(p.stop);
      }),
    [],
  );

  return (
    <aside ref={hud} className="hud" aria-label="Where you are">
      <svg className="minimap" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <clipPath id="map-shape">
            <path d="M14 1h85v72L73 99H1V14z" />
          </clipPath>
        </defs>
        <g clipPath="url(#map-shape)">
          <rect className="map-sea" width="100" height="100" />
          <g ref={world}>
            {/* Mainland, river and the inland marsh */}
            <path
              className="map-land"
              d="M-60-80H260V260H96c-16-22-30-44-34-68-3-20 10-34 6-52-3-14-20-18-30-34C24 84 14 60 18 36 21 14 0-10-60-14z"
            />
            <path className="map-river" d="M70-80c-4 40 16 60 8 92-6 26 20 40 14 66-4 18-20 26-24 40" />
            <path className="map-marsh" d="M26 34h18M34 42h20M28 50h16M44 28h14M40 58h14" />
            <path className="map-street" d="M84 96l44 18M90 84l54 16M100 60l40 12M112 50l-14 74M130 54l-14 76" />
            <polyline className="map-route" points={STOPS.map((s) => `${s.x},${s.y}`).join(" ")} />
            {STOPS.slice(1).map((s, i) => (
              <rect
                key={s.name}
                className="map-stop"
                data-here={i + 1 === stop}
                x={s.x - 3}
                y={s.y - 3}
                width="6"
                height="6"
                transform={`rotate(45 ${s.x} ${s.y})`}
              />
            ))}
          </g>
          <circle className="map-ping" cx="50" cy="50" r="6" />
          <path className="map-you" d="M50 42l6 14-6-3.5L44 56z" />
        </g>
        <path className="map-rim" d="M14 1h85v72L73 99H1V14z" />
      </svg>
      <p className="hud-text">
        <span ref={clock} className="hud-clock" aria-hidden="true">
          19:42
        </span>
        <span className="hud-place" role="status">
          {STOPS[stop].name}
        </span>
      </p>
    </aside>
  );
}
