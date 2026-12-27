"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Chevrons } from "@/components/Chevrons";
import { placeAt, report } from "@/lib/journey";
import { travelTo } from "@/lib/scroller";
import { still } from "@/lib/stills";
import { createStripScene } from "@/lib/strip-scene";

/** x and y are positions in the photograph. `beat` is how far down the section each spot is centred on phones. */
const SPOTS = [
  {
    name: "Hotel sign",
    x: 68.7,
    y: 40,
    beat: 0.28,
    text: "The night clerk doesn't look up. “Not ours. But a voice rang the desk an hour ago, asking if you'd arrived yet.”",
  },
  {
    name: "Wet road",
    x: 53,
    y: 74,
    beat: 0.55,
    text: "It hasn't rained in nine days. The water is coming up through the storm drains, and it tastes of salt.",
  },
  {
    name: "Lifeguard hut",
    x: 16.6,
    y: 59.5,
    beat: 0.85,
    text: "Shut for the night, lamp still on. Chalked across the door: go inland, and follow the radio until it stops.",
  },
];

/** On tall screens the view pans from the hotel, over the road, to the beach. */
const PAN = [
  [0, 0.8],
  [0.32, 0.8],
  [0.52, 0.54],
  [0.6, 0.54],
  [0.83, 0.05],
  [1, 0.05],
];

function panAt(p: number, stepped: boolean) {
  const i = Math.max(1, PAN.findIndex(([at]) => at >= p));
  const [[a, from], [b, to]] = [PAN[i - 1], PAN[i]];
  const t = (p - a) / (b - a);
  return from + (to - from) * (stepped ? Math.round(t) : t * t * (3 - 2 * t));
}

const strip = still("strip");

