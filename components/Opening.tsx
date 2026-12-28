"use client";

import { BASE } from "@/lib/base";
import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { Chevrons } from "@/components/Chevrons";
import { createFlight, type Flight } from "@/lib/flight-scene";
import { report } from "@/lib/journey";
import { landings, scroller, travelTo } from "@/lib/scroller";
import { still } from "@/lib/stills";
import { TIPS } from "@/lib/tips";
import { titleOver, titleReady } from "@/lib/warm";

/** Where in the flight the one still picture is taken, for reduced motion */
const STILL_AT = 0.27;
const REDUCE = "(prefers-reduced-motion: reduce)";

/** Fades a full-screen layer, and drops it from painting altogether once it can't be seen. */
function show(el: HTMLElement, opacity: number, covered = false) {
  el.style.opacity = String(opacity);
  el.style.visibility = opacity === 0 || covered ? "hidden" : "visible";
}

const clamp01 = gsap.utils.clamp(0, 1);

/** Fetches a photograph, reporting how much of it is in, and decodes it off the main thread. */
async function photo(src: string, signal: AbortSignal, onPart?: (part: number) => void) {
  const res = await fetch(src, { signal });
  if (!res.ok || !res.body) throw new Error(String(res.status));
  const size = Number(res.headers.get("content-length"));
  const reader = res.body.getReader();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    if (size) onPart?.(Math.min(1, got / size));
  }
  return createImageBitmap(new Blob(parts, { type: "image/webp" }));
}

const coastStill = still("coast");
const stripStill = still("strip");

