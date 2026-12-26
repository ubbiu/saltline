"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { Chevrons } from "@/components/Chevrons";
import { FRAME_COUNT, FRAME_RATIO, FrameStore, loadOrder } from "@/lib/frames";
import { scroller, travelTo } from "@/lib/scroller";

const TIPS = [
  "Taxis know every shortcut. They won't tell you which ones.",
  "The low road floods at midnight. Cross before the tide does.",
  "If the radio cuts out, you're close to the swamp.",
  "Neon means open. Flickering neon means open to negotiation.",
];

/** Frames needed before start unlocks: every 16th one, plus the last. */
const FIRST_PASS = Math.ceil(FRAME_COUNT / 16) + 1;
const REDUCED_FRAME = 50;
const STRIP_SET = "/stills/strip-960.webp 960w, /stills/strip-1600.webp 1600w, /stills/strip-2560.webp 2560w";
const COAST_SET = "/stills/coast-960.webp 960w, /stills/coast-1600.webp 1600w, /stills/coast-2560.webp 2560w";
const REDUCE = "(prefers-reduced-motion: reduce)";

// Phones ask for a smaller still than their pixel ratio would: the crop hides the difference.
const SIZES = "(max-width: 767px) 90vh, max(100vw, 178vh)";

/** Fades a full-screen layer, and drops it from painting altogether once it can't be seen. */
function show(el: HTMLElement, opacity: number, covered = false) {
  el.style.opacity = String(opacity);
  el.style.visibility = opacity === 0 || covered ? "hidden" : "visible";
}

const clamp01 = gsap.utils.clamp(0, 1);
const lerp = gsap.utils.interpolate;

export function Opening() {
  const section = useRef<HTMLElement>(null);
  const coast = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const strip = useRef<HTMLImageElement>(null);
  const skyline = useRef<HTMLImageElement>(null);

  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [started, setStarted] = useState(false);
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
    setStarted(true);
    // Lets the arrow keys and Page Down scroll the flight straight away.
    section.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (started) scroller.lenis?.start();
  }, [started]);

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
      const store = new FrameStore(() => render());
      const cv = canvas.current!;
      const g = cv.getContext("2d", { alpha: false })!;
      let p = 0;
      let drawn = -1;

      const render = (force = false) => {
        // The first and last stretches rest on the full-resolution stills.
        const flight = clamp01((p - 0.05) / 0.85);
        const wanted = reduce ? REDUCED_FRAME : Math.round(flight * (FRAME_COUNT - 1));
        store.focus(wanted);
        const frame = store.nearest(wanted);
        if (frame && (force || frame.index !== drawn)) {
          // The crop follows the frame, not the scroll, so a frame looks the same in both directions.
          // It starts and ends on the crops the two stills use in the CSS.
          const along = frame.index / (FRAME_COUNT - 1);
          const fx = lerp(0.79, 0.8, along);
          const fy = lerp(0.25, 0.6, along);
          const scale = Math.max(cv.width / FRAME_RATIO, cv.height);
          const w = scale * FRAME_RATIO;
          g.imageSmoothingQuality = "high";
          g.drawImage(frame.image, (cv.width - w) * fx, (cv.height - scale) * fy, w, scale);
          drawn = frame.index;
        }

        const flying = reduce ? Number(p >= 0.33) : clamp01((p - 0.015) / 0.035);
        const landed = reduce ? Number(p >= 0.66) : clamp01((p - 0.9) / 0.05);
        const canFly = frame ? flying : 0;
        // Reduced motion fades in CSS, so layers underneath have to stay painted.
        show(coast.current!, 1, !reduce && canFly === 1);
        show(cv, canFly, !reduce && landed === 1);
        show(strip.current!, landed);
        show(skyline.current!, 1 - canFly);
      };

      const resize = () => {
        cv.width = cv.clientWidth;
        cv.height = cv.clientHeight;
        render(true);
      };
      const observer = new ResizeObserver(resize);
      observer.observe(cv);

      // Phones and data-saver visitors get every second frame.
      const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
      const light = saveData || window.matchMedia("(max-width: 767px), (max-height: 480px)").matches;
      const order = reduce ? [REDUCED_FRAME] : loadOrder(FRAME_COUNT, light ? 2 : 1);
      const needed = Math.min(order.length, FIRST_PASS);

      store.load(order, (done) => {
        if (done <= needed) setProgress(done / needed);
        if (done === needed) setReady(true);
        render();
      });
      // A slow connection should never trap anyone on the title screen.
      const giveUp = window.setTimeout(() => setReady(true), 8000);

      let smooth: Lenis | null = null;
      const tick = (t: number) => smooth?.raf(t * 1000);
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

      const line = (el: string, at: number, out: number | null) => {
        tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.05 }, at);
        tl.fromTo(`${el} .stretch`, { "--w": narrow }, { "--w": wide, duration: 0.09 }, at);
        if (out !== null) {
          tl.to(`${el} .stretch`, { "--w": narrow, duration: 0.07 }, out);
          tl.to(el, { opacity: 0, duration: 0.05 }, out + 0.02);
        }
      };
      line(".line-1", 0.17, 0.37);
      line(".line-2", 0.47, 0.67);
      line(".line-3", 0.82, null);
      tl.set({}, {}, 1);

      return () => {
        store.cancel();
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
    setStarted(true);
    const target = document.getElementById("marlight")!;
    // Wait for the hold to lift before moving.
    requestAnimationFrame(() => {
      const y = section.current!.offsetTop + section.current!.offsetHeight - window.innerHeight;
      travelTo(y, 0);
      target.focus({ preventScroll: true });
    });
  };

  // For anyone who clicks the prompt instead of scrolling: flies to the first headline.
  const flyIn = () => {
    const el = section.current!;
    travelTo(el.offsetTop + (el.offsetHeight - window.innerHeight) * (scroller.lenis ? 0.29 : 0.5), 4);
  };

  // While loading, tips turn over with real progress. Afterwards only the visitor changes them.
  const shownTip = (tip + (ready ? TIPS.length - 1 : Math.floor(progress * (TIPS.length - 1)))) % TIPS.length;

  return (
    <>
      <a className="skip" href="#marlight" onClick={skip}>
        Skip the flight
      </a>

      <section ref={section} className="flight" aria-label="Flight over Saltline" tabIndex={-1} data-started={started}>
        <div className="stage">
          <img
            ref={coast}
            className="plate"
            src="/stills/coast-1600.webp"
            srcSet={COAST_SET}
            sizes={SIZES}
            alt="Saltline at sunset: a curved beach, a palm-lined road and pale deco towers"
            fetchPriority="high"
          />
          <canvas ref={canvas} className="plate" aria-hidden="true" />
          <img
            ref={strip}
            className="plate strip"
            // Requested once the first frames are in, so it never delays the start button.
            src={ready ? "/stills/strip-1600.webp" : undefined}
            srcSet={ready ? STRIP_SET : undefined}
            sizes={SIZES}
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
            src="/stills/coast-1600.webp"
            srcSet={COAST_SET}
            sizes={SIZES}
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
            <div className="line line-3" id="marlight" tabIndex={-1}>
              <h2 className="stretch">Marlight Avenue</h2>
              <p className="sub">
                <time>20:30</time> The hotel sign is lit and the road is still wet. Somebody here is expecting you.
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
