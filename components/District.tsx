"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Chevrons } from "@/components/Chevrons";
import { placeAt, report } from "@/lib/journey";
import { landings, scroller, travelTo } from "@/lib/scroller";
import type { Scene } from "@/lib/shader";
import { warmUp } from "@/lib/warm";

export type Spot = {
  name: string;
  /** Position in the picture, in percent. A function where the view moves with progress. */
  at: [number, number] | ((p: number) => [number, number]);
  /** How far down the section this spot is centred on tall screens */
  beat: number;
  text: string;
};

type Props = {
  id: string;
  title: string;
  intro: string;
  /** Index in the journey's STOPS */
  stop: number;
  spots: Spot[];
  /** [progress, crop] pairs: how tall screens pan across the picture */
  pan: [number, number][];
  /** Vertical crop on very wide screens */
  fy?: number;
  started: boolean;
  /** Comes out of the fog that closed over the previous district */
  blend?: boolean;
  /** Closes over with fog at the end, ready for the next district */
  tail?: boolean;
  /** Under reduced motion: draw the scene as a still picture, or leave the backdrop alone */
  drawStill?: boolean;
  /** `early` only gets the graphics chip ready; nothing is painted or fetched */
  createScene: (canvas: HTMLCanvasElement, early?: boolean) => Promise<Scene | null>;
  /** Behind the live scene, sized to the picture */
  backdrop?: ReactNode;
  /** In front of the live scene, sized to the picture */
  props?: ReactNode;
  /** Over everything, sized to the screen */
  children?: ReactNode;
  /** Build only when it is close, rather than in any quiet moment */
  patient?: boolean;
  onProgress?: (p: number) => void;
  /** Under reduced motion, a change here redraws the still picture */
  version?: string;
};

const RATIO = 85 / 48;

/** Screens of scroll one district takes to give way to the next. Matches --extra in the CSS. */
const CHANGE = 1.2;

const { clamp } = gsap.utils;

const spotAt = ({ at }: Spot, p: number) => {
  const [x, y] = typeof at === "function" ? at(p) : at;
  return { left: `${x.toFixed(3)}%`, top: `${y.toFixed(3)}%` };
};

function panAt(pan: [number, number][], p: number, stepped: boolean) {
  const i = Math.max(1, pan.findIndex(([at]) => at >= p));
  const [[a, from], [b, to]] = [pan[i - 1], pan[i]];
  const t = (p - a) / (b - a);
  return from + (to - from) * (stepped ? Math.round(t) : t * t * (3 - 2 * t));
}

