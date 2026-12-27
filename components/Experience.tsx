"use client";

import { useCallback, useEffect, useState } from "react";
import { Beachfront } from "@/components/Beachfront";
import { Hud } from "@/components/Hud";
import { Opening } from "@/components/Opening";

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
      </main>
      <Hud />
    </>
  );
}
