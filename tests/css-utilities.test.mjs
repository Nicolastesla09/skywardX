import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/* SKY-083: the app ships a prebuilt Tailwind sheet, so a utility that is not in it does nothing. `bg-obsidian/94` was
   missing: the time bar, the missions and meteor drawers and the physics lab had no background at all, and their text
   sank into the Milky Way. Every colour/opacity utility used in index.html must exist in the shipped CSS or in the
   page's own <style>. */
const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");

test("every colour/opacity utility class used in index.html is defined", () => {
  const html = read("index.html");
  const style = (html.match(/<style[^>]*>([\s\S]*?)<\/style>/g) || []).join("\n");
  const css = read("assets/skyward.css") + read("assets/ui-upgrade.css") + style;
  const used = new Set();
  for (const m of html.matchAll(/class="([^"]+)"/g)) {
    for (const c of m[1].split(/\s+/)) {
      if (/^((hover|focus|active|disabled):)?(bg|border|text|from|via|to|ring|fill|stroke)-[a-z]+(-[a-z0-9]+)?\/\d+$/.test(c)) used.add(c);
    }
  }
  assert.ok(used.size > 40, "found the utilities: " + used.size);
  const missing = [...used].filter((c) => !css.includes("." + c.replace(/:/g, "\\:").replace(/\//g, "\\/")));
  assert.deepEqual(missing, []);
});
