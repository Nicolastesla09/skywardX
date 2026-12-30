// The catalogue number of a deep-sky object is its own, not that of a duplicate entry.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const box = { window: {} };
vm.runInNewContext(readFileSync(new URL("../assets/catalog/dso.js", import.meta.url), "utf8"), box);
const rows = box.window.SkyDsoData.rows;
test("an object named by its NGC or IC number carries that number", () => {
  for (const r of rows) {
    const m = /^(NGC|IC)0*(\d+)$/.exec(r[0]);
    if (m) assert.equal(m[1] === "NGC" ? r[3] : r[4], Number(m[2]), r[0]);
  }
});
test("Messier objects have their usual NGC numbers", () => {
  const ngc = (m) => rows.find((r) => r[1] === m)[3];
  assert.deepEqual([47, 69, 71, 76].map(ngc), [2422, 6637, 6838, 650]);
});
