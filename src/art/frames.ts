/** Shared 8fps frame clock. All animated layers use the same `--frame`
 *  interval (125ms) so their frames stay aligned.
 *
 *  `currentFrame(entry, tick)` maps a global tick counter to the
 *  correct frame index for a given sprite entry. Layers with fewer
 *  frames cycle faster; layers with 1 frame are static.
 */
import type { SpriteEntry, SceneMode } from "./manifest";

/** The frame interval in milliseconds (8fps = 125ms). */
export const FRAME_MS = 125;

/** Map a global frame tick to a layer-specific frame index. */
export function currentFrame(entry: SpriteEntry, mode: SceneMode, tick: number): number {
  const count = entry.frameCount(mode);
  if (count <= 1) return 0;
  // Layers with fewer frames advance per-tick; others repeat.
  // rate = (8 / count) frames per tick, rounded to cover every frame.
  const rate = Math.max(1, Math.round(8 / count));
  return Math.floor(tick * rate) % count;
}

/** Total distinct visual states a layer cycles through. */
export function frameCount(entry: SpriteEntry, mode: SceneMode): number {
  return entry.frameCount(mode);
}
