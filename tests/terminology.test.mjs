// One Vietnamese term for "black hole" across the UI: "hố đen" (search still accepts "lo den").
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
function files(dir) {
  return readdirSync(dir).flatMap(f => {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) return f === "vendor" ? [] : files(p);
    return /\.(js|html)$/.test(f) ? [p] : [];
  });
}

test("UI text says 'hố đen', never 'lỗ đen'", () => {
  const targets = [path.join(root, "index.html"), ...files(path.join(root, "app")), ...files(path.join(root, "assets"))];
  const hits = [];
  for (const f of targets) {
    readFileSync(f, "utf8").split("\n").forEach((l, i) => { if (/lỗ đen/i.test(l)) hits.push(`${path.relative(root, f)}:${i + 1}`); });
  }
  assert.deepEqual(hits, []);
});

test("search still finds black holes typed as 'lo den'", () => {
  assert.match(readFileSync(path.join(root, "index.html"), "utf8"), /black hole ho den lo den/);
});
