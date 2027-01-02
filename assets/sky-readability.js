/* SKY-260: Geometric line SVG icons for primary floating sky quick chips (#btn-chip-tonight, #btn-chip-ar, #btn-chip-more).
   Zero emojis; preserves VI/EN text cleanly across language switches. */
(function (global) {
  "use strict";

  const CHIP_ICONS = {
    "btn-chip-tonight": '<svg class="sk-chip-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.1A8.5 8.5 0 1 1 9.9 3.5a6.8 6.8 0 0 0 10.6 10.6Z"/></svg>',
    "btn-chip-ar": '<svg class="sk-chip-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 8.5A2.5 2.5 0 0 1 7 6h2l1.2-2h3.6L15 6h2a2.5 2.5 0 0 1 2.5 2.5v8A2.5 2.5 0 0 1 17 19H7a2.5 2.5 0 0 1-2.5-2.5v-8Z"/><circle cx="12" cy="12.5" r="3.2"/></svg>',
    "btn-chip-more": '<svg class="sk-chip-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>',
  };

  const EMOJI_LEAD_RE = /^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\s]+/u;
  let observing = false;

  function applyChipIcon(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const svg = CHIP_ICONS[id];
    if (!svg) return;
    if (el.querySelector("svg.sk-chip-ic")) return;
    const label = (el.textContent || "").replace(EMOJI_LEAD_RE, "").trim();
    if (!label) return;
    const span = document.createElement("span");
    span.textContent = label;
    el.innerHTML = svg;
    el.appendChild(span);
  }

  function syncChipIcons() {
    for (const id of Object.keys(CHIP_ICONS)) applyChipIcon(id);
  }

  function init() {
    syncChipIcons();
    if (observing || typeof MutationObserver !== "function") return;
    const bar = document.getElementById("sky-quick-bar");
    if (!bar) return;
    observing = true;
    const mo = new MutationObserver(() => syncChipIcons());
    mo.observe(bar, { childList: true, subtree: true, characterData: true });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }

  const api = { CHIP_ICONS, syncChipIcons };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyReadability = api;
})(typeof window !== "undefined" ? window : globalThis);
