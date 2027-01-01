/* SkyPanelDrag (SKY-135, SKY-258): floating panels can be dragged by their title bar and,
   when opts.resizable is true, resized from all 4 edges and 4 corners on desktop plus toggled
   between normal and fullscreen on both desktop and mobile.
   Double click the title bar: default place and size. Arrow keys on a focused title bar move
   it 16 px; arrow keys on a focused resize handle resize by 16 px (Shift: 48 px).
   clamp(), parse(), clampRect(), parseRect(), resizeFromEdge() are pure for Node tests. */
(function (global) {
  "use strict";
  const START = 5, STEP = 16, BIG_STEP = 48;
  const DEF_MIN_W = 320, DEF_MIN_H = 240;
  const ARROWS = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] };
  const EDGES = [
    ["n",  "ns-resize"],
    ["s",  "ns-resize"],
    ["e",  "ew-resize"],
    ["w",  "ew-resize"],
    ["ne", "nesw-resize"],
    ["nw", "nwse-resize"],
    ["se", "nwse-resize"],
    ["sw", "nesw-resize"],
  ];

  const LABELS = {
    vi: {
      expand: "Phóng to",
      restore: "Thu nhỏ",
      resize: {
        n: "Kéo cạnh trên để đổi chiều cao",
        s: "Kéo cạnh dưới để đổi chiều cao",
        e: "Kéo cạnh phải để đổi chiều rộng",
        w: "Kéo cạnh trái để đổi chiều rộng",
        ne: "Kéo góc trên phải để đổi kích thước",
        nw: "Kéo góc trên trái để đổi kích thước",
        se: "Kéo góc dưới phải để đổi kích thước",
        sw: "Kéo góc dưới trái để đổi kích thước",
      },
    },
    en: {
      expand: "Expand panel",
      restore: "Restore size",
      resize: {
        n: "Drag top edge to resize height",
        s: "Drag bottom edge to resize height",
        e: "Drag right edge to resize width",
        w: "Drag left edge to resize width",
        ne: "Drag top-right corner to resize",
        nw: "Drag top-left corner to resize",
        se: "Drag bottom-right corner to resize",
        sw: "Drag bottom-left corner to resize",
      },
    },
  };

  const lang = () => {
    try { return (global.document && global.document.documentElement.lang === "en") ? "en" : "vi"; }
    catch (_) { return "vi"; }
  };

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

  function clampRect(rect, bounds, minW = DEF_MIN_W, minH = DEF_MIN_H) {
    const maxW = Math.max(1, Math.floor(bounds.w));
    const maxH = Math.max(1, Math.floor(bounds.h));
    const effMinW = Math.min(minW, maxW);
    const effMinH = Math.min(minH, maxH);
    const w = Math.round(Math.max(effMinW, Math.min(rect.width, maxW)));
    const h = Math.round(Math.max(effMinH, Math.min(rect.height, maxH)));
    const left = Math.round(Math.max(0, Math.min(rect.left, maxW - w)));
    const top = Math.round(Math.max(0, Math.min(rect.top, maxH - h)));
    return { left, top, width: w, height: h };
  }

  function parseRect(text) {
    try {
      const o = JSON.parse(text);
      if (!o || typeof o.left !== "number" || typeof o.top !== "number" ||
          typeof o.width !== "number" || typeof o.height !== "number") return null;
      if (![o.left, o.top, o.width, o.height].every(Number.isFinite) || o.width <= 0 || o.height <= 0) return null;
      return { left: o.left, top: o.top, width: o.width, height: o.height };
    } catch (e) { return null; }
  }

  function resizeFromEdge(startRect, edge, dx, dy, bounds, minW = DEF_MIN_W, minH = DEF_MIN_H) {
    const maxW = Math.max(1, Math.floor(bounds.w));
    const maxH = Math.max(1, Math.floor(bounds.h));
    const effMinW = Math.min(minW, maxW);
    const effMinH = Math.min(minH, maxH);
    let left = startRect.left;
    let top = startRect.top;
    let right = startRect.left + startRect.width;
    let bottom = startRect.top + startRect.height;

    if (edge.includes("w")) {
      left = Math.max(0, Math.min(startRect.left + dx, right - effMinW));
    }
    if (edge.includes("e")) {
      right = Math.min(maxW, Math.max(startRect.left + startRect.width + dx, left + effMinW));
    }
    if (edge.includes("n")) {
      top = Math.max(0, Math.min(startRect.top + dy, bottom - effMinH));
    }
    if (edge.includes("s")) {
      bottom = Math.min(maxH, Math.max(startRect.top + startRect.height + dy, top + effMinH));
    }
    return {
      left: Math.round(left),
      top: Math.round(top),
      width: Math.round(right - left),
      height: Math.round(bottom - top),
    };
  }

  const read = (k) => { try { return parse(global.localStorage.getItem(k)); } catch (e) { return null; } };
  const readRect = (k) => { try { return parseRect(global.localStorage.getItem(k)); } catch (e) { return null; } };
  const readFlag = (k) => { try { return global.localStorage.getItem(k) === "1"; } catch (e) { return false; } };
  const write = (k, v) => {
    try { if (v) global.localStorage.setItem(k, JSON.stringify(v)); else global.localStorage.removeItem(k); } catch (e) { /* storage off */ }
  };
  const writeFlag = (k, on) => {
    try { if (on) global.localStorage.setItem(k, "1"); else global.localStorage.removeItem(k); } catch (e) { /* storage off */ }
  };

  const EXPAND_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
  const RESTORE_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';

  function attach(panel, handle, opts) {
    const handles = (Array.isArray(handle) ? handle : [handle]).filter(Boolean);
    if (!panel || !handles.length) return;
    const o = opts || {};
    const mainHandle = handles[0];
    const stage = o.stage || null;
    const enabled = o.enabled || (() => true);
    const resizable = !!o.resizable;
    const minW = o.minW || DEF_MIN_W;
    const minH = o.minH || DEF_MIN_H;
    const isFixed = () => !!o.fixed || !stage || (global.getComputedStyle && global.getComputedStyle(panel).position === "fixed");
    const wide = () => (stage && stage.classList && stage.classList.contains("sk-wide")) || (global.innerWidth || 0) >= 900;
    const key = () => "skyward_panel_" + o.key + (wide() ? "_w" : "_n");
    const rectKey = () => "skyward_panel_rect_" + o.key + (wide() ? "_w" : "_n");
    const expKey = () => "skyward_panel_exp_" + o.key + (wide() ? "_w" : "_n");
    let drag = null, resize = null, moved = false;
    let expandBtn = null;
    const resizerEls = [];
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
    const currentRect = () => {
      const p = where();
      const s = size();
      return { left: p.left, top: p.top, width: s.w, height: s.h };
    };
    const isExpanded = () => panel.classList.contains("pd-expanded");

    function put(pos) {
      const p = clamp(pos, size(), bounds());
      Object.assign(panel.style, { left: p.left + "px", top: p.top + "px", right: "auto", bottom: "auto", margin: "0", transform: "none" });
      if (panel.dataset) panel.dataset.pdMoved = "1";
      return p;
    }
    function putRect(rect) {
      const r = clampRect(rect, bounds(), minW, minH);
      Object.assign(panel.style, {
        left: r.left + "px",
        top: r.top + "px",
        right: "auto",
        bottom: "auto",
        margin: "0",
        transform: "none",
        width: r.width + "px",
        height: r.height + "px",
        maxWidth: "none",
        maxHeight: "none",
      });
      if (panel.dataset) {
        panel.dataset.pdMoved = "1";
        panel.dataset.pdSized = "1";
        if (panel.dataset.snap && panel.dataset.snap !== "full") panel.dataset.snap = "full";
      }
      return r;
    }
    function free() {
      for (const k of ["left", "top", "right", "bottom", "margin", "width", "height", "maxWidth", "maxHeight", "transform"]) panel.style[k] = "";
      if (panel.dataset) {
        delete panel.dataset.pdMoved;
        delete panel.dataset.pdSized;
      }
      panel.classList.remove("pd-expanded");
    }
    function syncExpandBtn() {
      if (!expandBtn) return;
      const L = LABELS[lang()];
      const exp = isExpanded();
      expandBtn.innerHTML = exp ? RESTORE_SVG : EXPAND_SVG;
      expandBtn.setAttribute("aria-pressed", String(exp));
      expandBtn.setAttribute("aria-label", exp ? L.restore : L.expand);
      expandBtn.title = exp ? L.restore : L.expand;
      const R = L.resize;
      for (const { el, edge } of resizerEls) {
        el.setAttribute("aria-label", R[edge]);
        el.title = R[edge];
      }
    }
    function applyExpanded(on) {
      panel.classList.toggle("pd-expanded", !!on);
      if (on) {
        for (const k of ["left", "top", "right", "bottom", "margin", "width", "height", "maxWidth", "maxHeight", "transform"]) panel.style[k] = "";
        if (panel.dataset) {
          delete panel.dataset.pdMoved;
          delete panel.dataset.pdSized;
          if (panel.dataset.snap && panel.dataset.snap !== "full") panel.dataset.snap = "full";
        }
        panel.style.transform = "none";
        const b = bounds();
        if (enabled()) {
          Object.assign(panel.style, {
            left: "8px",
            top: "8px",
            right: "8px",
            bottom: "8px",
            width: Math.max(minW, b.w - 16) + "px",
            height: Math.max(minH, b.h - 16) + "px",
            maxWidth: "none",
            maxHeight: "none",
            margin: "0",
            transform: "none",
          });
        }
      }
      syncExpandBtn();
    }

    /* Setup resize handles & expand button once if opts.resizable */
    if (resizable && global.document) {
      panel.classList.add("pd-resizable");
      // Place expand/restore toggle immediately before the close button inside .sk-head
      const head = panel.querySelector(".sk-head");
      const closeBtn = head && (head.querySelector("[id^='btn-close-']") || head.lastElementChild);
      if (head && !head.querySelector(".pd-expand-btn")) {
        expandBtn = global.document.createElement("button");
        expandBtn.type = "button";
        expandBtn.className = "pd-expand-btn shrink-0";
        expandBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const next = !isExpanded();
          writeFlag(expKey(), next);
          if (next) {
            applyExpanded(true);
          } else {
            panel.classList.remove("pd-expanded");
            place();
          }
          syncExpandBtn();
        });
        head.insertBefore(expandBtn, closeBtn || null);
      }
      for (const [edge, cursor] of EDGES) {
        const el = global.document.createElement("div");
        el.className = "pd-resizer pd-" + edge;
        el.dataset.pdEdge = edge;
        el.style.cursor = cursor;
        el.tabIndex = 0;
        el.setAttribute("role", "separator");
        el.addEventListener("pointerdown", (e) => {
          if (!enabled() || isExpanded() || e.button > 0) return;
          e.preventDefault();
          e.stopPropagation();
          resize = { id: e.pointerId, edge, x: e.clientX, y: e.clientY, start: currentRect(), el };
          try { el.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
          panel.classList.add("pd-resizing");
        });
        el.addEventListener("keydown", (e) => {
          if (!enabled() || isExpanded()) return;
          const step = e.shiftKey ? BIG_STEP : STEP;
          let dx = 0, dy = 0;
          if (e.key === "ArrowLeft") dx = -step;
          else if (e.key === "ArrowRight") dx = step;
          else if (e.key === "ArrowUp") dy = -step;
          else if (e.key === "ArrowDown") dy = step;
          else return;
          e.preventDefault();
          e.stopPropagation();
          const next = resizeFromEdge(currentRect(), edge, dx, dy, bounds(), minW, minH);
          const applied = putRect(next);
          write(rectKey(), applied);
          write(key(), { left: applied.left, top: applied.top });
        });
        panel.appendChild(el);
        resizerEls.push({ el, edge });
      }
      syncExpandBtn();
      if (global.MutationObserver && global.document.documentElement) {
        new global.MutationObserver(syncExpandBtn).observe(global.document.documentElement, { attributes: true, attributeFilter: ["lang"] });
      }
    }

    /* called when the panel opens and when the window changes: the default place, then the saved one */
    function place() {
      if (!shown()) return;
      free();
      const on = enabled();
      for (const h of handles) h.classList.toggle("pd-handle", on);
      panel.classList.toggle("pd-panel", on);
      if (on) mainHandle.tabIndex = 0; else mainHandle.removeAttribute("tabindex");
      for (const { el } of resizerEls) {
        el.hidden = !on;
        if (on) el.tabIndex = 0; else el.removeAttribute("tabindex");
      }
      if (resizable && readFlag(expKey())) {
        applyExpanded(true);
        return;
      }
      syncExpandBtn();
      if (!on) return;
      const b = bounds();
      const width = panel.offsetWidth;
      const max = b.h - 8;
      const top0 = where().top;
      if (resizable) {
        const savedRect = readRect(rectKey());
        if (savedRect) {
          putRect(savedRect);
          return;
        }
      }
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
        if (!enabled() || isExpanded() || e.button > 0) return;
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
        if (resizable) {
          write(rectKey(), null);
          writeFlag(expKey(), false);
        }
        place();
      });
    }
    global.addEventListener("pointermove", (e) => {
      if (resize && e.pointerId === resize.id) {
        e.preventDefault();
        const next = resizeFromEdge(resize.start, resize.edge, e.clientX - resize.x, e.clientY - resize.y, bounds(), minW, minH);
        putRect(next);
        return;
      }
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
      if (resize && e.pointerId === resize.id) {
        const applied = clampRect(currentRect(), bounds(), minW, minH);
        resize = null;
        panel.classList.remove("pd-resizing");
        write(rectKey(), applied);
        write(key(), { left: applied.left, top: applied.top });
        const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
        global.addEventListener("click", swallow, { capture: true, once: true });
        global.setTimeout(() => global.removeEventListener("click", swallow, { capture: true }), 0);
        return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      panel.classList.remove("pd-dragging");
      if (!moved) return;
      const p = where();
      write(key(), p);
      if (resizable && panel.dataset && panel.dataset.pdSized === "1") {
        write(rectKey(), currentRect());
      }
      const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      global.addEventListener("click", swallow, { capture: true, once: true });
      global.setTimeout(() => global.removeEventListener("click", swallow, { capture: true }), 0);
    };
    global.addEventListener("pointerup", end);
    global.addEventListener("pointercancel", end);
    mainHandle.addEventListener("keydown", (e) => {
      const d = ARROWS[e.key];
      if (!d || e.target !== mainHandle || !enabled() || isExpanded()) return;
      e.preventDefault();
      e.stopPropagation();
      const from = where();
      const p = move({ left: from.left + d[0], top: from.top + d[1] });
      write(key(), p);
      if (resizable && panel.dataset && panel.dataset.pdSized === "1") {
        write(rectKey(), currentRect());
      }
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

  const api = { clamp, parse, clampRect, parseRect, resizeFromEdge, attach };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyPanelDrag = api;
})(typeof window !== "undefined" ? window : globalThis);
