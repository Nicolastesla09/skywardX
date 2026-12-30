// SKY-235: news from the feeds waits in an issue until the owner ticks it (tools/live/news.mjs). The feed samples are
// real items of 30 December 2026, shortened; GitHub is a made-up stand-in (not tried against the real service).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as news from "../tools/live/news.mjs";

const N = createRequire(import.meta.url)("../app/news.js");
const sample = (f) => readFileSync(new URL("fixtures/live/" + f, import.meta.url), "utf8");
const NOW = new Date("2026-12-30T12:00:00Z");
const getText = async (u) => sample(u.includes("esa.int") ? "esa.xml" : "nasa.xml");
const feedFile = () => {
  const file = join(mkdtempSync(join(tmpdir(), "news-")), "news.json");
  writeFileSync(file, readFileSync(new URL("../assets/news.json", import.meta.url), "utf8"));
  return file;
};
/* issues in memory, with the same calls as the REST API */
function github(issues = []) {
  const calls = [];
  const api = async (method, path, body) => {
    calls.push(method + " " + path.split("?")[0]);
    if (method === "GET" && path.startsWith("/issues?")) return [...issues].reverse();
    if (method === "POST") { issues.push({ number: issues.length + 1, state: "open", title: body.title, body: body.body, user: { login: "github-actions[bot]", type: "Bot" } }); return issues.at(-1); }
    const issue = issues.find((i) => path === "/issues/" + i.number);
    if (method === "PATCH") Object.assign(issue, body);
    return { ...issue };
  };
  return { api, issues, calls };
}
const tick = (issue, part, vi) => {
  issue.body = issue.body.split("\n").map((l) => (l.includes(part) && l.startsWith("- [ ]") ? l.replace("[ ]", "[x]") + (vi ? " " + vi : "") : l)).join("\r\n");
};

test("the feeds give news only, with entities decoded and picture posts left out", () => {
  const nasa = news.parseFeed(sample("nasa.xml"), NOW), esa = news.parseFeed(sample("esa.xml"), NOW);
  assert.ok(nasa.length >= 2);
  assert.ok(!nasa.some((e) => /APOD|image-article|earth-observatory/.test(e.title + e.url)), JSON.stringify(nasa));
  assert.ok(esa.some((e) => e.title === "Latest updates: BepiColombo's arrival at Mercury"), JSON.stringify(esa));
});

