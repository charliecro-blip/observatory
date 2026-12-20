import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const tides = path.resolve(__dirname, "../artifacts/tides");
const read = (file: string) => fs.readFileSync(path.join(tides, file), "utf8");

describe("Typography on Today and Astrowaves", () => {
  it("uses the Compass faces for the day, including a real italic and clock numerals", () => {
    const css = read("src/index.css");
    const home = read("src/pages/CompassHome.css");
    const roles = { display: "Baar Sophia", serif: "Spectral", sans: "Geist", mono: "Geist Mono" };
    for (const [role, family] of Object.entries(roles)) {
      expect(css).toMatch(new RegExp("--font-" + role + ":\\s*['\"]" + family + "['\"]"));
      expect(home).toContain("var(--font-" + role + ")");
    }
    expect(home).toMatch(/\.cd-sky h1\s*\{[^}]*var\(--font-display\)/);
    expect(home).toMatch(/\.cd-sky em\s*\{[^}]*var\(--font-serif\)[^}]*font-style:\s*italic/);
    expect(home).toMatch(/\.cd-hour time[^{]*\{[^}]*var\(--font-mono\)/);
    expect(css).toMatch(/@font-face\s*\{[^}]*['"]Spectral['"][^}]*font-style:\s*italic[^}]*spectral-400i\.woff2/);
  });

  it("keeps the served Astrowaves page on the same local stylesheet as its source", () => {
    for (const file of ["astrowaves/web/app.html", "static/waves/index.html"]) {
      const page = read(file);
      expect(page).toContain('href="/fonts/astrowaves/faces.css"');
      expect(page).not.toMatch(/fonts\.(googleapis|gstatic)\.com/i);
      expect(page).toMatch(/--display:\s*['"]Gloock['"]/);
      expect(page).toMatch(/--text:\s*['"]Newsreader['"]/);
      expect(page).toMatch(/h1,\s*h2,\s*h3\s*\{[^}]*var\(--display\)[^}]*font-weight:\s*400/);
    }
  });

  it("ships each referenced font, including Newsreader italic and the Pluto glyph", () => {
    const file = "static/fonts/astrowaves/faces.css";
    const css = read(file);
    for (const face of ["gloock-latin", "newsreader-latin", "newsreader-latin-italic", "notosanssymbols2-symbols0"]) {
      expect(css).toContain(face + ".woff2");
    }
    expect(css).toMatch(/@font-face\s*\{[^}]*font-style:\s*italic[^}]*newsreader-latin-italic\.woff2/);
    expect(css).toContain("U+2BD3");
    for (const [, url] of css.matchAll(/url\(['"]?([^)'"]+)['"]?\)/g)) {
      const asset = fs.readFileSync(path.join(tides, path.dirname(file), url));
      expect(asset.toString("ascii", 0, 4), url).toBe("wOF2");
      expect(asset.readUInt32BE(8), url).toBe(asset.length);
    }
  });
});
