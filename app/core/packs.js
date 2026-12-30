/* SKY-239: the one way to large files that are fetched when needed: window.SkyPacks.
   Kept copies live in the cache "sky-data-v1", which outlives a release of the app. Plan:
   docs/superpowers/plans/2026-12-31-sky-239-241-streaming.md */
(function (global) {
  "use strict";
  var CACHE = "sky-data-v1", USED = "sky-data-used-v1";
  /* the phone build writes true here: files under REMOTE are then not inside the app */
  var INSIDE = true;
  var REMOTE = /^assets\/(surface|stars\/gaia)\//;
  var clean = function (path) { return String(path).replace(/^\.?\//, ""); };

  function store() { return global.caches ? global.caches.open(CACHE).catch(function () { return null; }) : Promise.resolve(null); }
  function used() { try { return JSON.parse(global.localStorage.getItem(USED)) || {}; } catch (_) { return {}; } }
  function save(map) { try { global.localStorage.setItem(USED, JSON.stringify(map)); } catch (_) {} }

  var api = {
    ceiling: 500e6,
    url: function (path) {
      path = clean(path);
      var site = global.SkySite && global.SkySite.origin;
      return !INSIDE && REMOTE.test(path) && site ? site + "/" + path : "./" + path;
    },
    /* the kept copy, else the network; a good answer is kept */
    fetch: async function (path, how) {
      path = clean(path); how = how || {};
      var cache = await store(), key = "/" + path;
      var kept = cache && await cache.match(key).catch(function () { return null; });
      if (kept) { note(path, 0); return kept; }
      var r = await global.fetch(api.url(path), { signal: how.signal });
      if (!r.ok) throw new Error(path + " " + r.status);
      if (cache && how.keep !== false) {
        var copy = r.clone();
        copy.blob().then(function (b) { return cache.put(key, new Response(b, { headers: { "Content-Type": b.type } })).then(function () { note(path, b.size); return trim(cache); }); }).catch(function () {});
      }
      return r;
    },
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
      var map = used(), files = 0, bytes = 0;
      for (var k in map) { files++; bytes += map[k][1]; }
      return { files: files, bytes: bytes };
    },
  };
  function note(path, bytes) {
    var map = used(), was = map[path];
    if (!bytes && !was) return;
    map[path] = [Date.now(), bytes || was[1]]; save(map);
  }
  async function trim(cache) {
    var map = used(), names = Object.keys(map).sort(function (a, b) { return map[a][0] - map[b][0]; });
    var sum = names.reduce(function (s, k) { return s + map[k][1]; }, 0), gone = false;
    while (sum > api.ceiling && names.length > 1) { var k = names.shift(); sum -= map[k][1]; delete map[k]; gone = true; await cache.delete("/" + k); }
    if (gone) save(map);
  }
  global.SkyPacks = api;
})(typeof window !== "undefined" ? window : globalThis);