test("feed text cannot mention, link an issue, carry markup or leave the fixed hosts", () => {
  const item = (title, link) => `<rss><item><title><![CDATA[${title}]]></title><link>${link}</link><pubDate>Tue, 29 Dec 2026 10:00:00 +0000</pubDate></item></rss>`;
  const [e] = news.parseFeed(item("&lt;img src=x&gt;Hi @someone see #12 and [me](http://bad.example) · ✅ VI: `x` &amp;#64;b", "https://www.nasa.gov/a"), NOW);
  assert.ok(!/[@#<>`\[\]·✅]|VI:|http/.test(e.title), e.title);
  assert.ok(e.title.length <= 110);
  for (const bad of ["http://www.nasa.gov/a", "https://nasa.gov.bad.example/a", "https://user@www.nasa.gov/a", "javascript:alert(1)", "https://constructor/a"])
    assert.deepEqual(news.parseFeed(item("T", bad), NOW), [], bad);
});

test("new entries wait unticked in the bot's issue; ticks and typed titles stay; nothing is published by itself", async () => {
  const gh = github(), file = feedFile(), before = readFileSync(file, "utf8");
  assert.equal(await news.updateIssue({ api: gh.api, getText, now: NOW, file }), "opened");
  const issue = gh.issues[0];
  assert.equal(issue.title, "Tin chờ duyệt");
  assert.match(issue.body, /- \[ \] 2026-12-23 · ESA · Latest updates/);
  assert.equal(await news.publish({ api: gh.api, now: NOW, file }), 0);
  assert.equal(readFileSync(file, "utf8"), before);
  assert.equal(await news.updateIssue({ api: gh.api, getText, now: NOW, file }), "same");

  tick(issue, "BepiColombo's arrival", "BepiColombo đến Sao Thủy");
  tick(issue, "Artemis Accords");
  assert.equal(await news.publish({ api: gh.api, now: NOW, file }), 2);
  const feed = JSON.parse(readFileSync(file, "utf8")), shown = N.sanitizeFeed(feed, +NOW);
  assert.equal(shown.length, feed.items.length);
  const esa = shown.find((i) => i.title.vi === "BepiColombo đến Sao Thủy");
  assert.equal(esa.title.en, "Latest updates: BepiColombo's arrival at Mercury");
  assert.equal(esa.tag, "news");
  assert.match(esa.body.vi, /Nguồn: ESA/);
  assert.match(esa.action.value, /^https:\/\/www\.esa\.int\//);
  const other = shown.find((i) => i.title.en.startsWith("NASA, Artemis"));
  assert.equal(other.title.vi, other.title.en);

  await news.updateIssue({ api: gh.api, getText, now: NOW, file });
  assert.equal(issue.body.split("✅ đã đăng").length, 3, "both lines are marked");
  assert.match(issue.body, /\[x\].*VI: BepiColombo đến Sao Thủy ✅ đã đăng/);
  assert.equal(await news.publish({ api: gh.api, now: NOW, file }), 0);
});

test("a line the owner deletes does not come back; old lines leave; at most 40 stay", () => {
  const entries = (n, date) => Array.from({ length: n }, (_, i) => ({ date, title: "T" + i, url: "https://www.nasa.gov/" + date + "/" + i }));
  const count = (b) => news.parseBody(b).lines.length;
  let body = news.mergeBody("", entries(50, "2026-12-29"), new Set(), NOW);
  assert.equal(count(body), 40);
  body = body.replace(/^.*\/2026-12-29\/0>.*\n/m, "");
  assert.equal(count(news.mergeBody(body, entries(1, "2026-12-29"), new Set(), NOW)), 39);
  const ticked = body.replace("- [ ]", "- [x]");
  const later = news.mergeBody(ticked, [], new Set(), new Date("2027-03-01T00:00:00Z"));
  assert.equal(count(later), 1, "a ticked line that still waits is kept");
});

test("an issue somebody else opened with the same title is never read", async () => {
  const line = "- [x] 2026-12-29 · NASA · Fake · <https://www.nasa.gov/fake> · VI:";
  const gh = github([{ number: 1, state: "open", title: "Tin chờ duyệt", body: line, user: { login: "stranger", type: "User" } }]);
  assert.equal(await news.publish({ api: gh.api, now: NOW, file: feedFile() }), 0);
  assert.ok(!gh.calls.some((c) => c.includes("comments")));
});

test("one dead feed is reported and the other still arrives; a closed issue is replaced only when there is news", async () => {
  const gh = github(), problems = [], file = feedFile();
  const half = async (u) => { if (u.includes("esa.int")) throw Error("403 from www.esa.int"); return getText(u); };
  await news.updateIssue({ api: gh.api, getText: half, now: NOW, file, problem: (m) => problems.push(m) });
  assert.equal(problems.length, 1);
  assert.ok(news.parseBody(gh.issues[0].body).lines.length >= 2);
  gh.issues[0].state = "closed";
  assert.equal(await news.updateIssue({ api: gh.api, getText: half, now: NOW, file }), "same");
  assert.equal(await news.updateIssue({ api: gh.api, getText, now: NOW, file }), "opened");
  assert.equal(gh.issues.length, 2);
});

test("published news never pushes out the owner's posts", () => {
  const feed = { v: 1, items: [{ id: "own", date: "2026-01-01", title: { vi: "Của chủ" } }] };
  let body = news.mergeBody("", Array.from({ length: 30 }, (_, i) => ({ date: "2026-12-29", title: "T" + i, url: "https://www.nasa.gov/n" + i })), new Set(), NOW);
  body = body.replaceAll("- [ ]", "- [x]");
  const next = news.publishFeed(feed, body, NOW);
  assert.equal(next.items.length, 21);
  assert.ok(next.items.some((i) => i.id === "own"));
});
