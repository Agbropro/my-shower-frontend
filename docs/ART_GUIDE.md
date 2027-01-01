# Art guide

Every visual element in the shower scene is a hand-authored SVG in
`public/art/`. This document is the single source of truth for the art
pipeline: the layer map, the 128×128 canvas, the 8-color palette, the 8fps
frame clock, and how to swap or add assets.

## Layer map

The scene is built from 9 layers stacked in painter's order (lower `zIndex`
= further back). Layers shown when the shower is off:

| zIndex | id       | ON frames | OFF frames | File pattern                  |
| ------ | -------- | --------- | ---------- | ----------------------------- |
| 0      | wall     | 1         | 1          | `wall_off.svg`                |
| 1      | head     | 1         | 1          | `head_off.svg`                |
| 2      | water    | **8**     | —          | `water_on_1.svg` … `water_on_8.svg` |
| 3      | droplets | **4**     | —          | `droplets_1.svg` … `droplets_4.svg` |
| 4      | splash   | **4**     | 1          | `splash_on_1..4.svg` / `splash_off_1.svg` |
| 5      | steam    | **2**     | —          | `steam_1.svg` … `steam_2.svg` |
| 6      | floor    | 1         | 1          | `floor_1.svg`                 |
| 7      | lamp     | **2**     | 1          | `lamp_on_1..2.svg` / `lamp_off.svg` |
| 8      | frame    | 1         | 1          | `frame_1.svg`                 |

Total: **26 unique SVG files** (the water layer shares `water_off` with no file
because it is ON-only).

## Canvas

All assets share a single logical canvas:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <!-- content here -->
</svg>
```

The `viewBox="0 0 128 128"` is **mandatory** — the `Scene` component stretches
each layer to `width:100%; height:100%; position:absolute; inset:0` inside a
square container. Any deviation in the viewBox will break the alignment.

## Palette

8 colors, baked directly into each SVG. No CSS variables, no gradients, no
opacity tricks (unless stated). The manifest test verifies that every `fill`
attribute in every file is one of these values:

| Hex      | Role          |
| -------- | ------------- |
| `#0d1b2a` | Background 0  |
| `#1b263b` | Background 1  |
| `#415a77` | Background 2  |
| `#778da9` | Metal / gray |
| `#48cae4` | Water cyan  |
| `#90e0ef` | Splash light |
| `#caf0f8` | Glow / high  |
| `#ffffff` | White       |

## Frame clock

All animated layers run on a shared **8 fps** tick (`125 ms` per frame)
managed by `src/art/frames.ts`. The `currentFrame(entry, mode, tick)` function
maps a global `tick` counter to a layer-specific frame index:

```
rate = max(1, round(8 / frameCount))
frame = floor(tick * rate) % frameCount
```

So an 8-frame layer advances 1 tick per frame, a 4-frame layer every 2 ticks,
a 2-frame layer every 4 ticks. Static layers (count = 1) always return frame 0.

## Reduced motion

When `prefers-reduced-motion: reduce` is set, the parent hook
(`usePrefersReducedMotion`) returns `true` and `BathhouseApp` passes
`tick = 0` to the `Scene` component. Every animated layer pins to its
first frame. No JS branching inside the scene code.

## File naming conventions

- OFF / base layer: `<layer>_off.svg` or `<layer>_1.svg` (static)
- ON animation: `<layer>_on_<frame>.svg` (water, splash, lamp) or
  `<layer>_<frame>.svg` (droplets, steam — no ON/OFF distinction)
- All filenames are lowercase, underscore-separated, `.svg` extension.

## How to swap an asset

The manifest test (`tests/art/manifest.test.ts`) verifies that every
`src(mode, frame)` call resolves to a real file on disk. If you swap or
rename a file, the test will catch it.

### 4-step swap procedure

1. **Replace the file.** Overwrite `public/art/<old_name>.svg` with new
   pixel art at `128×128`, using only the 8-palette colors above.

2. **Check the viewBox.** Open the new file and confirm it has
   `viewBox="0 0 128 128"`. If the source editor added a different size,
   crop/scale the SVG content to fit the 128×128 logical window.

3. **Run the manifest test.**
   ```sh
   npx vitest run tests/art/manifest.test.ts
   ```
   This verifies file existence, viewBox, and palette. All 7 tests must pass.

4. **Verify in the browser.** `npm run dev` → http://localhost:5173.
   Check the scene for the swap. For ON animations, click "Start shower"
   and watch the frame cycle for the new sequence.

### Example — swap the wall

```sh
# You have a new 128x128 SVG with the bathroom wall on a dark blue background.
cp /path/to/new_wall.svg public/art/wall_off.svg
npx vitest run tests/art/manifest.test.ts   # should pass
npm run dev                                  # verify in browser
```

### Example — add a frame to the water animation

```sh
# Currently 8 frames: water_on_1.svg … water_on_8.svg
# Add a 9th:
cp /path/to/water_on_9.svg public/art/water_on_9.svg

# Update the manifest (src/art/manifest.ts):
#   frameCount: (mode) => (mode === "ON" ? 9 : 1)
#   src: (mode, frame) =>
#     mode === "ON" ? `/art/water_on_${(frame % 9) + 1}.svg` : "/art/water_off_1.svg"

npx vitest run tests/art/manifest.test.ts   # verify all 9 resolve
npm run dev                                  # watch the new sequence
```

## Anti-patterns (things the manifest test catches)

- Asset missing from disk (`fs.existsSync` check).
- ViewBox deviating from `"0 0 128 128"`.
- Fill color outside the 8-palette (regex on `fill="..."` attributes).
- Orphan SVGs in `public/art/` not referenced by the manifest.
- Duplicate `zIndex` values.
- Empty `alt` text (accessibility).