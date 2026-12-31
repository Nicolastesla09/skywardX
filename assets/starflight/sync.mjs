// SKY-231. The journey goes on at another device. It stays local first: this module compares it with the one
// copy the server keeps for the account, merges, and sends decisions. Where a ship under way is comes from the
// clock, so no positions are streamed. Everything it needs from the page is handed to it, so it runs in tests.
const TOLERANCE = 30000;        // ms: two times of day this close are the same moment
const MAX_BYTES = 64 * 1024 - 1, MAX_ENTRIES = 400;
export const SYNC_KEY = "skyward_voyage_sync", DEVICE_KEY = "skyward_voyage_device";

export function shift(journey, ms) {
  const out = structuredClone(journey);
  if (!ms) return out;
  out.updated += ms;
  if (out.course) {
    out.course.began += ms;
    if (out.course.hurried) out.course.hurried += ms;
  }
  for (const e of out.log) e.at += ms;
  return out;
}
// Server time minus ours. A skew already in use is kept while it still fits, so that times sent and fetched
// back come out exactly as they were.
export function skewOf(server, local, kept = 0) {
  const skew = Math.round(server - local);
  if (Math.abs(skew) < 5000) return 0;
  return Math.abs(skew - kept) < 5000 ? kept : skew;
}

export const has = j => !!(j.course || j.log.length);
const sameRoad = (a, b) => a.target.id === b.target.id && Math.abs(a.began - b.began) <= TOLERANCE;

// Each entry with the time its voyage set out: a mark is passed once on each voyage, whenever a device noticed.
function departures(log) {
  let set = null;
  return log.map(e => {
    if (e.type === "depart") set = e.at;
    return { e, set };
  });
}
function sameEntry(a, b) {
  const x = a.e, y = b.e;
  if (x.type !== y.type || x.id !== y.id || x.text !== y.text || x.pic !== y.pic) return false;
  if ((x.type === "event" || x.type === "arrive") && a.set !== null && b.set !== null) return Math.abs(a.set - b.set) <= TOLERANCE;
  return Math.abs(x.at - y.at) <= TOLERANCE;
}
function union(first, second) {
  const out = departures(first), taken = new Set(), extra = [];
  for (const row of departures(second)) {
    const i = out.findIndex((other, n) => !taken.has(n) && sameEntry(other, row));
    if (i < 0) extra.push(row); else taken.add(i);
  }
  const all = [...out, ...extra].sort((a, b) => a.e.at - b.e.at);
  // Of the days aboard of one voyage only the latest line is kept (journey.mjs).
  const day = row => row.e.type === "event" && row.e.id?.startsWith("day:");
  const latest = new Map(all.filter(day).map(row => [Math.round(row.set / TOLERANCE), row]));
  return all.filter(row => !day(row) || latest.get(Math.round(row.set / TOLERANCE)) === row).map(row => row.e).slice(-MAX_ENTRIES);
}
const arrivedOn = (j, c) => !j.course && j.log.some(e => e.type === "arrive" && e.id === c.target.id && e.at >= c.began - TOLERANCE);

// helm: "mine" or "theirs", whose course, place and craft stand. Two different journeys that both hold
// something are never merged: "ask".
export function merge(mine, theirs, helm) {
  if (mine.id !== theirs.id) {
    if (has(mine) && has(theirs)) return "ask";
    return structuredClone(has(mine) ? mine : theirs);
  }
  let lead = helm === "mine" ? mine : theirs, other = lead === mine ? theirs : mine;
  // Arriving is a fact of the clock, not a decision of the helm: the side that has seen it is ahead.
  if (lead.course && arrivedOn(other, lead.course)) [lead, other] = [other, lead];
  const out = structuredClone(lead);
  out.rev = mine.rev;
  out.updated = Math.max(mine.updated, theirs.updated);
  out.visited = [...new Set([...lead.visited, ...other.visited])];
  out.log = structuredClone(union(lead.log, other.log));
  out.clocks = Object.fromEntries(["ship", "earth", "real"].map(k => [k, Math.max(mine.clocks[k], theirs.clocks[k])]));
  const c = out.course;
  if (c && other.course && sameRoad(c, other.course)) {
    // The clocks above include what either side has counted of this road, so the course must remember the same.
    c.passed = [...new Set([...c.passed, ...other.course.passed])];
    const skipped = Math.max(c.counted.skip || 0, other.course.counted.skip || 0);
    c.counted = { ship: Math.max(c.counted.ship, other.course.counted.ship), earth: Math.max(c.counted.earth, other.course.counted.earth),
      ...(skipped ? { skip: skipped } : {}) };
    c.aboard = Math.max(c.aboard || 0, other.course.aboard || 0);
  }
  return out;
}

// Where the ship is by decision: its course (hurried or not, SKY-245), or where it lies.
export const place = j => JSON.stringify([j.craft, j.course ? [j.course.mode, j.course.target.id, Math.round(j.course.began / 1000),
    ...(j.course.skip ? [Math.round(j.course.skip)] : [])]
  : [j.anchor, j.local?.map(x => +x.toPrecision(6))]]);
