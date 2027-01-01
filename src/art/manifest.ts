/** Centralized art manifest. Every SVG layer in `public/art/` is
 *  described here with its role, z-index, frame count per mode, and
 *  which scene modes it appears in.
 *
 *  `src(mode, frame)` returns the relative URL path from `/art/...`.
 *  The `frame` argument is 0-indexed.
 *
 *  `frameCount(mode)` returns how many frames exist for the given
 *  scene mode. A count of 1 means "static" (no animation).
 */

export type SceneMode = "OFF" | "ON";

export interface SpriteEntry {
  id: string;
  /** Human-readable description (a11y alt text). */
  alt: string;
  /** Painter's-order stacking (higher = in front). */
  zIndex: number;
  /** Which scene modes this layer is visible in. */
  visibleIn: SceneMode[];
  /** Number of frames for the given mode. 1 = static. */
  frameCount(mode: SceneMode): number;
  /** File path relative to the site root (starts with "/art/"). */
  src(mode: SceneMode, frame: number): string;
  /** Base opacity for the layer (1 = fully opaque). */
  opacity?: number;
}

export const SPHERE: SpriteEntry[] = [
  {
    id: "wall",
    alt: "Bathroom tiled wall background",
    zIndex: 0,
    visibleIn: ["OFF", "ON"],
    frameCount: () => 1,
    src: () => "/art/wall_off.svg",
  },
  {
    id: "head",
    alt: "Shower head fixture",
    zIndex: 1,
    visibleIn: ["OFF", "ON"],
    frameCount: () => 1,
    src: () => "/art/head_off.svg",
  },
  {
    id: "water",
    alt: "Falling water stream",
    zIndex: 2,
    visibleIn: ["ON"],
    frameCount: (mode) => (mode === "ON" ? 8 : 1),
    src: (mode, frame) =>
      mode === "ON" ? `/art/water_on_${(frame % 8) + 1}.svg` : "/art/water_off_1.svg",
  },
  {
    id: "droplets",
    alt: "Scattered droplets in the air",
    zIndex: 3,
    visibleIn: ["ON"],
    frameCount: (mode) => (mode === "ON" ? 4 : 1),
    src: (mode, frame) =>
      mode === "ON" ? `/art/droplets_${(frame % 4) + 1}.svg` : "/art/droplets_1.svg",
  },
  {
    id: "splash",
    alt: "Splash particles at the floor",
    zIndex: 4,
    visibleIn: ["OFF", "ON"],
    frameCount: (mode) => (mode === "ON" ? 4 : 1),
    src: (mode, frame) =>
      mode === "ON"
        ? `/art/splash_on_${(frame % 4) + 1}.svg`
        : "/art/splash_off_1.svg",
  },
  {
    id: "steam",
    alt: "Rising steam wisps",
    zIndex: 5,
    visibleIn: ["ON"],
    frameCount: (mode) => (mode === "ON" ? 2 : 1),
    src: (mode, frame) =>
      mode === "ON" ? `/art/steam_${(frame % 2) + 1}.svg` : "/art/steam_1.svg",
  },
  {
    id: "floor",
    alt: "Bathroom tile floor",
    zIndex: 6,
    visibleIn: ["OFF", "ON"],
    frameCount: () => 1,
    src: () => "/art/floor_1.svg",
  },
  {
    id: "lamp",
    alt: "Wall lamp with soft glow",
    zIndex: 7,
    visibleIn: ["OFF", "ON"],
    frameCount: (mode) => (mode === "ON" ? 2 : 1),
    src: (mode, frame) =>
      mode === "ON"
        ? `/art/lamp_on_${(frame % 2) + 1}.svg`
        : "/art/lamp_off.svg",
  },
  {
    id: "frame",
    alt: "Decorative pixel-art scene border",
    zIndex: 8,
    visibleIn: ["OFF", "ON"],
    frameCount: () => 1,
    src: () => "/art/frame_1.svg",
  },
];