export function Opening({ started, onStart }: { started: boolean; onStart: () => void }) {
  const section = useRef<HTMLElement>(null);
  const coast = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const strip = useRef<HTMLImageElement>(null);
  const skyline = useRef<HTMLImageElement>(null);

  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [tip, setTip] = useState(0);

  // Hold the page at the top until the visitor presses start.
  useEffect(() => {
    if (started) return;
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    document.documentElement.classList.add("is-held");
    return () => document.documentElement.classList.remove("is-held");
  }, [started]);

  const start = useCallback(() => {
    onStart();
    // Lets the arrow keys and Page Down scroll the flight straight away.
    section.current?.focus({ preventScroll: true });
  }, [onStart]);

  useEffect(() => {
    if (!started) return;
    titleOver();
    scroller.lenis?.start();
  }, [started]);

  useEffect(() => {
    landings.set("offshore", { at: () => 0, ready: () => true });
    return () => void landings.delete("offshore");
  }, []);

  useEffect(() => {
    if (ready) titleReady();
  }, [ready]);

  // Like a console title screen: Enter works wherever focus is, unless it is on a control.
  useEffect(() => {
    if (started || !ready) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && !(e.target as Element).closest?.("a, button")) start();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ready, started, start]);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });

    const mm = gsap.matchMedia(section.current!);

    mm.add({ reduce: REDUCE, full: "(prefers-reduced-motion: no-preference)" }, (ctx) => {
      const reduce = Boolean(ctx.conditions?.reduce);
      const cv = canvas.current!;
      const loading = new AbortController();
      const look = { x: 0, y: 0 };
      const aim = { x: 0, y: 0 };
      let flight: Flight | null = null;
      let p = 0;

      const render = () => {
        const flying = reduce ? Number(p >= 0.33) : clamp01((p - 0.015) / 0.035);
        const landed = reduce ? Number(p >= 0.66) : clamp01((p - 0.9) / 0.05);
        const canFly = flight ? flying : 0;
        // Reduced motion fades in CSS, so layers underneath have to stay painted.
        show(coast.current!, 1, !reduce && canFly === 1);
        show(cv, canFly, !reduce && landed === 1);
        show(strip.current!, landed);
        show(skyline.current!, 1 - canFly);
      };
      // The first and last stretches rest on the plain photographs.
      const draw = (time: number) => flight?.draw(time, reduce ? STILL_AT : clamp01((p - 0.05) / 0.85), look);

      const lost = () => {
        flight = null;
        render();
      };
      cv.addEventListener("webglcontextlost", lost);
      const observer = new ResizeObserver(() => reduce && draw(8));
      observer.observe(cv);
      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        aim.x = (e.clientX / innerWidth) * 2 - 1;
        aim.y = (e.clientY / innerHeight) * 2 - 1;
      };
      if (!reduce) window.addEventListener("pointermove", onMove, { passive: true });

      // The full-size photographs even on phones: the camera goes right up to them.
      const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
      const width = saveData ? 1600 : 2560;
      const load = async () => {
        const first = await photo(`${BASE}/stills/coast-${width}.webp`, loading.signal, (part) => setProgress(part * 0.9));
        const made = await createFlight(cv, first);
        if (loading.signal.aborted) return;
        flight = made;
        draw(8);
        render();
        setProgress(1);
        setReady(true);
        if (made && !reduce) await made.land(await photo(`${BASE}/stills/strip-${width}.webp`, loading.signal));
      };
      // Without it the two photographs still cross-fade.
      load().catch(() => loading.signal.aborted || setReady(true));
      // A slow connection should never trap anyone on the title screen.
      const giveUp = window.setTimeout(() => setReady(true), 8000);

      let smooth: Lenis | null = null;
      const tick = (t: number) => {
        smooth?.raf(t * 1000);
        if (scroller.covered || p < 0.01 || p > 0.955) return;
        look.x += (aim.x - look.x) * 0.05;
        look.y += (aim.y - look.y) * 0.05;
        draw(t);
      };
      if (!reduce) {
        smooth = new Lenis({ lerp: 0.11 });
        scroller.lenis = smooth;
        if (document.documentElement.classList.contains("is-held")) smooth.stop();
        smooth.on("scroll", ScrollTrigger.update);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);
      }

      const tl = gsap.timeline({
        // Each new width is a new font instance to lay out, so step through a small reusable set.
        defaults: { ease: "none", snap: { "--w": 4 } },
        scrollTrigger: {
          trigger: section.current,
          start: "top top",
          end: "bottom bottom",
          scrub: true,
          onUpdate: (self) => {
            p = self.progress;
            if (p < 1) report(p);
            render();
          },
          onRefresh: (self) => {
            p = self.progress;
            render();
          },
        },
      });

      // Headlines widen as they arrive and narrow as they leave.
      const wide = reduce ? 118 : 140;
      const narrow = reduce ? 118 : 60;
      if (reduce) {
        tl.to(".wordmark", { opacity: 0, duration: 0.06 }, 0.1);
      } else {
        tl.to(".wordmark", { "--w": 50, yPercent: -30, duration: 0.13 }, 0).to(
          ".wordmark",
          { opacity: 0, duration: 0.05 },
          0.08,
        );
      }
      tl.to(".hint", { autoAlpha: 0, duration: 0.03 }, 0.02);

      const line = (el: string, at: number, out: number) => {
        tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.05 }, at);
        tl.fromTo(`${el} .stretch`, { "--w": narrow }, { "--w": wide, duration: 0.09 }, at);
        tl.to(`${el} .stretch`, { "--w": narrow, duration: 0.07 }, out);
        tl.to(el, { opacity: 0, duration: 0.05 }, out + 0.02);
      };
      line(".line-1", 0.2, 0.42);
      line(".line-2", 0.56, 0.8);
      tl.set({}, {}, 1);

      return () => {
        loading.abort();
        cv.removeEventListener("webglcontextlost", lost);
        window.removeEventListener("pointermove", onMove);
        observer.disconnect();
        window.clearTimeout(giveUp);
        gsap.ticker.remove(tick);
        smooth?.destroy();
        scroller.lenis = null;
      };
    });

    return () => mm.revert();
  }, []);

  const skip = (e: React.MouseEvent) => {
    e.preventDefault();
    document.documentElement.classList.remove("is-held");
    onStart();
    const target = document.getElementById("beachfront")!;
    // Wait for the hold to lift before moving.
    requestAnimationFrame(() => {
      // A little way in, where the title has arrived.
      travelTo(target.offsetTop + window.innerHeight * 0.34, 0);
      target.focus({ preventScroll: true });
    });
  };

  // For anyone who clicks the prompt instead of scrolling: flies to the first headline.
  const flyIn = () => {
    const el = section.current!;
    travelTo(el.offsetTop + (el.offsetHeight - window.innerHeight) * (scroller.lenis ? 0.33 : 0.5), 4);
  };

  // While loading, tips turn over with real progress. Afterwards only the visitor changes them.
  const shownTip = (tip + (ready ? TIPS.length - 1 : Math.floor(progress * (TIPS.length - 1)))) % TIPS.length;

  return (
    <>
      <a className="skip" href="#beachfront" onClick={skip}>
        Skip the flight
      </a>

      <section ref={section} id="offshore" className="flight" aria-label="Flight over Saltline" tabIndex={-1} data-started={started}>
        <div className="stage">
          <img
            ref={coast}
            className="plate"
            src={coastStill.src}
            srcSet={coastStill.srcSet}
            sizes={coastStill.sizes}
            alt="Saltline at sunset: a curved beach, a palm-lined road and pale deco towers"
            fetchPriority="high"
          />
          <canvas ref={canvas} className="plate" aria-hidden="true" />
          <img
            ref={strip}
            className="plate strip"
            // Requested once the flight is ready, so it never delays the start button.
            src={ready ? stripStill.src : undefined}
            srcSet={ready ? stripStill.srcSet : undefined}
            sizes={stripStill.sizes}
            alt="Marlight Avenue at dusk, neon reflected in the wet road"
            fetchPriority="low"
          />
          <div className="shade" aria-hidden="true" />

          <h1 className="wordmark" aria-label="Saltline">
            <span aria-hidden="true">Salt</span>
            <span aria-hidden="true">line</span>
          </h1>
          {/* The skyline again, cut out, so the towers stand in front of the title. */}
          <img
            ref={skyline}
            className="skyline"
            src={coastStill.src}
            srcSet={coastStill.srcSet}
            sizes={coastStill.sizes}
            alt=""
          />
          <div className="grain" aria-hidden="true" />

          <div className="frame">
            <div className="start-panel" inert={started}>
              <button
                className="neon start"
                type="button"
                aria-disabled={!ready}
                style={{ "--lit": progress } as React.CSSProperties}
                onClick={() => ready && start()}
              >
                <span>{ready ? "Press start" : `Loading ${Math.round(progress * 100)}%`}</span>
                {ready && <Chevrons />}
              </button>
              <div className="tip">
                <p>{TIPS[shownTip]}</p>
                <button className="tube-link" type="button" onClick={() => setTip((t) => t + 1)}>
                  Another tip
                </button>
              </div>
            </div>

            <div className="hint">
              {started && (
                <button className="neon fly" type="button" onClick={flyIn}>
                  <span>Scroll to fly in</span>
                  <Chevrons down />
                </button>
              )}
            </div>

            <div className="line line-1">
              <p className="stretch">One parcel.</p>
              <p className="sub">It was on your back seat when you came out of the diner. No name, no stamp.</p>
            </div>
            <div className="line line-2">
              <p className="stretch">One night.</p>
              <p className="sub">The note says to deliver it before sunrise. It doesn&rsquo;t say where.</p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
