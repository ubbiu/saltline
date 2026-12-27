"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CityMap, readyMap } from "@/components/CityMap";
import { COAST, follow, RIVER, STOPS } from "@/lib/journey";

/** Minimap and clock. The marker stays put and the city moves under it. Pressing it opens the city map. */
export function Hud({ started }: { started: boolean }) {
  const hud = useRef<HTMLElement>(null);
  const world = useRef<SVGGElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const [stop, setStop] = useState(0);
  const [map, setMap] = useState(false);
  const closeMap = useCallback(() => setMap(false), []);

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

  // M for map, as in most games.
  useEffect(() => {
    if (!started) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "m" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) setMap(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [started]);

  return (
    <>
      <aside ref={hud} className="hud" aria-label="Where you are">
        <button
          className="map-open"
          type="button"
          aria-haspopup="dialog"
          aria-keyshortcuts="m"
          onClick={() => setMap(true)}
          onPointerEnter={readyMap}
          onPointerDown={readyMap}
          onFocus={readyMap}
        >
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
                <path className="map-land" d={COAST} />
                <path className="map-river" d={RIVER} />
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
            <path className="map-glow" d="M14 1h85v72L73 99H1V14z" />
            <path className="map-rim" d="M14 1h85v72L73 99H1V14z" />
          </svg>
          <span className="map-sign">
            <span className="unseen">Open the </span>City map
          </span>
        </button>
        <p className="hud-text">
          <span ref={clock} className="hud-clock" aria-hidden="true">
            19:42
          </span>
          <span className="hud-place" role="status">
            {STOPS[stop].name}
          </span>
        </p>
      </aside>
      <CityMap open={map} onClose={closeMap} />
    </>
  );
}
