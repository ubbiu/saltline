import type Lenis from "lenis";

/** The one smooth scroller, shared so any section can move the page. Null under reduced motion. */
export const scroller: { lenis: Lenis | null } = { lenis: null };

export function travelTo(y: number, seconds = 1.6) {
  if (scroller.lenis) {
    scroller.lenis.start();
    scroller.lenis.scrollTo(y, seconds ? { duration: seconds, force: true } : { immediate: true, force: true });
  } else window.scrollTo(0, y);
}
