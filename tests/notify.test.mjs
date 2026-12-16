// SKY-048: a new post is announced inside the app, once (app/notify.js)
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const T = require("../app/notify.js");

test("pickNews: one notice per check, the newest post neither seen nor already announced; the rest count as announced", () => {
  const feed = [
    { id: "c", at: 3, title: { vi: "C" } },
    { id: "b", at: 2, title: { vi: "B" } },
    { id: "a", at: 1, title: { vi: "A" } },
  ];
  let p = T.pickNews(feed, [], []);
  assert.equal(p.item.id, "c");
  assert.deepEqual(p.announced.slice(0, 3).sort(), ["a", "b", "c"]);
  p = T.pickNews(feed, [], p.announced);
  assert.equal(p.item, null, "nothing twice");
  p = T.pickNews([{ id: "d", at: 4, title: { vi: "D" } }].concat(feed), ["d"], ["a", "b", "c"]);
  assert.equal(p.item, null, "already read in the tab");
  assert.deepEqual(T.parseList("{bad"), []);
});
