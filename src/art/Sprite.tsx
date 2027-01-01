/** A single art layer: a full-bleed <img> positioned absolutely within
 *  the scene window. `imageRendering: pixelated` keeps pixel art
 *  sharp at all sizes.
 */
import type { SpriteEntry, SceneMode } from "./manifest";

interface SpriteProps {
  entry: SpriteEntry;
  /** The active scene mode (OFF or ON). */
  mode: SceneMode;
  /** Current frame index for this layer (0-based). */
  frame: number;
}

export function Sprite({ entry, mode, frame }: SpriteProps) {
  const src = entry.src(mode, frame);
  const style: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    imageRendering: "pixelated",
    opacity: entry.opacity ?? 1,
    zIndex: entry.zIndex,
    pointerEvents: "none",
  };
  return <img src={src} alt={entry.alt} style={style} draggable={false} />;
}