export function Beachfront({ started }: { started: boolean }) {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const spotLayer = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const caption = useRef<HTMLHeadingElement>(null);
  const spots = useRef<(HTMLButtonElement | null)[]>([]);

  const [open, setOpen] = useState<number | null>(null);
  const [found, setFound] = useState<number[]>([]);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(section.current!);

    mm.add({ reduce: "(prefers-reduced-motion: reduce)", full: "(prefers-reduced-motion: no-preference)" }, (ctx) => {
      const reduce = Boolean(ctx.conditions?.reduce);
      const el = stage.current!;
      let p = 0;
      let on = false;
      let [w, h] = [el.clientWidth, el.clientHeight];

      const place = () => {
        const fx = panAt(p, reduce);
        const width = Math.max(w, (h * 85) / 48);
        for (const box of [layer.current!, spotLayer.current!]) {
          box.style.width = `${width}px`;
          box.style.transform = `translate(${(w - width) * fx}px, ${(h - (width * 48) / 85) * 0.6}px)`;
        }
        return fx;
      };

      const update = (self: ScrollTrigger) => {
        p = self.progress;
        on = started && self.scroll() >= self.start - 1;
        // Hidden until it sits exactly over the end of the flight, so the join can't be seen.
        el.dataset.on = String(on);
        el.dataset.live = String(on && p > 0.13);
        if (on) report(1 + Math.min(p, 0.999));
        if (p < 0.1) setOpen(null);
        place();
      };

      const wide = reduce ? 118 : 140;
      const narrow = reduce ? 118 : 60;
      const tl = gsap.timeline({
        defaults: { ease: "none", snap: { "--w": 4 } },
        scrollTrigger: {
          trigger: section.current,
          start: "top top",
          end: "bottom bottom",
          scrub: true,
          onUpdate: update,
          onRefresh: update,
        },
      });
      tl.fromTo(".line", { opacity: 0 }, { opacity: 1, duration: 0.04 }, 0.005)
        .fromTo(".stretch", { "--w": narrow }, { "--w": wide, duration: 0.07 }, 0.005)
        .to(".stretch", { "--w": narrow, duration: 0.05 }, 0.17)
        .to(".line", { opacity: 0, duration: 0.03 }, 0.19)
        .set({}, {}, 1);

      const observer = new ResizeObserver(() => {
        [w, h] = [el.clientWidth, el.clientHeight];
        place();
      });
      observer.observe(el);
      if (reduce || !started) return () => observer.disconnect();

      const cv = canvas.current!;
      const img = photo.current!;
      let scene: ReturnType<typeof createStripScene> = null;
      let gone = false;
      img
        .decode()
        .then(() => {
          if (!gone) scene = createStripScene(cv, img);
        })
        .catch(() => {});
      // If the graphics chip drops out, fall back to the photograph.
      const lost = () => {
        scene = null;
        cv.style.visibility = "hidden";
      };
      cv.addEventListener("webglcontextlost", lost);

      const look = { x: 0, y: 0 };
      const aim = { x: 0, y: 0 };
      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        aim.x = (e.clientX / w) * 2 - 1;
        aim.y = (e.clientY / h) * 2 - 1;
      };
      window.addEventListener("pointermove", onMove, { passive: true });

      const tick = (time: number) => {
        if (!scene || !on || section.current!.getBoundingClientRect().bottom <= 0) return;
        look.x += (aim.x - look.x) * 0.05;
        look.y += (aim.y - look.y) * 0.05;
        scene.draw(time, {
          fx: place(),
          fy: 0.6,
          lookX: look.x + Math.sin(time * 0.3) * 0.25,
          lookY: look.y,
          night: placeAt(1 + p).night,
          push: p,
          wake: Math.min(1, p / 0.06),
        });
        cv.style.visibility = "visible";
      };
      gsap.ticker.add(tick);

      return () => {
        gone = true;
        observer.disconnect();
        gsap.ticker.remove(tick);
        window.removeEventListener("pointermove", onMove);
        cv.removeEventListener("webglcontextlost", lost);
      };
    });

    return () => mm.revert();
  }, [started]);

  /** Brings a spot into view. Only needed where the photograph is wider than the screen. */
  const reveal = (i: number, always = false) => {
    if (!always && layer.current!.offsetWidth - stage.current!.clientWidth < 40) return;
    const el = section.current!;
    const top = el.getBoundingClientRect().top + window.scrollY;
    travelTo(top + (el.offsetHeight - window.innerHeight) * SPOTS[i].beat, 1.2);
  };

  const show = (i: number) => {
    setOpen(i);
    setFound((f) => (f.includes(i) ? f : [...f, i]));
    reveal(i);
  };

  useEffect(() => {
    if (open !== null) caption.current?.focus({ preventScroll: true });
  }, [open]);

  const close = () => {
    const from = open;
    setOpen(null);
    if (from !== null) spots.current[from]?.focus({ preventScroll: true });
  };

  const next = SPOTS.findIndex((_, i) => !found.includes(i));

  return (
    <section
      ref={section}
      id="beachfront"
      className="beach"
      aria-labelledby="beachfront-title"
      tabIndex={-1}
      inert={!started}
      onKeyDown={(e) => e.key === "Escape" && open !== null && close()}
    >
      <div ref={stage} className="stage" data-on="false" data-live="false">
        <div ref={layer} className="photo-layer">
          <img
            ref={photo}
            src={started ? strip.src : undefined}
            srcSet={started ? strip.srcSet : undefined}
            sizes={strip.sizes}
            alt=""
          />
        </div>
        <canvas ref={canvas} className="plate living" aria-hidden="true" />
        <div className="shade" aria-hidden="true" />
        <div className="grain" aria-hidden="true" />

        <div className="frame">
          <div className="line">
            <h2 className="stretch" id="beachfront-title">
              Beachfront
            </h2>
            <p className="sub">
              Marlight Avenue. The hotel sign is lit and the road is still wet. Somebody here is expecting you.
            </p>
          </div>
        </div>

        <div ref={spotLayer} className="photo-layer spots">
          <svg className="hut" viewBox="0 0 90 100" aria-hidden="true">
            <path d="M6 40L45 14l39 26v6h-8v26h6v5H8v-5h6V46H6z" />
            <path d="M18 77l-5 23M72 77l5 23M45 77v23M20 98l24-20M70 98L46 78M76 74l14 26" className="hut-legs" />
            <rect className="hut-lamp" x="38" y="50" width="14" height="14" />
          </svg>
          {SPOTS.map((spot, i) => (
            <button
              key={spot.name}
              ref={(el) => {
                spots.current[i] = el;
              }}
              className="spot"
              type="button"
              style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
              data-found={found.includes(i)}
              aria-expanded={open === i}
              onClick={() => (open === i ? close() : show(i))}
              onFocus={(e) => {
                // Tabbing here from anywhere brings the spot on screen.
                const hidden = stage.current!.dataset.live !== "true";
                if (e.currentTarget.matches(":focus-visible")) reveal(i, hidden);
              }}
            >
              <span className="spot-ring" aria-hidden="true" />
              <span className="spot-name">{spot.name}</span>
              {found.includes(i) && <span className="unseen">, found</span>}
            </button>
          ))}
        </div>

        <div className="caption" data-open={open !== null} role="region" aria-label="What you found" inert={open === null}>
          {open !== null && (
            <>
              <div>
                <h3 ref={caption} tabIndex={-1}>
                  {SPOTS[open].name}
                </h3>
                <p>{SPOTS[open].text}</p>
              </div>
              <div className="caption-actions">
                {next >= 0 ? (
                  <button className="neon" type="button" onClick={() => show(next)}>
                    <span>{SPOTS[next].name}</span>
                    <Chevrons />
                  </button>
                ) : (
                  <p className="all-found">All three found</p>
                )}
                <button className="tube-link" type="button" onClick={close}>
                  Close
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
