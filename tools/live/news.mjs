// SKY-235: news from NASA and ESA waits in one issue, "Tin chờ duyệt", until the owner ticks a line.
//   node tools/live/news.mjs publish   ticked lines -> assets/news.json        (before the commit)
//   node tools/live/news.mjs issue     new feed entries -> the issue; lines that are in news.json are marked
// Needs GITHUB_TOKEN and GITHUB_REPOSITORY. Comments are never read. Only an issue opened by the workflow's own bot
// is used: on a public repository nobody but its author and people with write access can edit an issue's body, so a
// tick in such an issue is a tick by someone who may publish (docs/DATA-UPDATES.md).
// Feed text is untrusted: markup stripped, length capped, mentions and issue links broken. It never reaches a shell.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { net } from "./run.mjs";

// The only list to change when a feed moves. JPL's own feed refuses automated readers; NASA's carries its main stories.
export const FEEDS = [
  { name: "NASA", url: "https://www.nasa.gov/news-release/feed/" },
  { name: "ESA", url: "https://www.esa.int/rss/science.rss" },
];
// links that may be published, and the source named for each
const HOSTS = { "www.nasa.gov": "NASA", "nasa.gov": "NASA", "science.nasa.gov": "NASA", "www.jpl.nasa.gov": "JPL", "jpl.nasa.gov": "JPL", "www.esa.int": "ESA", "esa.int": "ESA" };
export const TITLE = "Tin chờ duyệt";
const BOT = "github-actions[bot]";
const KEEP_DAYS = 30, MAX_LINES = 40, MAX_TITLE = 110, MAX_PUBLISHED = 20, MAX_ITEMS = 50, MAX_SEEN = 300, DAY = 86400000;
const DONE = "✅ đã đăng";
const NEWS_FILE = fileURLToPath(new URL("../../assets/news.json", import.meta.url));
const N = createRequire(import.meta.url)("../../app/news.js");

export const keyOf = (url) => createHash("sha256").update(url).digest("hex").slice(0, 12);
const day = (ms) => new Date(ms).toISOString().slice(0, 10);

