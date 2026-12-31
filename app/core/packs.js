/* SKY-239: the one way to large files that are fetched when needed: window.SkyPacks.
   Kept copies live in the cache "sky-data-v1", which outlives a release of the app. The same file runs in the
   pages and, through importScripts, in the service worker, so both use one rule: a copy is good while its hash
   is the one assets/packs.json gives. Plan: docs/superpowers/plans/2026-12-31-sky-239-241-streaming.md */
(function (global) {
  "use strict";
  var CACHE = "sky-data-v1", INDEX = "/__sky/index", KEPT = "/__sky/kept", MANIFEST = "assets/packs.json";
  /* mobile/build.mjs writes here the list of large files it left inside the app; null on the web */
  var APP = null;
  /* the folders that are too large for a release cache and for the phone app; code and credits are not data */
  var LARGE = /^assets\/(films\/data|lab\/ship\/data|audio\/stories|surface|stars\/gaia)\/(?!.*\.(?:js|md)$)/;
  var clean = function (path) { return String(path).replace(/^\.?\//, ""); };
  var inside = function (path) { return !APP || !LARGE.test(path) || APP.indexOf(path) >= 0; };
  var fail = function (code, text) { var e = new Error(text || code); e.code = code; return e; };

  function store() { return global.caches ? global.caches.open(CACHE).catch(function () { return null; }) : Promise.resolve(null); }
  function match(cache, key) { return cache ? cache.match(key).catch(function () { return null; }) : Promise.resolve(null); }
  function readJSON(cache, key) { return match(cache, key).then(function (r) { return r ? r.json() : null; }).catch(function () { return null; }); }
  function writeJSON(cache, key, value) { return cache.put(key, new Response(JSON.stringify(value), { headers: { "Content-Type": "application/json" } })); }

  /* ---- the list of files and their hashes ---- */
  var listing = null;
  function parse(json) {
    var files = new Map(), packs = [];
    ((json && json.packs) || []).forEach(function (p) {
      var own = [];
      for (var dir in p.f) p.f[dir].split(";").forEach(function (row) {
        var c = row.split(","), path = dir + c[0];
        files.set(path, { hash: c[1], bytes: parseInt(c[2], 36) });
        own.push(path);
      });
      packs.push({ id: p.id, vi: p.vi, en: p.en, need: p.need || [], code: p.code || [], shared: !!p.shared, files: own });
    });
    return { files: files, packs: packs };
  }
  function manifest() {
    if (!listing) listing = (async function () {
      var r = await api.manifestSource();
      if (!r || !r.ok) throw new Error(MANIFEST);
      return parse(await r.json());
    })().catch(function () { return parse(null); });   // without the list, any copy is good (asked again when back online)
    return listing;
  }

  /* ---- the index: when each copy was last used and how large it is. One entry in the cache, written in
     batches and merged, so a page and the service worker can both write it ---- */
  var index = null, pending = new Map(), timer = null, clock = 0, writing = Promise.resolve(), saving = new Map(), checked = false;
  var now = function () { return (clock = Math.max(Date.now(), clock + 1)); };
  async function load() {
    var cache = await store(), map = new Map(Object.entries((await readJSON(cache, INDEX)) || {}));
    /* changes on their way to the cache count already */
    var apply = function (v, k) { if (v) map.set(k, v); else map.delete(k); };
    saving.forEach(apply); pending.forEach(apply);
    index = map;
    /* what the browser holds is the truth: a lost write or an eviction is mended here, once in the life of a page */
    if (cache && cache.keys && !checked) {
      checked = true;
      var known = Array.from(map.keys()), keys = await cache.keys().catch(function () { return null; }), there = new Set();
      for (var i = 0; keys && i < keys.length; i++) {
        var path = clean(decodeURI(new URL(keys[i].url).pathname));
        if (path.indexOf("__sky/") === 0) continue;
        there.add(path);
        if (map.has(path)) continue;
        var r = await match(cache, "/" + path);
        if (r) mark(path, [0, Number(r.headers.get("X-Sky-Bytes")) || 0, r.headers.get("X-Sky-Hash") || ""]);
      }
      // only what was known before the keys were read: a file kept meanwhile is not a lost one
      if (keys) known.forEach(function (k) { if (!there.has(k)) mark(k, null); });
    }
    return map;
  }
  var entries = function () { return index ? Promise.resolve(index) : load(); };
  function mark(path, entry) {
    if (index) { if (entry) index.set(path, entry); else index.delete(path); }
    pending.set(path, entry);
    if (!timer && global.setTimeout) timer = global.setTimeout(flush, 200);
  }
  function flush() {
    if (timer) { global.clearTimeout(timer); timer = null; }
    return (writing = writing.then(async function () {
      if (!pending.size) return;
      var cache = await store();
      if (!cache) return;
      saving = pending; pending = new Map();
      var map = (await readJSON(cache, INDEX)) || {};
      saving.forEach(function (v, k) { if (v) map[k] = v; else delete map[k]; });
      await writeJSON(cache, INDEX, map);
    }).catch(function () {}));
  }

  /* ---- what the person asked to keep: { packs: [id], code: [url], ceiling } ---- */
  var readKept = async function () { return Object.assign({ packs: [], code: [] }, await readJSON(await store(), KEPT)); };
  async function writeKept(change) {
    var cache = await store();
    if (!cache) throw fail("refused");
    var kept = await readKept();
    change(kept);
    try { await writeJSON(cache, KEPT, kept); } catch (_) { throw fail("full"); }
    return kept;
  }
  /* the packs that stay, with what they need */
  function wanted(list, ids) {
    var byId = new Map(list.packs.map(function (p) { return [p.id, p]; })), out = new Set();
    var add = function (id) { var p = byId.get(id); if (!p || out.has(p)) return; out.add(p); p.need.forEach(add); };
    ids.forEach(add);
    return out;
  }
  function filesOf(packs) { var s = new Set(); packs.forEach(function (p) { p.files.forEach(function (f) { s.add(f); }); }); return s; }

  /* tiles come by the hundred: look at the ceiling once for a run of them, not after each */
  var due = null;
  function trimSoon() {
    if (!global.setTimeout) return trim();
    return due || (due = new Promise(function (ok) { global.setTimeout(ok, api.trimAfter); }).then(function () { due = null; return trim(); }));
  }
  async function trim() {
    var kept = await readKept(), ceiling = (api.ceiling = kept.ceiling || api.ceiling);
    var map = await load(), pinned = filesOf(wanted(await manifest(), kept.packs)), cache = await store();
    var names = [], sum = 0;
    map.forEach(function (v, k) { if (!pinned.has(k)) { names.push(k); sum += v[1]; } });
    names.sort(function (a, b) { return map.get(a)[0] - map.get(b)[0]; });
    while (sum > ceiling && names.length > 1) {
      var k = names.shift(); sum -= map.get(k)[1];
      await cache.delete("/" + k); mark(k, null);
    }
  }

  async function sha(buffer) {
    var subtle = global.crypto && global.crypto.subtle;
    if (!subtle) return "";
    var d = new Uint8Array(await subtle.digest("SHA-256", buffer));
    return Array.prototype.map.call(d.subarray(0, 4), function (b) { return (b < 16 ? "0" : "") + b.toString(16); }).join("");
  }
  /* put a downloaded body away. Throws "full" when the device has no room, "changed" when the server sent
     another version than the list names (a release under way): that one must not be kept under the new name */
  async function put(path, blob) {
    var cache = await store();
    if (!cache) throw fail("refused");
    var file = (await manifest()).files.get(path), hash = (file && file.hash) || "";
    if (hash && !APP) { var got = await sha(await blob.arrayBuffer()); if (got && got !== hash) throw fail("changed", path); }
    var head = { "Content-Type": blob.type || "application/octet-stream", "X-Sky-Hash": hash, "X-Sky-Bytes": String(blob.size), "Content-Length": String(blob.size) };
    try { await cache.put("/" + path, new Response(blob, { headers: head })); }
    catch (_) { throw fail("full", path); }
    mark(path, [now(), blob.size, hash]);
  }
  /* the kept copy, if there is one and it is the version the list names */
  async function kept(path) {
    path = clean(path);
    var cache = await store(), r = await match(cache, "/" + path);
    if (!r) return null;
    var file = (await manifest()).files.get(path);
    if (file && file.hash && r.headers && r.headers.get("X-Sky-Hash") !== file.hash) return null;
    var was = (await entries()).get(path);
    if (was) mark(path, [now(), was[1], was[2]]);
    return r;
  }

  /* one request for a file however many ask for it at once */
  var flying = new Map();
  function pull(path, signal) {
    var one = !signal && flying.get(path);
    if (one) return one;
    var job = (async function () {
      var how = { signal: signal };
      /* a listed file is kept by us: the service worker lets this request through */
      if (LARGE.test(path)) how.cache = "no-store";
      var r = await global.fetch(api.url(path), how);
      if (!r.ok) throw fail("status", path + " " + r.status);
      return { r: r, blob: await r.blob() };
    })();
    if (!signal) flying.set(path, job);
    return job;
  }
  function settle(path, job) { if (flying.get(path) === job) flying.delete(path); }

  var api = {
    ceiling: 500e6,   // bytes for files that are not part of a kept pack; the person's choice takes its place
    trimAfter: 1500,
    large: function (path) { return LARGE.test(clean(path)); },
    url: function (path) {
      path = clean(path);
      var site = global.SkySite && global.SkySite.origin;
      return !inside(path) && site ? site + "/" + path : "./" + path;
    },
    manifest: manifest,
    manifestSource: function () { return global.fetch("./" + MANIFEST); },
    forget: function () { listing = null; },
    kept: kept,
    flush: flush,
    /* the kept copy, else the network; a good answer is kept */
    fetch: async function (path, how) {
      path = clean(path); how = how || {};
      if (APP && inside(path)) {
        var own = await global.fetch(api.url(path), { signal: how.signal });
        if (!own.ok) throw new Error(path + " " + own.status);
        return own;
      }
      var hit = await kept(path);
      if (hit) return hit;
      var job = pull(path, how.signal), got;
      try { got = await job; } catch (e) { settle(path, job); throw e; }
      var type = got.blob.type;
      if (how.keep !== false) put(path, got.blob).catch(function () {}).then(function () { settle(path, job); return trimSoon(); }).catch(function () {});
      else settle(path, job);
      return new Response(got.blob, { headers: type ? { "Content-Type": type } : {} });
    },
    /* the service worker hands over what it has just fetched */
    keep: async function (path, response) { try { await put(clean(path), await response.blob()); await trimSoon(); } catch (_) {} await flush(); },
    /* files likely to be needed soon: two at a time, none on a slow or metered connection */
    ahead: async function (paths, how) {
      var net = global.navigator && global.navigator.connection;
      if (net && (net.saveData || /2g/.test(net.effectiveType || ""))) return 0;
      var list = paths.slice(), came = 0, signal = how && how.signal;
      async function worker() {
        while (list.length && !(signal && signal.aborted)) {
          try { await (await api.fetch(list.shift(), { signal: signal })).arrayBuffer(); came++; } catch (_) {}
        }
      }
      await Promise.all([worker(), worker()]);
      return came;
    },
    used: async function () {
      api.ceiling = (await readKept()).ceiling || api.ceiling;
      var map = await load(), files = 0, bytes = 0;
      map.forEach(function (v) { files++; bytes += v[1]; });
      return { files: files, bytes: bytes };
    },
    /* after a release: drop only the copies whose hash changed or that the list no longer names */
    prune: async function () {
      api.forget();
      var list = await manifest();
      if (!list.files.size) return;
      var map = await load(), cache = await store(), gone = [];
      map.forEach(function (v, k) { if (LARGE.test(k) && (!list.files.get(k) || list.files.get(k).hash !== v[2])) gone.push(k); });
      for (var i = 0; i < gone.length; i++) { await cache.delete("/" + gone[i]); mark(gone[i], null); }
      await flush();
    },

    /* an address for a picture: itself on the web (the service worker answers), and in the phone app a blob
       address of the kept copy. fallback: a smaller picture inside the app, for when there is no network */
    src: function (path, fallback) {
      path = clean(path);
      if (inside(path)) return Promise.resolve("./" + path);
      var made = blobs.get(path);
      if (!made) {
        made = api.fetch(path).then(function (r) { return r.blob(); }).then(function (b) { return global.URL.createObjectURL(b); });
        blobs.set(path, made);
      }
      // another origin's picture with a plain address could not go to the graphics chip: the smaller one, or none
      return made.catch(function (e) { blobs.delete(path); if (fallback) return "./" + clean(fallback); throw e; });
    },
    /* three.js r149: a texture at once, its picture when it has come (exactly TextureLoader for a file at hand) */
    texture: function (T, path, onLoad, onError, fallback) {
      path = clean(path);
      if (inside(path)) return new T.TextureLoader().load("./" + path, onLoad, undefined, onError);
      var t = new T.Texture();
      api.src(path, fallback).then(function (u) {
        new T.ImageLoader().load(u, function (image) { t.image = image; t.needsUpdate = true; if (onLoad) onLoad(t); }, undefined, onError);
      }, onError);
      return t;
    },
    /* a media element for a recorded voice; in the phone app it plays the kept copy */
    audio: function (url) {
      var site = global.SkySite && global.SkySite.origin, path = clean(site && url.indexOf(site + "/") === 0 ? url.slice(site.length + 1) : url);
      if (inside(path)) return new global.Audio(url);
      var a = new global.Audio(), turn = 0, ready = null;
      var play = a.play.bind(a), pause = a.pause.bind(a);
      a.pause = function () { turn++; pause(); };
      a.play = function () {
        var my = ++turn;
        ready = ready || api.fetch(path).then(function (r) { return r.blob(); }).then(function (b) { a.src = global.URL.createObjectURL(b); });
        return ready.then(function () { return my === turn ? play() : undefined; }, function (e) { ready = null; if (a.onerror) a.onerror(); throw e; });
      };
      return a;
    },

    /* ---- packs ---- */
    active: new Map(),   // id -> { stop, listeners, at }: downloads under way in this page
    packs: async function () { return (await manifest()).packs; },
    status: async function (id, map) {
      var list = await manifest(), mine = await readKept();
      map = map || (await load());
      var total = 0, have = 0, size = 0, done = 0, own = 0, ownSize = 0;
      wanted(list, [id]).forEach(function (p) {
        p.files.forEach(function (f) {
          var file = list.files.get(f), there = (APP && inside(f)) || (map.has(f) && map.get(f)[2] === file.hash);
          total++; size += file.bytes;
          if (p.id === id) { own++; ownSize += file.bytes; }
          if (there) { have++; done += file.bytes; }
        });
      });
      var asked = mine.packs.indexOf(id) >= 0;
      return { state: asked ? (have === total && total ? "full" : "part") : "none", busy: api.active.has(id), have: have, total: total, done: done, size: size, own: own, ownSize: ownSize };
    },
    /* fetch a whole pack and keep it; it goes on from what is there. onProgress({ done, size, have, total }) */
    download: function (id, onProgress) {
      var run = api.active.get(id);
      if (!run) {
        var stop = new AbortController();
        run = { stop: stop, listeners: new Set(), at: null };
        run.done = fill(id, stop.signal, function (at) { run.at = at; run.listeners.forEach(function (f) { f(at); }); })
          .finally(function () { api.active.delete(id); });
        api.active.set(id, run);
      }
      if (onProgress) { run.listeners.add(onProgress); if (run.at) onProgress(run.at); }
      return run.done;
    },
    pause: function (id) { var run = api.active.get(id); if (run) run.stop.abort(); return run ? run.done.catch(function () {}) : Promise.resolve(); },
    remove: async function (id) {
      await api.pause(id);
      var list = await manifest(), before = (await readKept()).packs;
      var rest = before.filter(function (x) { return x !== id; }), stay = wanted(list, rest);
      await writeKept(function (k) { k.packs = rest; k.code = codeOf(stay); });
      var held = filesOf(stay), cache = await store();
      var gone = []; filesOf(wanted(list, [id])).forEach(function (f) { if (!held.has(f)) gone.push(f); });
      for (var i = 0; i < gone.length; i++) { await cache.delete("/" + gone[i]); mark(gone[i], null); }
      await flush();
    },
    /* the chosen ceiling, the space used and what the device allows */
    space: async function () {
      var est = null;
      try { est = await global.navigator.storage.estimate(); } catch (_) {}
      return { used: await api.used(), ceiling: api.ceiling, quota: (est && est.quota) || 0, usage: (est && est.usage) || 0, can: !!(await store()) };
    },
    setCeiling: async function (bytes) { api.ceiling = bytes; await writeKept(function (k) { k.ceiling = bytes; }); await trim(); await flush(); },
  };
  var blobs = new Map();
  function codeOf(packs) { var s = new Set(); packs.forEach(function (p) { p.code.forEach(function (u) { s.add("./" + u); }); }); return Array.from(s); }

  async function fill(id, signal, say) {
    /* only now, after a person asked for a download, ask the browser not to clear the space by itself */
    try { var p = global.navigator.storage.persist(); if (p) p.catch(function () {}); } catch (_) {}
    var list = await manifest(), packs = wanted(list, [id]);
    if (!packs.size) throw fail("unknown", id);
    await writeKept(function (k) { if (k.packs.indexOf(id) < 0) k.packs.push(id); k.code = codeOf(wanted(list, k.packs)); });
    var map = await load(), todo = [], done = 0, size = 0, have = 0, total = 0;
    filesOf(packs).forEach(function (f) {
      var file = list.files.get(f);
      total++; size += file.bytes;
      if ((APP && inside(f)) || (map.has(f) && map.get(f)[2] === file.hash)) { have++; done += file.bytes; } else todo.push(f);
    });
    say({ done: done, size: size, have: have, total: total });
    /* the pages and code that play it, so the service worker holds them too */
    if (!APP) { var code = codeOf(packs); for (var c = 0; c < code.length && !signal.aborted; c++) await global.fetch(code[c]).then(function (r) { return r.arrayBuffer(); }).catch(function () {}); }
    var error = null;
    async function worker() {
      while (todo.length && !error && !signal.aborted) {
        var path = todo.shift();
        for (var tries = 0; ; tries++) {
          try {
            var got = await pull(path, signal);
            await put(path, got.blob);
            have++; done += list.files.get(path).bytes;
            say({ done: done, size: size, have: have, total: total });
            break;
          } catch (e) {
            if (signal.aborted) return;
            if (!e.code && tries < 2) { await new Promise(function (ok) { global.setTimeout(ok, 800 * (tries + 1)); }); continue; }
            error = e.code ? e : fail("offline", path);
            return;
          }
        }
      }
    }
    try { await Promise.all([worker(), worker(), worker()]); } finally { await flush(); }
    if (error) throw error;
    return { done: done, size: size, have: have, total: total, paused: have < total };
  }
  if (global.addEventListener) global.addEventListener("online", function () { api.forget(); });
  global.SkyPacks = api;
})(typeof window !== "undefined" ? window : globalThis);
