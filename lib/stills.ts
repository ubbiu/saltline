import { BASE } from "./base";

export const still = (name: "coast" | "strip") => ({
  src: `${BASE}/stills/${name}-1600.webp`,
  srcSet: [960, 1600, 2560].map((w) => `${BASE}/stills/${name}-${w}.webp ${w}w`).join(", "),
  // Phones ask for a smaller still than their pixel ratio would: the crop hides the difference.
  sizes: "(max-width: 767px) 90vh, max(100vw, 178vh)",
});