export function District({
  id,
  title,
  intro,
  stop,
  spots,
  pan,
  fy = 0.6,
  started,
  blend = false,
  tail = false,
  drawStill = false,
  createScene,
  backdrop,
  props,
  children,
  patient = false,
  onProgress,
  version,
}: Props) {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const backLayer = useRef<HTMLDivElement>(null);
  const spotLayer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const caption = useRef<HTMLHeadingElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const range = useRef({ start: Infinity, end: Infinity });
  const redraw = useRef(() => {});

  const [open, setOpen] = useState<number | null>(null);
  const [found, setFound] = useState<number[]>([]);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(section.current!);

    mm.add({ reduce: "(prefers-reduced-motion: reduce)", full: "(prefers-reduced-motion: no-preference)" }, (ctx) => {
      const reduce = Boolean(ctx.conditions?.reduce);
      const el = stage.current!;
      const cv = canvas.current!;
      const look = { x: 0, y: 0 };
      let scene: Scene | null = null;
      let p = 0;
      let on = false;
      let fog = 0;
      let [w, h] = [el.clientWidth, el.clientHeight];

      const place = () => {
        const fx = panAt(pan, p, reduce);
        const width = Math.max(w, h * RATIO);
        for (const box of [backLayer.current!, spotLayer.current!]) {
          box.style.width = `${width}px`;
          box.style.transform = `translate(${(w - width) * fx}px, ${(h - width / RATIO) * fy}px)`;
        }
        spots.forEach((spot, i) => {
          if (typeof spot.at === "function") Object.assign(buttons.current[i]!.style, spotAt(spot, p));
        });
        return fx;
      };

      const draw = (time: number) => {
        if (!scene) return;
        scene.draw(time, {
          fx: place(),
          fy,
          lookX: look.x + (reduce ? 0 : Math.sin(time * 0.3) * 0.25),
          lookY: look.y,
          night: placeAt(stop + p).night,
          push: p,
          fog,
          wake: reduce ? 1 : Math.min(1, p / 0.06),
          still: reduce,
        });
        cv.style.visibility = "visible";
        cv.style.opacity = "1";
      };

      const top = () => section.current!.getBoundingClientRect().top + window.scrollY;
      const begin = () => top() + (blend ? el.offsetHeight * CHANGE : 0);
      const finish = () => top() + section.current!.offsetHeight - el.offsetHeight * (tail ? 1 + CHANGE : 1);

      const update = (self: ScrollTrigger) => {
        p = self.progress;
        range.current = { start: self.start, end: self.end };
        const y = self.scroll();
        const change = el.offsetHeight * CHANGE;
        const from = self.start - (blend ? change : 0);
        on = started && y >= from - 1;
        // Fog closes over the old district, the two swap while nothing can be seen, and it clears on the new one.
        const arriving = blend ? clamp(0, 1, (y - from) / change) : 1;
        const leaving = tail ? clamp(0, 1, (y - self.end + change * 0.12) / (change * 0.52)) : 0;
        fog = Math.max(leaving, 1 - clamp(0, 1, (arriving - 0.48) / 0.52));
        // Without a blend it stays hidden until it sits exactly over what came before.
        const shown = !on ? 0 : clamp(0, 1, reduce ? arriving / 0.6 : (arriving - 0.4) / 0.07);
        el.style.opacity = String(blend ? shown : Number(on));
        el.style.setProperty("--unfogged", String(clamp(0, 1, 1 - fog * 1.7)));
        el.dataset.on = String(on && shown > 0.5);
        el.dataset.live = String(on && p > 0.13 && leaving < 0.3);
        // The title has left, so its place is free.
        el.dataset.clear = String(on && p > 0.21 && leaving < 0.3);
        // Halfway through the fog, the map and clock move on too.
        if (leaving > 0 && y > self.end) {
          // The next district reports from here.
        } else if (on && (!blend || arriving > 0.4)) report(stop + Math.min(p, 0.999));
        else if (on) report(stop - 0.001);
        if (p < 0.1 || leaving > 0.3) setOpen(null);
        place();
        onProgress?.(p);
        if (reduce && on) draw(8);
      };
      redraw.current = () => {
        if (reduce && on) draw(8);
      };

      const wide = reduce ? 118 : 140;
      const narrow = reduce ? 118 : 60;
      const tl = gsap.timeline({
        defaults: { ease: "none", snap: { "--w": 4 } },
        scrollTrigger: {
          trigger: section.current,
          start: begin,
          end: finish,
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

      // The clock and the fade also run outside the section's own progress.
      if (blend) {
        ScrollTrigger.create({
          trigger: section.current,
          start: top,
          end: begin,
          onUpdate: () => update(tl.scrollTrigger!),
        });
      }
      if (tail) {
        ScrollTrigger.create({
          trigger: section.current,
          start: finish,
          end: () => finish() + el.offsetHeight * CHANGE,
          onUpdate: () => update(tl.scrollTrigger!),
        });
      }

      const observer = new ResizeObserver(() => {
        [w, h] = [el.clientWidth, el.clientHeight];
        place();
        if (reduce && on) draw(8);
      });
      observer.observe(el);
      if (!started && (!reduce || drawStill)) warmUp(() => createScene(cv, true), patient ? "quick" : "slow");
      if (!started || (reduce && !drawStill)) return () => observer.disconnect();

      // If the graphics chip drops out, fall back to the backdrop.
      const lost = () => {
        scene = null;
        cv.style.visibility = "hidden";
        cv.style.opacity = "0";
      };
      cv.addEventListener("webglcontextlost", lost);

      const aim = { x: 0, y: 0 };
      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        aim.x = (e.clientX / w) * 2 - 1;
        aim.y = (e.clientY / h) * 2 - 1;
      };
      if (!reduce) window.addEventListener("pointermove", onMove, { passive: true });

      let asked = false;
      let gone = false;
      let still = 0;
      const tick = (time: number) => {
        if (scroller.covered) return;
        const y = window.scrollY;
        const { start, end } = range.current;
        // Built in a quiet moment, or at the latest shortly before it is needed. One at a time.
        still = Math.abs(scroller.lenis?.velocity ?? 0) < 0.05 ? still + 1 : 0;
        if (!asked && ((y > start - h * 3 && y < end + h * 2) || (!patient && still > 40 + stop * 50))) {
          asked = true;
          createScene(cv)
            .then((made) => {
              if (gone) return;
              scene = made;
              // One hidden frame now, so the first visible one has nothing left to prepare.
              if (!reduce) draw(time);
              if (reduce && on) draw(8);
            })
            .catch(() => {});
        }
        if (reduce || !on || (blend && fog === 1 && el.style.opacity === "0") || (tail && y > end + h * CHANGE * 0.6)) return;
        look.x += (aim.x - look.x) * 0.05;
        look.y += (aim.y - look.y) * 0.05;
        draw(time);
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
  }, [started, stop, spots, pan, fy, blend, tail, drawStill, createScene, patient, onProgress]);

  useEffect(() => {
    redraw.current();
  }, [version]);

  // A little way in, where the title has arrived.
  useEffect(() => {
    landings.set(id, {
      at: (f = 0.1) => range.current.start + (range.current.end - range.current.start) * f,
      ready: () =>
        canvas.current!.style.visibility === "visible" ||
        (!drawStill && window.matchMedia("(prefers-reduced-motion: reduce)").matches),
    });
    return () => void landings.delete(id);
  }, [id, drawStill]);

  /** Brings a spot into view. Only needed where the picture is wider than the screen. */
  const reveal = (i: number, always = false) => {
    if (!always && spotLayer.current!.offsetWidth - stage.current!.clientWidth < 40) return;
    const { start, end } = range.current;
    travelTo(start + (end - start) * spots[i].beat, 1.2);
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
    if (from !== null) buttons.current[from]?.focus({ preventScroll: true });
  };

  const next = spots.findIndex((_, i) => !found.includes(i));

  return (
    <section
      ref={section}
      id={id}
      className="district"
      data-blend={blend}
      data-tail={tail}
      aria-labelledby={`${id}-title`}
      tabIndex={-1}
      inert={!started}
      onKeyDown={(e) => e.key === "Escape" && open !== null && close()}
    >
      <div ref={stage} className="stage" data-on="false" data-live="false">
        <div ref={backLayer} className="picture">
          {backdrop}
        </div>
        <canvas ref={canvas} className="plate living" aria-hidden="true" />
        <div className="shade" aria-hidden="true" />
        <div className="grain" aria-hidden="true" />

        <div className="frame">
          <div className="line">
            <h2 className="stretch" id={`${id}-title`}>
              {title}
            </h2>
            <p className="sub">{intro}</p>
          </div>
        </div>

        <div ref={spotLayer} className="picture spots">
          {props}
          {spots.map((spot, i) => (
            <button
              key={spot.name}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              className="spot"
              type="button"
              style={spotAt(spot, spot.beat)}
              data-found={found.includes(i)}
              aria-expanded={open === i}
              onClick={() => (open === i ? close() : show(i))}
              onFocus={(e) => {
                // Tabbing here from anywhere brings the spot on screen.
                const hidden = stage.current!.dataset.live !== "true" || window.scrollY > range.current.end + 1;
                if (e.currentTarget.matches(":focus-visible")) reveal(i, hidden);
              }}
            >
              <span className="spot-ring" aria-hidden="true" />
              <span className="spot-name">{spot.name}</span>
              {found.includes(i) && <span className="unseen">, found</span>}
            </button>
          ))}
        </div>

        {children}

        <div className="caption" data-open={open !== null} role="region" aria-label="What you found" inert={open === null}>
          {open !== null && (
            <>
              <div>
                <h3 ref={caption} tabIndex={-1}>
                  {spots[open].name}
                </h3>
                <p>{spots[open].text}</p>
              </div>
              <div className="caption-actions">
                {next >= 0 ? (
                  <button className="neon" type="button" onClick={() => show(next)}>
                    <span>{spots[next].name}</span>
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