/* An https address on the fixed list, or null. */
export function safeUrl(raw) {
  let u;
  try { u = new URL(String(raw).trim()); } catch (e) { return null; }
  if (u.protocol !== "https:" || !Object.hasOwn(HOSTS, u.hostname) || u.username || u.password || u.port) return null;
  return u.href.length <= 300 ? u.href : null;
}
const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…" };
const decode = (s) => s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (all, e) => {
  if (e[0] !== "#") return NAMED[e.toLowerCase()] || all;
  const hex = e[1] === "x" || e[1] === "X", n = parseInt(e.slice(hex ? 2 : 1), hex ? 16 : 10);
  return n > 31 && n < 0x110000 ? String.fromCodePoint(n) : " ";
});
/* Plain words only. */
export function plain(s, max = MAX_TITLE) {
  let t = decode(decode(String(s).slice(0, 4000).replace(/<!\[CDATA\[|\]\]>/g, "")));
  t = t.replace(/<[^>]*>/g, " ").replace(/[<>]/g, " ").replace(/[\p{Cc}\p{Cf}\s]+/gu, " ")
    .replace(/\bhttps?:\/\/\S+|\bwww\.\S+/gi, "").replace(/[`*_~|\\]/g, "").replace(/\[/g, "(").replace(/\]/g, ")")
    .replace(/·/g, "-").replace(/✅/g, "").replace(/VI:/gi, "VI -")
    .replace(/@/g, "＠").replace(/#/g, "＃").replace(/\bGH-(?=\d)/gi, "GH‑").replace(/ {2,}/g, " ").trim();
  return t.length > max ? t.slice(0, max - 1).trim() + "…" : t;
}
/* NASA's feed also carries its picture-of-the-day and other image posts: they are not news. */
function isPicturePost(url, title, categories) {
  return /\/(image-article|earth-observatory)\//.test(url) || categories.includes("APOD") ||
    /^APOD\b|\b(picture|image|photo) of the (day|week|month)\b/i.test(title);
}

/* RSS or Atom -> [{ title, url, date }], news only */
export function parseFeed(xml, now) {
  const out = [];
  for (const chunk of String(xml).slice(0, 3e6).split(/<(?:item|entry)[\s>]/).slice(1, 101)) {
    // the full text of a post is long and may hold tags of its own: cut it out before looking for fields
    const item = chunk.split(/<\/(?:item|entry)>/)[0].split("<content:encoded")[0].slice(0, 30000);
    const tag = (name) => (new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + name + ">").exec(item) || [])[1];
    const link = tag("link") || (/<link\s[^>]*?href="([^"]*)"/.exec(item) || [])[1] || "";
    const url = safeUrl(decode(link.replace(/<!\[CDATA\[|\]\]>/g, "").trim()));
    const title = plain(tag("title") || "");
    const at = Date.parse((tag("pubDate") || tag("published") || tag("dc:date") || tag("updated") || "").trim());
    const categories = [...item.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/g)].map((m) => plain(m[1]));
    if (url && title && Number.isFinite(at) && !isPicturePost(url, title, categories)) out.push({ title, url, date: day(Math.min(at, +now)) });
  }
  return out;
}

/* ---- the issue body ---- */
const HEAD = [
  "Tích ô trước một dòng để đăng tin đó vào mục 🔔 Thông báo của app (lần chạy kế tiếp, hoặc chạy tay workflow “Sky data”).",
  "Muốn tiêu đề tiếng Việt thì gõ sau `VI:` ở cuối dòng. Không tích thì không đăng gì. Bình luận dưới đây không được đọc.",
].join("\n");
const LINE = /^\s*[-*] \[([ xX])\] (\d{4}-\d{2}-\d{2}) · \S+ · (.*?) · <(https:\/\/[^<>\s]+)> · VI:(.*)$/;

export function parseBody(body) {
  // a body edited on the web comes back with CR LF line ends
  const lines = [], text = String(body || "").split("\n").map((l) => l.trimEnd());
  for (let i = 0; i < text.length; i++) {
    const m = LINE.exec(text[i]);
    if (!m) continue;
    const done = m[5].includes(DONE);
    let vi = m[5].replace(DONE, "").trim(), raw = text[i];
    // the title may also be typed on the line below
    const next = /^\s*VI:(.*)$/.exec(text[i + 1] || "");
    if (next) { vi = vi || next[1].trim(); raw += "\n" + text[++i]; }
    lines.push({ ticked: m[1] !== " ", done, date: m[2], title: m[3], url: safeUrl(m[4]), vi, raw });
  }
  const seen = (/<!-- seen:([0-9a-f ]*)-->/.exec(body || "") || [, ""])[1].split(" ").filter(Boolean);
  return { lines, seen };
}

/* The body with the new entries added, old lines dropped and published ones marked. Ticks and typed text stay. */
export function mergeBody(body, entries, published, now) {
  const { lines, seen } = parseBody(body);
  // `seen` remembers every address, so that a line the owner deletes does not come back
  const known = new Set(seen);
  lines.forEach((l) => l.url && known.add(keyOf(l.url)));
  const cut = day(+now - KEEP_DAYS * DAY);
  for (const l of lines) {
    if (l.ticked && !l.done && l.url && published.has("news-" + keyOf(l.url))) {
      l.done = true;
      const [first, ...rest] = l.raw.split("\n");
      l.raw = [first + " " + DONE, ...rest].join("\n");
    }
  }
  const fresh = [];
  for (const e of entries) {
    const k = keyOf(e.url);
    if (known.has(k) || e.date < cut || published.has("news-" + k)) continue;
    known.add(k);
    fresh.push({ ticked: false, done: false, date: e.date, url: e.url, raw: `- [ ] ${e.date} · ${HOSTS[new URL(e.url).hostname]} · ${e.title} · <${e.url}> · VI:` });
  }
  // a ticked line that still waits is never dropped, by age or for room
  const waiting = (l) => l.ticked && !l.done;
  const all = fresh.concat(lines).filter((l) => waiting(l) || l.date >= cut).sort((a, b) => b.date.localeCompare(a.date));
  let room = MAX_LINES - all.filter(waiting).length;
  const kept = all.filter((l) => waiting(l) || room-- > 0);
  if (!kept.length && !body) return "";
  return `${HEAD}\n\n${kept.map((l) => l.raw).join("\n")}\n\n<!-- seen:${[...known].slice(-MAX_SEEN).join(" ")} -->\n`;
}

/* ---- publishing ---- */
export function itemOf(line, now) {
  if (!line.url) return null;
  const source = HOSTS[new URL(line.url).hostname], en = plain(line.title), vi = plain(line.vi) || en;
  if (!en) return null;
  return {
    id: "news-" + keyOf(line.url), date: day(Math.min(Date.parse(line.date + "T00:00:00Z") || +now, +now)), tag: "news",
    title: { vi, en },
    body: { vi: `Nguồn: ${source}. Bài gốc bằng tiếng Anh.`, en: `Source: ${source}.` },
    action: { type: "url", value: line.url },
  };
}
/* The feed file with the ticked lines added, or null when there is nothing to add. */
export function publishFeed(feed, body, now) {
  const have = new Set(feed.items.map((i) => i.id)), add = [];
  for (const l of parseBody(body).lines) {
    if (!l.ticked || l.done) continue;
    const it = itemOf(l, now);
    if (it && !have.has(it.id) && N.sanitizeFeed({ items: [it] }, +now).length) { have.add(it.id); add.push(it); }
  }
  if (!add.length) return null;
  // old news leaves first; the owner's own posts are never removed
  const all = add.concat(feed.items).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const own = all.filter((i) => !String(i.id).startsWith("news-")).length;
  let room = Math.max(0, Math.min(MAX_PUBLISHED, MAX_ITEMS - own));
  return { ...feed, items: all.filter((i) => !String(i.id).startsWith("news-") || room-- > 0) };
}

/* ---- GitHub ---- */
export function github({ token, repo, fetchImpl = fetch }) {
  return async (method, path, body) => {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}${path}`, {
      method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(60000),
      headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "sky-data-updater" },
    });
    if (!res.ok) throw Error(`GitHub answered ${res.status} to ${method} ${path.split("?")[0]}`);
    return res.json();
  };
}
/* The bot's newest issue with our title; an issue by anyone else is not looked at. */
export async function findIssue(api) {
  const list = await api("GET", "/issues?state=all&sort=created&direction=desc&per_page=100&creator=" + encodeURIComponent(BOT));
  return list.find((i) => !i.pull_request && i.title === TITLE && i.user && i.user.login === BOT && i.user.type === "Bot") || null;
}

