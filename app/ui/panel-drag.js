/* SkyPanelDrag (SKY-135): a floating panel can be dragged by its title bar and stays where it was put.
   attach(panel, handle, {key, stage, enabled}) keeps the panel inside `stage`; where enabled() is false
   (phone bottom sheets) the panel is left exactly as its stylesheet draws it.
   Double click the title bar: default place. Arrow keys on a focused title bar move it 16 px.
   clamp() and parse() are pure: module.exports under node, window.SkyPanelDrag in the browser. */
(function (global) {
  "use strict";
  const START = 5, STEP = 16;
  const ARROWS = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] };

  function clamp(pos, size, bounds) {
    const fit = (v, len, max) => Math.round(Math.max(0, Math.min(v, max - len)));
    return { left: fit(pos.left, size.w, bounds.w), top: fit(pos.top, size.h, bounds.h) };
  }

  function parse(text) {
    try {
      const o = JSON.parse(text);
      return o && typeof o.left === "number" && typeof o.top === "number" ? { left: o.left, top: o.top } : null;
    } catch (e) { return null; }
  }

  const read = (k) => { try { return parse(global.localStorage.getItem(k)); } catch (e) { return null; } };
  const write = (k, v) => {
    try { if (v) global.localStorage.setItem(k, JSON.stringify(v)); else global.localStorage.removeItem(k); } catch (e) { /* storage off */ }
  };

  function attach(panel, handle, opts) {
    const handles = (Array.isArray(handle) ? handle : [handle]).filter(Boolean);
    if (!panel || !handles.length) return;
    const o = opts || {};
    const mainHandle = handles[0];
    const stage = o.stage || null;
    const enabled = o.enabled || (() => true);
    const isFixed = () => !!o.fixed || !stage || (global.getComputedStyle && global.getComputedStyle(panel).position === "fixed");
    const wide = () => (stage && stage.classList && stage.classList.contains("sk-wide")) || (global.innerWidth || 0) >= 900;
    const key = () => "skyward_panel_" + o.key + (wide() ? "_w" : "_n");
    let drag = null, moved = false;
    const shown = () => panel.offsetWidth > 0;
    const bounds = () => (isFixed() ? { w: global.innerWidth, h: global.innerHeight } : { w: stage.clientWidth, h: stage.clientHeight });
    const size = () => ({ w: panel.offsetWidth, h: panel.offsetHeight });
    const where = () => {
      if (isFixed()) {
        const r = panel.getBoundingClientRect();
        return { left: r.left, top: r.top };
      }
      return { left: panel.offsetLeft, top: panel.offsetTop };
    };

    function put(pos) {
      const p = clamp(pos, size(), bounds());
      Object.assign(panel.style, { left: p.left + "px", top: p.top + "px", right: "auto", bottom: "auto", margin: "0", transform: "none" });
      if (panel.dataset) panel.dataset.pdMoved = "1";
      return p;
    }
    function free() {
      for (const k of ["left", "top", "right", "bottom", "margin", "width", "maxHeight", "transform"]) panel.style[k] = "";
      if (panel.dataset) delete panel.dataset.pdMoved;
    }
    /* called when the panel opens and when the window changes: the default place, then the saved one */
    function place() {
      if (!shown()) return;
      free();
      const on = enabled();
      for (const h of handles) h.classList.toggle("pd-handle", on);
      panel.classList.toggle("pd-panel", on);
      if (on) mainHandle.tabIndex = 0; else mainHandle.removeAttribute("tabindex");
      if (!on) return;
      const b = bounds();
      const width = panel.offsetWidth;                       // left+right layouts would lose their width once moved
      const max = b.h - 8;
      const top0 = where().top;
      if (panel.offsetHeight > max - top0 && !read(key())) panel.style.maxHeight = Math.max(120, max - top0) + "px";
      const saved = read(key());
      if (!saved) return;
      panel.style.width = width + "px";
      if (panel.offsetHeight > max) panel.style.maxHeight = max + "px";
      put(saved);
    }
    function move(pos) {
      if (!panel.style.width) panel.style.width = panel.offsetWidth + "px";
      return put(pos);
    }

    for (const h of handles) {
      h.addEventListener("pointerdown", (e) => {
        moved = false;
        if (!enabled() || e.button > 0) return;
        const control = e.target.closest("button, a, input, select, textarea");
        if (control && !handles.includes(control)) return;
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: where(), handle: h };
        e.stopPropagation();
      });
      h.addEventListener("dblclick", (e) => {
        if (!enabled()) return;
        const control = e.target.closest("button, a, input, select, textarea");
        if (control && !handles.includes(control)) return;
        write(key(), null);
        place();
      });
    }
    // a fast pointer leaves the title bar before the drag starts, so moves are read from the window
    global.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!moved) {
        if (Math.hypot(dx, dy) < START) return;
        moved = true;
        try { (drag.handle || mainHandle).setPointerCapture(drag.id); } catch (err) { /* the pointer is gone */ }
        panel.classList.add("pd-dragging");
      }
      e.preventDefault();
      move({ left: drag.from.left + dx, top: drag.from.top + dy });
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      panel.classList.remove("pd-dragging");
      if (!moved) return;
      write(key(), where());
      // letting go outside the panel is still a click for the page: it must not close the panel or open a card
      const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      global.addEventListener("click", swallow, { capture: true, once: true });
      global.setTimeout(() => global.removeEventListener("click", swallow, { capture: true }), 0);
    };
    global.addEventListener("pointerup", end);
    global.addEventListener("pointercancel", end);
    mainHandle.addEventListener("keydown", (e) => {
      const d = ARROWS[e.key];
      if (!d || e.target !== mainHandle || !enabled()) return;
      e.preventDefault();
      e.stopPropagation();
      const from = where();
      write(key(), move({ left: from.left + d[0], top: from.top + d[1] }));
    });

    let wasShown = false;
    new global.MutationObserver(() => {
      const now = shown();
      if (now && !wasShown) place();
      wasShown = now;
    }).observe(panel, { attributes: true, attributeFilter: ["class", "hidden"] });
    const onResize = () => global.requestAnimationFrame(place);
    if (stage && global.ResizeObserver) new global.ResizeObserver(onResize).observe(stage);
    else global.addEventListener("resize", onResize);
    if (o.fixed && stage && global.ResizeObserver) global.addEventListener("resize", onResize);
    wasShown = shown();
    place();
  }

  const api = { clamp, parse, attach };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyPanelDrag = api;
})(typeof window !== "undefined" ? window : globalThis);
