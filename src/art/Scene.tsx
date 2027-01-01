/** The shower scene: a fixed 128×128 logical window scaled to fit,
 *  with all layers stacked in painter's order. Accepts a `mode`
 *  (OFF/ON) and a `tick` (global frame counter at 8fps).
 *
 *  Under `prefers-reduced-motion` the parent should pass a constant
 *  tick of 0.
 */
import { useMemo } from "react";
import { SPHERE } from "./manifest";
import type { SceneMode } from "./manifest";
import { currentFrame } from "./frames";
import { Sprite } from "./Sprite";

interface SceneProps {
  mode: SceneMode;
  tick: number;
}

export function Scene({ mode, tick }: SceneProps) {
  const layers = useMemo(
    () =>
      SPHERE
        .filter((e) => e.visibleIn.includes(mode))
        .sort((a, b) => a.zIndex - b.zIndex)
        .map((e) => ({ entry: e, frame: currentFrame(e, mode, tick) })),
    [mode, tick]
  );

  return (
    <div
      className="scene"
      role="img"
      aria-label={`Shower scene: ${mode === "ON" ? "running" : "off"}`}
    >
      {layers.map(({ entry, frame }) => (
        <Sprite key={entry.id} entry={entry} mode={mode} frame={frame} />
      ))}
    </div>
  );
}
