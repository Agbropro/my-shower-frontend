import { describe, it, expect } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import { SPHERE } from "../../src/art/manifest";

const ART_DIR = path.resolve(process.cwd(), "public/art");

const PALETTE = [
  "#0d1b2a", "#1b263b", "#415a77", "#778da9",
  "#48cae4", "#90e0ef", "#caf0f8", "#ffffff",
];

/** Convert a site-absolute /art/<file>.svg to a repo-relative public/art/<file>.svg */
function resolveInArtDir(sitePath: string): string {
  const cleaned = sitePath.replace(/^\/art\//, "");
  return path.resolve(ART_DIR, cleaned);
}

function fillValues(svgContent: string): string[] {
  const values: string[] = [];
  const fillRe = /fill=["']([^"']+)["']/g;
  for (const m of svgContent.matchAll(fillRe)) {
    values.push(m[1] ?? "");
  }
  return values;
}

function hasViewBox128(svgContent: string): boolean {
  return svgContent.includes('viewBox="0 0 128 128"');
}

describe("art manifest", () => {
  it("every OFF-visible sprite resolves to a real file", () => {
    for (const entry of SPHERE) {
      if (!entry.visibleIn.includes("OFF")) continue;
      for (let frame = 0; frame < entry.frameCount("OFF"); frame++) {
        const src = entry.src("OFF", frame);
        expect(
          fs.existsSync(resolveInArtDir(src)),
          `missing OFF asset for ${entry.id} frame ${frame}: ${src}`
        ).toBe(true);
      }
    }
  });

  it("every ON-visible sprite resolves to a real file", () => {
    for (const entry of SPHERE) {
      if (!entry.visibleIn.includes("ON")) continue;
      for (let frame = 0; frame < entry.frameCount("ON"); frame++) {
        const src = entry.src("ON", frame);
        expect(
          fs.existsSync(resolveInArtDir(src)),
          `missing ON asset for ${entry.id} frame ${frame}: ${src}`
        ).toBe(true);
      }
    }
  });

  it("every manifest asset is a 128x128 SVG", () => {
    const seen = new Set<string>();
    for (const entry of SPHERE) {
      for (const mode of entry.visibleIn) {
        for (let frame = 0; frame < entry.frameCount(mode); frame++) {
          const src = entry.src(mode, frame);
          if (seen.has(src)) continue;
          seen.add(src);
          const abs = resolveInArtDir(src);
          expect(fs.existsSync(abs), `${src} not found on disk`).toBe(true);
          const content = fs.readFileSync(abs, "utf-8");
          expect(hasViewBox128(content), `${src} must have viewBox="0 0 128 128"`).toBe(true);
        }
      }
    }
  });

  it("every fill value is in the 8-color palette", () => {
    const seen = new Set<string>();
    for (const entry of SPHERE) {
      for (const mode of entry.visibleIn) {
        for (let frame = 0; frame < entry.frameCount(mode); frame++) {
          const src = entry.src(mode, frame);
          if (seen.has(src)) continue;
          seen.add(src);
          const abs = resolveInArtDir(src);
          if (!fs.existsSync(abs)) continue;
          const content = fs.readFileSync(abs, "utf-8");
          for (const fill of fillValues(content)) {
            expect(PALETTE, `${src} has fill "${fill}" outside the palette`).toContain(fill);
          }
        }
      }
    }
  });

  it("all z-indices are unique", () => {
    const indices = SPHERE.map((e) => e.zIndex);
    expect(new Set(indices).size).toBe(indices.length);
  });

  it("every sprite has non-empty alt text", () => {
    for (const entry of SPHERE) {
      expect(entry.alt.length, `${entry.id} has empty alt`).toBeGreaterThan(0);
    }
  });

  it("manifest covers file 1:1 — no orphan SVG files for known layers", () => {
    const onDisk = fs.readdirSync(ART_DIR).filter((f) => f.endsWith(".svg"));
    const known = new Set<string>();
    for (const entry of SPHERE) {
      for (const mode of entry.visibleIn) {
        for (let frame = 0; frame < entry.frameCount(mode); frame++) {
          known.add(entry.src(mode, frame).replace(/^\/art\//, ""));
        }
      }
    }
    const orphans = onDisk.filter((f) => !known.has(f));
    expect(orphans, `orphan SVG files: ${orphans.join(", ")}`).toEqual([]);
  });
});