// Changes only when something worth sending changed, not with every frame.
export const mark = j => JSON.stringify([j.id, place(j), [...j.visited].sort(),
  j.log.map(e => [e.type, e.id, e.text, e.pic])]);

// A short name for the account: only to notice that it is a different one.
function nameOf(user) {
  let h = 2166136261;
  for (let i = 0; i < user.length; i++) h = Math.imul(h ^ user.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36) + "." + user.length;
}
// What goes to the server is at most 64 KB; the oldest log lines go first, as on the device.
export function fit(journey) {
  const out = { ...journey, log: [...journey.log] };
  while (out.log.length && new TextEncoder().encode(JSON.stringify(out)).length > MAX_BYTES) out.log.shift();
  return out;
}

/* request(path, body, keepalive) -> the server's answer, {ok:false} when there is none.
   prepare() saves and returns the journey, or null when this page must not send now (another tab has it, a
   jump or a launch is playing). apply(journey, {backup}) puts a journey on screen and in storage. */
export function syncer({ request, device, storage, now = Date.now, prepare, peek, clean, apply, keep, choose, onChange }) {
  let kept = {};
  try { kept = JSON.parse(storage.getItem(SYNC_KEY)) || {}; } catch {}
  const store = () => { try { storage.setItem(SYNC_KEY, JSON.stringify(kept)); } catch {} };
  let state = "unknown", watching = false, sent = null, running = null, again = null, who = null, helm = null;
  const report = next => { state = next; onChange(state, watching); };
  function clock(answer) {
    if (Number.isFinite(answer.now)) { kept.skew = skewOf(answer.now, answer.at ?? now(), kept.skew || 0); store(); }
    return kept.skew || 0;
  }
  const failed = answer => {
    if (answer.status === 401) { who = null; watching = false; return report("out"); }
    report(answer.status === 404 ? "absent" : "unreachable");   // absent: a server from before the voyage
  };

  async function round(take) {
    if (!prepare()) return;
    const session = await request("session");
    if (!session.ok) return failed(session);
    if (!session.authenticated || !session.user?.id) {
      who = null; watching = false;
      if (state !== "out") return failed(await request("voyage"));   // signed out is 401, an old server 404
      return report("out");
    }
    who = nameOf(String(session.user.id));
    const got = await request("voyage");
    if (!got.ok) return failed(got);
    let remote = got.voyage, skew = clock(got), rejected = null, fromZero = false;
    // Refused writes come back with the newer copy: merge and try again, a few times and no more.
    for (let tries = 0; tries < 3; tries++) {
      let theirs = null;
      if (remote) {
        try { theirs = clean(shift(remote.body, -skew)); }
        catch { return report("unreadable"); }
      }
      let local = prepare();
      if (!local) return;
      // A journey that belonged to one account is not given to another without asking.
      if (kept.who && kept.who !== who && has(local)) {
        if (kept.refused === who) { watching = false; return report("declined"); }
        if (!await choose.account()) { kept.refused = who; store(); watching = false; return report("declined"); }
        kept.who = who; delete kept.refused; store();
        if (!(local = prepare())) return;
      }
      let send = null;
      if (!theirs) {
        watching = false;
        if (has(local)) send = { body: local, base: 0, as: device };
      } else {
        helm = remote.helm;
        let merged = merge(local, theirs, helm === device ? "mine" : "theirs");
        if (merged === "ask") {
          const pick = rejected === theirs.id ? "mine" : await choose.journeys(local, theirs);
          if (!pick) return report("undecided");
          if (!(local = prepare())) return;
          if (pick === "theirs") {
            if (!apply(theirs, { backup: local })) return;
            watching = helm !== device;
            if (watching && !take) { kept.who = who; kept.rev = remote.rev; kept.place = place(peek()); store(); sent = mark(peek()); return report("ok"); }
            merged = theirs;
          } else {
            keep(theirs);
            rejected = theirs.id;
            merged = local;
          }
        } else if (mark(merged) !== mark(local)) {
          // A course set here while out of reach gives way to the helm's; it is put aside, not dropped.
          // The same road, only further on or less far (SKY-245), is not a course lost.
          const lost = local.course && kept.place !== place(local) && place(merged) !== place(local) && !arrivedOn(merged, local.course) &&
            !(merged.course && sameRoad(local.course, merged.course));
          if (!apply(merged, lost ? { backup: local } : {})) return;
        }
        // Our journey takes the place of an empty one, or we hold or take the helm: we write as ourselves.
        const ours = merged.id !== theirs.id || helm === device || take;
        watching = !ours;
        /* A watcher may still write its notes. The server moves the helm to whoever writes, so the watcher
           writes in the helm's name, with the helm's own course: the helm stays where it was. */
        if (take || mark(merged) !== mark(theirs))
          send = { body: merged, base: remote.rev, as: ours ? device : helm, take: ours && helm !== device };
      }
      if (!send) {
        kept.who = who; kept.rev = remote?.rev || 0; kept.place = place(peek()); store();
        sent = mark(peek());
        return report("ok");
      }
      const answer = await request("voyage", { base: send.base, device: send.as, take: !!send.take, body: fit(shift(send.body, skew)) });
      if (!answer.ok) return failed(answer);
      skew = clock(answer);
      if (answer.accepted) {
        helm = send.as;
        kept.who = who; kept.rev = answer.rev; kept.place = place(send.body); store();
        sent = mark(send.body);
        return report("ok");
      }
      if (!answer.voyage) {
        if (fromZero) break;   // the row is gone: written again from 0, once
        fromZero = true;
      }
      remote = answer.voyage;
    }
    report("unreachable");
  }

  // One round at a time; what is asked for during a round is done after it.
  function run({ take = false } = {}) {
    if (running) {
      again = { take: take || !!again?.take };
      return running;
    }
    running = (async () => {
      let next = { take };
      while (next) {
        again = null;
        try { await round(next.take); }
        catch (error) { console.warn("Voyage sync", error); report("unreachable"); }
        next = again;
      }
      running = null;
    })();
    return running;
  }

  return {
    run,
    get state() { return state; },
    get watching() { return watching; },
    get busy() { return !!running; },
    // Is there something the server has not got? Only worth asking while signed in and answered.
    changed: () => state === "ok" && !running && sent !== null && mark(peek()) !== sent,
    // The page is going out of sight: send what is here without waiting to merge; a refusal is merged later.
    leave() {
      if (state !== "ok" || watching || running || kept.who !== who) return;
      const local = prepare();
      if (!local || !has(local) || mark(local) === sent) return;
      request("voyage", { base: kept.rev || 0, device, take: false, body: fit(shift(local, kept.skew || 0)) }, true)
        .then(answer => { if (answer.accepted) { kept.rev = answer.rev; kept.place = place(local); store(); sent = mark(local); } });
    },
    // The question about another account may be asked again.
    allow() { delete kept.refused; kept.who = who; store(); return run(); },
    // A copy for a device without an account. Times are sent in the server's clock.
    async makeCode() {
      const skew = clock(await request("voyage"));   // signed out, the refusal still tells the time
      const local = prepare();
      if (!local) return { ok: false };
      const answer = await request("voyage/code", { body: fit(shift(local, skew)) });
      if (!answer.ok || typeof answer.code !== "string") return { ok: false, error: answer.error };
      return { ok: true, code: answer.code.slice(0, 8), until: answer.expires - clock(answer) };
    },
    async claim(code) {
      const answer = await request("voyage/claim", { code });
      if (!answer.ok) return { ok: false, error: answer.error };
      let journey;
      try { journey = clean(shift(answer.body, -clock(answer))); }
      catch { return { ok: false, error: "unreadable" }; }
      /* The copy gets an id of its own. Under the same id, one account would later take the two for one journey
         and drop the course of the device without the helm unasked; under two ids the person is asked. */
      journey.id = now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
      return { ok: true, journey };
    },
  };
}

