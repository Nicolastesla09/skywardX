/* SKY-145: a link that opens the same object, UTC time and view in any browser.
   SKY-246: system maps also carry the level and a virtual orbit camera relative to the selected body.
   Never a position, a place name, profile or birth data, or a token; anything else in the address is ignored. */
(function () {
  "use strict";
  const MODES = ["globe3d", "dome2d", "cockpit3d", "orbit3d", "system3d"];
  const KEYS = ["obj", "t", "view", "lv", "cam"];
  const LEVELS = ["earth", "solar", "neigh", "galaxy", "local", "lani", "universe"];
  const MAP_ID = /^(?:G|moon|sw|XH):[\p{L}\p{N} _.'+()/\-]{1,80}$/u;
  const MIN_MS = Date.UTC(1900, 0, 1), MAX_MS = Date.UTC(2100, 11, 31, 23, 59);
  const ID_RE = /^[\p{L}\p{N} _.'+()-]{1,64}$/u;   // shape only; the caller's catalog is the allowlist
  const T_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/;
  const initialSearch = typeof location === "object" ? location.search : "";   // before anything rewrites the address

  function okTime(ms) { return Number.isFinite(ms) && ms >= MIN_MS && ms <= MAX_MS; }
  function isoMinute(ms) { return new Date(ms).toISOString().slice(0, 16) + "Z"; }

  /* the public address of the app, or "" when none is known (then there is no link to give) */
  function siteBase(win) {
    const set = win.SkySite && win.SkySite.origin;
    if (set) return /^https:\/\/[^/?#]+\/?$/.test(set) ? set.replace(/\/$/, "") + "/" : "";
    const l = win.location;
    if (!l || l.protocol !== "https:" || /^(localhost|127(\.\d+){3}|\[::1\])$|\.localhost$/.test(l.hostname)) return "";
    return l.origin + l.pathname.replace(/[^/]*\.html$/, "").replace(/\/?$/, "/");
  }

  function validCamera(c) {
    return Array.isArray(c) && c.length === 3 && c.every(Number.isFinite) &&
      c[0] >= 0 && c[0] <= 360 && Math.abs(c[1]) <= 90 && c[2] > 0 && c[2] <= 1e7;
  }

  // Read only the virtual map camera. Never infer these angles from the observer or the device.
  function mapView(s) {
    const focus = s.level === "solar" && s.focusId !== "Sun" ? s.focusId : "";
    const id = s.uniSel ? (s.uniSel.you ? "" : s.uniSel.id) : s.selectedId || focus;
    const lon = ((s.camLon % 360) + 360) % 360;
    return { id, level: s.level, camera: [lon, s.camLat, s.dist] };
  }

  // Resolve only real catalogue entries. Loading a catalogue must never turn a URL string into a card.
  function mapItem(win, level, id) {
    const cm = win.SkyCosmicMap;
    if (!cm || !id || !LEVELS.includes(level)) return null;
    if (level === "solar") {
      if (id.startsWith("moon:")) {
        const moon = win.SkyMoons?.byId(id.slice(5));
        return moon ? { moon } : null;
      }
      if (id.startsWith("sw:")) {
        const world = win.SkySmallWorlds?.find(id.slice(3));
        return world?.id === id ? { world } : null;
      }
      return null;
    }
    if (id.startsWith("XH:") && (level === "neigh" || level === "galaxy")) {
      const x = win.SkyExo;
      const host = x?.store()?.hosts.find(h => "XH:" + x.idOf(h.name) === id);
      if (!host || !(host.pc > 0) || (level === "neigh" && x.distLy(host) > 22)) return null;
      return { card: win.SkyExoView.uniHost(host) };
    }
    let item = cm.levelItems(level).find(o => o.id === id && !o.you && o.kind !== "ring");
    if (!item && (level === "local" || level === "lani" || level === "universe")) {
      const galaxy = cm.findGalaxy(id)?.item;
      if (galaxy?.id === id) item = galaxy;
    }
    return item ? { card: item } : null;
  }

  function mapLevel(mode, level) {
    return mode === "system3d" && LEVELS.includes(level) ? level : "";
  }
  function validId(id, level) { return id && (ID_RE.test(id) || (level && MAP_ID.test(id))); }

  /* o: {base, id, ms, mode, level?, camera?, knownId(id)} → URL, or "" without a base */
  function build(o) {
    if (!o.base) return "";
    const q = new URLSearchParams();
    const level = mapLevel(o.mode, o.level);
    if (validId(o.id, level) && o.knownId(o.id)) q.set("obj", o.id);
    if (okTime(o.ms)) q.set("t", isoMinute(o.ms));
    if (MODES.includes(o.mode)) q.set("view", o.mode);
    if (level) {
      q.set("lv", level);
      if (validCamera(o.camera)) {
        const cam = o.camera.map((x, i) => Number(x.toFixed(i === 2 ? 6 : 3)));
        if (validCamera(cam)) q.set("cam", cam.join(","));
      }
    }
    const s = q.toString().replace(/%3A/g, ":");
    return s ? o.base + "?" + s : o.base;
  }

  /* → {id?, ms?, mode?, level?, camera?} or null when the address holds nothing usable */
  function parse(search, knownId) {
    const q = new URLSearchParams(search), out = {};
    const id = q.get("obj"), t = q.get("t"), view = q.get("view");
    const level = mapLevel(view, q.get("lv"));
    if (level) {
      out.level = level;
      const raw = q.get("cam");
      if (raw && raw.length <= 60 && /^-?\d+(?:\.\d+)?(?:,-?\d+(?:\.\d+)?){2}$/.test(raw)) {
        const camera = raw.split(",").map(Number);
        if (validCamera(camera)) out.camera = camera;
      }
    }
    if (validId(id, level) && knownId(id)) out.id = id;
    if (t && T_RE.test(t)) {
      const ms = Date.parse(t);
      if (okTime(ms) && isoMinute(ms) === t) out.ms = ms;   // rejects 2026-02-31
    }
    if (MODES.includes(view)) out.mode = view;
    return Object.keys(out).length ? out : null;
  }

  /* the address without our share keys, so a reload does not send the user back to an old time */
  function strip(href) {
    const u = new URL(href);
    KEYS.forEach((k) => u.searchParams.delete(k));
    return u.pathname + u.search + u.hash;
  }

  const api = { MODES, initialSearch, siteBase, mapView, mapItem, build, parse, strip, isoMinute };
  if (typeof window === "object") window.SkyShareLink = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})();
