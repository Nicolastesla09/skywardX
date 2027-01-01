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
  // The installed app and the site can be several releases apart. Remember only a usable site list.
  async function phoneList(site) {
    var cache = await store(), key = "/__sky/manifest";
    try {
      var r = await global.fetch(site + "/" + MANIFEST, { cache: "no-store", signal: global.AbortSignal?.timeout?.(8000) });
      if (r.ok) {
        var json = await r.json(), list = parse(json);
        var valid = json.v === 1 && list.files.size && list.packs.every(function (p) { return p.id && p.files.length; });
        for (var [path, file] of list.files) {
          if (!LARGE.test(path) || !/^[a-f0-9]{8}$/.test(file.hash) || !Number.isSafeInteger(file.bytes) || file.bytes < 0) valid = false;
        }
        if (valid) {
          if (cache) await writeJSON(cache, key, json).catch(function () {});
          return list;
        }
      }
    } catch (_) {}
    var saved = await readJSON(cache, key);
    return saved ? parse(saved) : null;
  }
  function manifest() {
    if (!listing) listing = (async function () {
      if (APP && global.SkySite?.origin) {
        var live = await phoneList(global.SkySite.origin);
        if (live) return live;
      }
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
  // Two packs can finish warming their pages at the same time. Serialize the
  // read/modify/write so neither loses the other's pin or completion flag.
  var updating = Promise.resolve();
  function writeKept(change) {
    var job = updating.then(function () { return updateKept(change); });
    updating = job.catch(function () {});
    return job;
  }
  async function updateKept(change) {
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
  async function verify(path, blob, file) {
    if (!file) return;
    if (blob.size !== file.bytes) throw fail("changed", path);
    if (file.hash && global.crypto?.subtle && await sha(await blob.arrayBuffer()) !== file.hash) throw fail("changed", path);
  }
  function current(entry, file) {
    return entry && entry[1] === file.bytes && entry[2] === file.hash;
  }
  async function put(path, blob, file) {
    var cache = await store();
    if (!cache) throw fail("refused");
    if (!file) {
      file = (await manifest()).files.get(path);
      await verify(path, blob, file);
    }
    var hash = (file && file.hash) || "";
    var head = { "Content-Type": blob.type || "application/octet-stream", "X-Sky-Hash": hash, "X-Sky-Bytes": String(blob.size), "Content-Length": String(blob.size) };
    try { await cache.put("/" + path, new Response(blob, { headers: head })); }
    catch (_) { throw fail("full", path); }
    if (APP) blobs.delete(path);
    mark(path, [now(), blob.size, hash]);
  }
  /* the kept copy, if there is one and it is the version the list names */
  async function kept(path) {
    path = clean(path);
    var cache = await store(), r = await match(cache, "/" + path);
    if (!r) return null;
    var file = (await manifest()).files.get(path);
    if (file && r.headers && (r.headers.get("X-Sky-Hash") !== file.hash ||
        Number(r.headers.get("X-Sky-Bytes")) !== file.bytes)) return null;
    var was = (await entries()).get(path);
    if (was) mark(path, [now(), was[1], was[2]]);
    return r;
  }

  /* one request for a file however many ask for it at once */
  var flying = new Map();
  function pull(path, signal, file) {
    var one = !signal && flying.get(path);
    if (one) return one;
    var job = (async function () {
      var how = { signal: signal };
      /* a listed file is kept by us: the service worker lets this request through */
      if (LARGE.test(path)) how.cache = "no-store";
      file = file || (await manifest()).files.get(path);
      for (var attempt = 0; ; attempt++) {
        var r = await global.fetch(api.url(path), how);
        if (!r.ok) throw fail("status", path + " " + r.status);
        var blob = await r.blob();
        try { await verify(path, blob, file); }
        catch (e) { if (!attempt && e.code === "changed") continue; throw e; }
        return { file: file, blob: blob };
      }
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
    forget: function () { listing = null; if (APP) blobs.clear(); },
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
      if (global.navigator?.onLine === false && LARGE.test(path)) {
        var stale = APP && await match(await store(), "/" + path);
        if (stale) return stale;
        throw fail("offline", path);
      }
      var job = pull(path, how.signal), got;
      try { got = await job; } catch (e) {
        settle(path, job);
        // On a phone, a release must not strand a traveller with no connection.
        if (APP && !how.signal?.aborted && !e.code) {
          var old = await match(await store(), "/" + path);
          if (old) return old;
        }
        throw e;
      }
      var type = got.blob.type;
      if (how.keep !== false) put(path, got.blob, got.file).catch(function () {}).then(function () { settle(path, job); return trimSoon(); }).catch(function () {});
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
    codeFor: async function (ids) { return codeOf(wanted(await manifest(), ids)); },
    packs: async function () { return (await manifest()).packs; },
    status: async function (id, map) {
      var list = await manifest(), mine = await readKept();
      map = map || (await load());
      var total = 0, have = 0, size = 0, done = 0, own = 0, ownSize = 0;
      wanted(list, [id]).forEach(function (p) {
        p.files.forEach(function (f) {
          var file = list.files.get(f), there = (APP && inside(f)) || (current(map.get(f), file));
          total++; size += file.bytes;
          if (p.id === id) { own++; ownSize += file.bytes; }
          if (there) { have++; done += file.bytes; }
        });
      });
      var asked = mine.packs.indexOf(id) >= 0;
      var missingCode = !APP && mine.incomplete?.includes(id);
      return { state: asked ? (have === total && total && !missingCode ? "full" : "part") : "none", busy: api.active.has(id), have: have, total: total, done: done, size: size, own: own, ownSize: ownSize };
    },
    /* fetch a whole pack and keep it; it goes on from what is there. onProgress({ done, size, have, total }) */
    check: function (id, onProgress) { return api.download(id, onProgress, true); },
    download: function (id, onProgress, check) {
      var run = api.active.get(id);
      if (!run) {
        var stop = new AbortController();
        run = { stop: stop, listeners: new Set(), at: null };
        run.done = fill(id, stop.signal, check, function (at) { run.at = at; run.listeners.forEach(function (f) { f(at); }); })
          .finally(function () { api.active.delete(id); });
        api.active.set(id, run);
      }
      if (onProgress) { run.listeners.add(onProgress); if (run.at) onProgress(run.at); }
      return run.done;
    },
    pause: function (id) { var run = api.active.get(id); if (run) run.stop.abort(); return run ? run.done.catch(function () {}) : Promise.resolve(); },
    remove: async function (id) {
      await api.pause(id);
      var list = await manifest(), stay;
      await writeKept(function (k) {
        k.packs = k.packs.filter(x => x !== id);
        stay = wanted(list, k.packs);
        k.code = codeOf(stay);
        k.incomplete = k.incomplete?.filter(x => x !== id);
      });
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

  // A direct visit to a film, the lab or the cockpit need not have visited index.html.
  // Wait for clients.claim before warming the release cache, including on a first install.
  async function controlPage(signal) {
    var sw = global.navigator?.serviceWorker;
    if (!global.document) return; // store-only clients
    if (!sw) throw fail("refused");
    if (sw.controller) return;
    var registration = await sw.register("./sw.js", { updateViaCache: "none" });
    if (!registration) throw fail("refused");
    var worker = registration.installing || registration.waiting || registration.active;
    if (!worker) throw fail("refused");
    await new Promise(function (resolve, reject) {
      function changed() {
        if (!sw.controller && !signal.aborted && !["redundant", "activated"].includes(worker.state)) return;
        signal.removeEventListener("abort", changed);
        sw.removeEventListener("controllerchange", changed);
        worker.removeEventListener("statechange", changed);
        if (sw.controller || signal.aborted) resolve(); else reject(fail(worker.state === "activated" ? "changed" : "offline"));
      }
      signal.addEventListener("abort", changed);
      sw.addEventListener("controllerchange", changed);
      worker.addEventListener("statechange", changed);
      changed();
    });
  }

  async function fill(id, signal, check, say) {
    /* only now, after a person asked for a download, ask the browser not to clear the space by itself */
    try { var p = global.navigator.storage.persist(); if (p) p.catch(function () {}); } catch (_) {}
    var list = await manifest(), packs = wanted(list, [id]);
    if (!packs.size) throw fail("unknown", id);
    var code = APP ? [] : codeOf(packs);
    await writeKept(function (k) {
      if (!k.packs.includes(id)) k.packs.push(id);
      k.code = codeOf(wanted(list, k.packs));
      if (code.length) k.incomplete = Array.from(new Set([...(k.incomplete || []), id]));
    });
    var map = await load(), todo = [], done = 0, size = 0, have = 0, total = 0;
    var cache = await store();
    for (var f of filesOf(packs)) {
      if (signal.aborted) break;
      var file = list.files.get(f);
      total++; size += file.bytes;
      var local = APP && inside(f), there = current(map.get(f), file);
      if (check && !local && there) {
        var copy = await match(cache, "/" + f);
        try {
          if (!copy) throw fail("missing");
          await verify(f, await copy.blob(), file);
        } catch (_) {
          await cache.delete("/" + f);
          mark(f, null);
          there = false;
        }
      }
      if (local || there) { have++; done += file.bytes; } else todo.push(f);
    }
    say({ done: done, size: size, have: have, total: total });
    /* the pages and code that play it, so the service worker holds them too */
    if (code.length && !signal.aborted) {
      await controlPage(signal);
      async function saveCode() {
        while (code.length && !signal.aborted) {
          var url = code.shift(), r;
          try { r = await global.fetch(url); }
          catch (_) { throw fail("offline", url); }
          if (!r.ok) throw fail("status", url);
          await r.arrayBuffer();
          if (global.document && !(await global.caches.match(url))) throw fail("full", url);
        }
      }
      await Promise.all([saveCode(), saveCode(), saveCode()]);
      if (!signal.aborted) await writeKept(function (k) { k.incomplete = k.incomplete.filter(x => x !== id); });
    }
    var error = null;
    async function worker() {
      while (todo.length && !error && !signal.aborted) {
        var path = todo.shift();
        for (var tries = 0; ; tries++) {
          try {
            var got = await pull(path, signal, list.files.get(path));
            await put(path, got.blob, got.file);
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
    return { done: done, size: size, have: have, total: total, paused: signal.aborted || have < total };
  }
  if (global.addEventListener) global.addEventListener("online", function () { api.forget(); });
  global.SkyPacks = api;
})(typeof window !== "undefined" ? window : globalThis);
