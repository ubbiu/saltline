import type Lenis from "lenis";

/** The one smooth scroller, shared so any section can move the page. Null under reduced motion. */
export const scroller: { lenis: Lenis | null; covered: boolean } = {
  lenis: null,
  /** The city map is on top: nothing underneath needs drawing. */
  covered: false,
};

/** Where the city map can take you: a scroll position, and whether there is something to see there yet. */
export const landings = new Map<string, { at: (progress?: number) => number; ready: () => boolean }>();

export function travelTo(y: number, seconds = 1.6) {
  if (scroller.lenis) {
    scroller.lenis.start();
    scroller.lenis.scrollTo(y, seconds ? { duration: seconds, force: true } : { immediate: true, force: true });
  } else window.scrollTo(0, y);
}