/* Returns how many items were added to the feed file. */
export async function publish({ api, now = new Date(), file = NEWS_FILE }) {
  const issue = await findIssue(api);
  if (!issue) return 0;
  const feed = JSON.parse(readFileSync(file, "utf8"));
  const next = publishFeed(feed, issue.body, now);
  if (!next) return 0;
  writeFileSync(file, JSON.stringify(next, null, 2) + "\n");
  return next.items.filter((i) => !feed.items.some((o) => o.id === i.id)).length;
}

export async function updateIssue({ api, getText, now = new Date(), file = NEWS_FILE, problem = () => {} }) {
  const entries = [];
  for (const f of FEEDS) {
    try {
      const xml = await getText(f.url);
      if (!/<(item|entry)[\s>]/.test(xml)) throw Error("no entry could be read");
      entries.push(...parseFeed(xml, now));
    } catch (e) { problem(f.name + " feed: " + e.message); }
  }
  const published = new Set(JSON.parse(readFileSync(file, "utf8")).items.map((i) => i.id));
  // twice at most: a tick made while we were writing must not be overwritten
  for (let attempt = 0; attempt < 2; attempt++) {
    const found = await findIssue(api);
    const issue = found && found.state === "open" ? found : null;
    const old = found ? found.body || "" : "";
    const body = mergeBody(old, entries, published, now);
    if (!body || (issue && body === old)) return "same";
    if (!issue) {
      // a closed issue hands its memory and its remaining lines to a new one, but only when there is news
      if (found && parseBody(body).lines.length <= parseBody(old).lines.length) return "same";
      await api("POST", "/issues", { title: TITLE, body });
      return "opened";
    }
    const again = await api("GET", "/issues/" + issue.number);
    if ((again.body || "") !== old) continue;
    await api("PATCH", "/issues/" + issue.number, { body });
    return "updated";
  }
  return "same";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problem = (text) => { console.error("news: " + text); process.exitCode = 1; };
  try {
    const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repo } = process.env;
    if (!token || !repo) throw Error("GITHUB_TOKEN and GITHUB_REPOSITORY are needed");
    const api = github({ token, repo });
    if (process.argv[2] === "publish") console.log("news: published " + await publish({ api }));
    else if (process.argv[2] === "issue") console.log("news: issue " + await updateIssue({ api, getText: net.getText, problem }));
    else throw Error("use: publish or issue");
  } catch (e) { problem(e.message); }
}
