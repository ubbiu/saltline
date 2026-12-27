"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import gsap from "gsap";
import { Chevrons } from "@/components/Chevrons";
import { follow } from "@/lib/journey";
import { levels, listen, radioNow, SILENT, STATIONS, toggleRadio, tune } from "@/lib/radio";

const SIGNAL = { clear: "", tuning: "Tuning in", weak: "Weak signal out here", lost: "No signal. Try again." };

/** Two stations and a switch. Silent until somebody presses it. */
export function Radio({ started }: { started: boolean }) {
  const { on, tuned, signal, tried } = useSyncExternalStore(listen, radioNow, () => SILENT);
  const box = useRef<HTMLElement>(null);
  const bars = useRef<HTMLSpanElement>(null);

  // Waits until the title has left the top of the screen.
  useEffect(() => follow((p) => (box.current!.dataset.early = String(p.position < 0.14))), []);

  // R for radio
  useEffect(() => {
    if (!started) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "r" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) toggleRadio();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [started]);

  // The bars follow the music.
  useEffect(() => {
    if (!on || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lines = [...bars.current!.children] as HTMLElement[];
    const loud = lines.map(() => 0);
    const tick = () => {
      levels(loud);
      lines.forEach((line, i) => (line.style.transform = `scaleY(${(0.18 + loud[i] * 0.95).toFixed(3)})`));
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      lines.forEach((line) => (line.style.transform = ""));
    };
  }, [on]);

  return (
    <aside ref={box} className="radio" aria-label="Radio" data-on={on} data-signal={signal} data-tried={tried} data-tuned={tuned} data-early="true">
      <button className="neon radio-key" type="button" aria-keyshortcuts="r" onClick={toggleRadio}>
        <span ref={bars} className="bars" data-off={tried && !on} aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        {on ? (
          <span className="radio-word">Mute</span>
        ) : tried ? (
          <span className="radio-word">Unmute</span>
        ) : (
          <span className="radio-word">
            <span className="radio-play">Play </span>radio
          </span>
        )}
      </button>
      <div className="stations" role="group" aria-label="Stations">
        <span className="needle" aria-hidden="true" />
        {STATIONS.map(({ id, name, dial }, i) => (
          <button key={id} className="station" type="button" aria-pressed={on && i === tuned} onClick={() => void tune(i)}>
            <span className="station-dial">{dial}</span> <span>{name}</span>
          </button>
        ))}
      </div>
      {/* Small screens have room for one: press it to go to the other. */}
      <button className="station-next" type="button" onClick={() => void tune((tuned + 1) % STATIONS.length)}>
        <span className="unseen">Change station, now on </span>
        <span className="station-now">{signal === "weak" ? "Weak signal" : signal === "tuning" ? "Tuning in" : STATIONS[tuned].name}</span>
        <Chevrons />
      </button>
      <p className="signal" role="status">
        {SIGNAL[signal]}
      </p>
    </aside>
  );
}
