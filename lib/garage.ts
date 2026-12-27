export const CARS = [
  {
    name: "Low Tide",
    text: "There's a dent in the back seat, exactly the size of your parcel. The engine is still warm.",
  },
  {
    name: "Breakwater",
    text: "Sand in the footwells, a hotel key in the ashtray. Somebody checked in and never checked out.",
  },
  {
    name: "Night Heron",
    text: "The radio is already on. A voice is reading out street names, and it has just reached yours.",
  },
];

export const PAINTS = [
  { name: "Coral", colour: "#ff6a5a" },
  { name: "Sea glass", colour: "#3fd6b6" },
  { name: "Sodium lamp", colour: "#ffab33" },
  { name: "Flamingo", colour: "#ff3f80" },
  { name: "Violet hour", colour: "#6a55e0" },
  { name: "Salt", colour: "#f6e9dc" },
];

/** What has been picked. The scene reads this on every frame. */
export const garage = {
  paints: [0, 2, 1],
  /** The last one picked, painted or turned: it takes you to the sunrise */
  mine: 0,
  /** How far each car has been turned by hand */
  turns: [0, 0, 0],
};

const ease = (from: number, to: number, p: number) => {
  const t = Math.min(1, Math.max(0, (p - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Which car is under the light at this point of the scroll: 0, 1, 2, or on the way between. */
export const carAt = (p: number) => ease(0.36, 0.46, p) + ease(0.62, 0.72, p);

/** Where to scroll to for each car. */
export const BEATS = [0.27, 0.54, 0.86];
