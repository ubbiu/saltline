"use client";

import { useCallback, useEffect, useState } from "react";
import { Beachfront } from "@/components/Beachfront";
import { Bridge } from "@/components/Bridge";
import { Downtown } from "@/components/Downtown";
import { Garage } from "@/components/Garage";
import { Hud } from "@/components/Hud";
import { Opening } from "@/components/Opening";
import { Radio } from "@/components/Radio";
import { Sunrise } from "@/components/Sunrise";
import { Swamp } from "@/components/Swamp";

export function Experience() {
  const [started, setStarted] = useState(false);
  const start = useCallback(() => setStarted(true), []);

  useEffect(() => {
    document.documentElement.dataset.started = String(started);
  }, [started]);

  return (
    <>
      <main>
        <Opening started={started} onStart={start} />
        <Beachfront started={started} />
        <Swamp started={started} />
        <Bridge started={started} />
        <Downtown started={started} />
        <Garage started={started} />
        <Sunrise started={started} />
      </main>
      <Hud started={started} />
      <Radio started={started} />
    </>
  );
}