/* The same rules as license-client.js callApi, which does not offer itself to others: same base address,
   cookies on the web and the kept token in the app, a time limit, no redirects. Entitlements are not looked at. */
export function api(global = window) {
  const native = () => !!global.Capacitor?.isNativePlatform?.();
  return async function request(path, body, keepalive = false) {
    if (global.navigator?.onLine === false) return { ok: false, error: "network" };
    const origin = global.location?.origin || "";
    const dev = origin === "http://127.0.0.1:3000" || origin === "http://localhost:3000";
    const base = String(global.SKYWARD_API_BASE || "").replace(/\/+$/, "") || (dev && !native() ? "http://127.0.0.1:8787" : "");
    if (native() ? !base : !/^https?:/.test(global.location?.protocol || "")) return { ok: false, error: "unavailable" };
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 30000);
    try {
      const headers = body ? { "Content-Type": "application/json" } : {};
      if (native()) {
        try {
          const token = (await global.Capacitor.Plugins?.SkywardAuth?.getSessionToken?.())?.token;
          if (token) headers.Authorization = "Bearer " + token;
        } catch {}
      }
      const text = body ? JSON.stringify(body) : undefined;
      const asked = Date.now();
      const res = await global.fetch(`${base}/api/${path}`, {
        credentials: native() ? "omit" : "include", cache: "no-store", redirect: "error", headers, signal: controller.signal,
        // a browser refuses a keepalive request above 64 KB
        ...(body ? { method: "POST", body: text, keepalive: keepalive && new TextEncoder().encode(text).length < 60000 } : {}),
      });
      const at = (asked + Date.now()) / 2;   // our clock at about the moment the server read its own
      const data = await res.json().catch(() => null);   // a 404 may come as a page
      if (res.ok && data?.ok === true) return { ...data, at };
      return { ok: false, error: data?.error || "unavailable", status: res.status, now: data?.now, at };
    } catch {
      return { ok: false, error: "network" };
    } finally {
      clearTimeout(timer);
    }
  };
}
