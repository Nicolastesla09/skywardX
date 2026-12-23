// SKY-143: no price is promised in the app's copy; one complete sample star story for guests.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const FR = require("../app/first-run.js");
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const PRICE = /\$\s?\d+\.\d\d|\b\d{1,3}[.,]000\s?(₫|đ\b|VND)|\/\s?(month|tháng)\b.{0,3}[$₫]/;

test("no screen, help answer or mobile text carries a price of its own", () => {
  for (const f of ["index.html", "app/ui/help-chat.js", "app/ui/feature-guide.js", "app/first-run.js", "mobile/app.mjs", "mobile/paywall.html", "assets/license-client.js", "feedback.html"]) {
    const hit = read(f).split("\n").find((l) => PRICE.test(l));
    assert.equal(hit, undefined, f + ": " + String(hit).trim().slice(0, 160));
  }
});

test("the only price table is the web checkout's (shown when a provider is configured), and it matches what the server charges", () => {
  const server = read("worker/src/billing.js"), client = read("assets/account.js");
  for (const plan of ["pro_month", "pro_year"]) {
    const [, usd, vnd] = server.match(new RegExp(plan + ": \\{[^}]*USD: (\\d+), VND: (\\d+)"));
    assert.ok(client.includes(`${plan}: "$${(usd / 100).toFixed(2)}"`), plan + " USD");
    assert.ok(client.includes(`${plan}: "${Number(vnd).toLocaleString("vi-VN")} ₫"`), plan + " VND");
  }
});

test("Betelgeuse is the one sample story; no other star, and nothing typed or stored, adds to it", () => {
  assert.equal(FR.isSample("Betelgeuse"), true);
  for (const id of ["Rigel", "Antares", "Sun", "betelgeuse", "Betelgeuse ", "HYG:27919", "", null, undefined]) assert.equal(FR.isSample(id), false, String(id));
  assert.equal(FR.previewPlan({ pro: false, sample: true, cutU: 0.8, durMs: 12000 }).locked, false);
  assert.equal(FR.previewPlan({ pro: false, sample: true, cutU: 0.8, durMs: 12000 }).scene, true);
  assert.equal(FR.previewPlan({ pro: false, sample: false, cutU: 0.8, durMs: 12000 }).locked, true);
  assert.doesNotMatch(read("app/first-run.js"), /localStorage\.getItem|location\.(search|hash)/);
});
