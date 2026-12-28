"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Chevrons } from "@/components/Chevrons";
import { STOPS, whereNow, type Stop } from "@/lib/journey";
import { landings, scroller, travelTo } from "@/lib/scroller";
import { TIPS } from "@/lib/tips";

const load = () => import("@/components/CityScene");
const CityScene = dynamic(load, { ssr: false });

/** Fetches the 3D code ahead of the click. */
export const readyMap = () => void load().catch(() => {});

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const has3D = () => {
  const gl = document.createElement("canvas").getContext("webgl2");
  // Phones allow only a handful at once, so hand this one straight back.
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return Boolean(gl);
};

type Phase = "closed" | "open" | "leaving" | "travelling" | "arriving";

/** The whole city. Pick a stop, and the same fog that joins the districts carries you there. */
export function CityMap({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const labels = useRef<(HTMLElement | null)[]>([]);
  const busy = useRef(false);

  const [phase, setPhase] = useState<Phase>("closed");
  const [stops, setStops] = useState<Stop[]>([]);
  const [here, setHere] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const [going, setGoing] = useState<number | null>(null);
  const [reduce, setReduce] = useState(false);
  const [solid, setSolid] = useState(false);
  const [ready, setReady] = useState(false);
  const [tip, setTip] = useState(0);

  useEffect(() => {
    const el = dialog.current!;
    if (!open || el.open) return;
    // Only the places that exist so far.
    setStops(STOPS.filter((s) => landings.has(s.id)));
    setHere(whereNow().stop);
    setActive(null);
    setGoing(null);
    setReduce(reduced());
    setSolid((s) => s || has3D());
    scroller.lenis?.stop();
    scroller.covered = true;
    el.showModal();
    // Lets the hidden state apply first, so it fades in.
    el.getBoundingClientRect();
    setPhase("open");
  }, [open]);

  // Opens with the keyboard already on the place you are in.
  useEffect(() => {
    if (phase === "open") panel.current!.querySelector<HTMLElement>("[aria-current]")?.focus();
  }, [phase]);

  const finish = useCallback(() => {
    dialog.current!.close();
    scroller.covered = false;
    scroller.lenis?.start();
    busy.current = false;
    setPhase("closed");
    onClose();
  }, [onClose]);

  const close = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setPhase("leaving");
    await wait(300);
    finish();
  }, [finish]);

  const go = useCallback(
    async (i: number) => {
      if (busy.current) return;
      busy.current = true;
      const { id } = stops[i];
      const place = landings.get(id)!;
      setTip((t) => t + 1);
      setGoing(i);
      setPhase("travelling");
      await wait(reduced() ? 400 : 850);

      // Nothing can be seen now: move the page, and wait for the district to be drawn.
      scroller.covered = false;
      travelTo(place.at(), 0);
      const since = performance.now();
      await wait(300);
      while (!place.ready() && performance.now() - since < 5000) await wait(60);

      setPhase("arriving");
      await wait(650);
      finish();
      document.getElementById(id)?.focus({ preventScroll: true });
    },
    [stops, finish],
  );

  // The page behind stays where it is. Arrow keys walk the list instead.
  useEffect(() => {
    const el = dialog.current!;
    const hold = (e: Event) => e.cancelable && e.preventDefault();
    const onKey = (e: KeyboardEvent) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (step) {
        const all = [...panel.current!.querySelectorAll<HTMLElement>("ol button")];
        const at = all.indexOf(document.activeElement as HTMLElement);
        all[(at + step + all.length) % all.length]?.focus();
      }
      if (step || ["PageDown", "PageUp", "Home", "End"].includes(e.key)) e.preventDefault();
    };
    el.addEventListener("wheel", hold, { passive: false });
    el.addEventListener("touchmove", hold, { passive: false });
    el.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("wheel", hold);
      el.removeEventListener("touchmove", hold);
      el.removeEventListener("keydown", onKey);
    };
  }, []);

  const lit = going ?? active;

  return (
    <dialog
      ref={dialog}
      className="city"
      data-phase={phase}
      data-lenis-prevent
      aria-labelledby="city-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      // Browsers may close it themselves on a second Escape.
      onClose={() => !busy.current && phase !== "closed" && finish()}
    >
      <div className="city-view" data-ready={ready}>
        {solid && stops.length > 0 && (
          <CityScene
            stops={stops}
            open={phase !== "closed" && phase !== "arriving"}
            active={active}
            going={going}
            reduce={reduce}
            labels={labels}
            panel={panel}
            onActive={setActive}
            onPick={go}
            onReady={() => setReady(true)}
          />
        )}
        {/* Mouse and touch only: the list says the same to everyone else. */}
        <div className="city-labels" aria-hidden="true">
          {stops.map((s, i) => (
            <button
              key={s.id}
              ref={(el) => {
                labels.current[i] = el;
              }}
              className="city-label"
              type="button"
              tabIndex={-1}
              data-lit={i === lit}
              data-here={i === here}
              onClick={() => go(i)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setActive(i)}
              onPointerLeave={() => setActive(null)}
            >
              <span className="spot-ring" />
              <span className="spot-name">{s.name}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="grain" aria-hidden="true" />

      <div ref={panel} className="city-panel" inert={phase !== "open"}>
        <header>
          <h2 id="city-title">Where to?</h2>
          <button className="tube-link" type="button" onClick={close}>
            Close map
          </button>
        </header>
        <ol>
          {stops.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                className="city-stop"
                aria-current={i === here ? "location" : undefined}
                data-lit={i === lit}
                onClick={() => go(i)}
                onPointerEnter={(e) => e.pointerType === "mouse" && setActive(i)}
                onPointerLeave={() => setActive(null)}
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && setActive(i)}
                onBlur={() => setActive(null)}
              >
                <span className="city-time">{s.time}</span>
                <span className="city-name">{s.name}</span>
                {i === here && (
                  <span className="city-here">
                    <span className="city-you">You&rsquo;re </span>here
                  </span>
                )}
                <Chevrons />
              </button>
            </li>
          ))}
        </ol>
      </div>

      <div className="city-fog" aria-hidden="true">
        {phase === "travelling" && <p>{TIPS[tip % TIPS.length]}</p>}
      </div>
    </dialog>
  );
}
