// SKY-249. Artwork is local and static. No text from a URL or catalogue becomes SVG markup.
(function (root) {
  "use strict";
  // Each drawing shares a 24-unit canvas. The second layer marks the moving or illuminated part.
  const drawings = {
    drop: ["M4 20h16M7 4v4m0 3v2m10-9v2m0 3v1", "M4.5 14 7 16.5 9.5 14M17 12a2.5 2.5 0 1 0 .01 0Z"],
    orbit: ["M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM8 10l3 1 1 3", "M5 14C-2 24 16 15 21 7M9 9c3-2.4 5-3.5 7-4M18 4l2-1 2 2-2 2Z"],
    hole: ["M5 14a7 7 0 0 1 13-5M19 11a7 7 0 0 1-12 6", "M2 15c4-4 6-1 8-5 2-4 6-3 7 0l5-1M2 15l6-1c4 3 11-1 14-5"],
    dyson: ["M5 18A9 9 0 1 1 20 8M4 8l5 2m6-6-1 3M5 18l3-3m12-7-4 2M9 20l1-3m5 0 2 3 4-5-3-1", "M8.5 12a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0ZM3.5 6.5 7 3"],
    worm: ["M3 4h18C10 8 10 16 21 20H3C14 16 14 8 3 4Z", "M6 8c4 1.6 8 1.6 12 0M6 16c4-1.6 8-1.6 12 0"],
    fast: ["M2 12h6M5 6l4 3m-4 9 4-3M12 3l1 4m-1 14 1-4M20 5l-2 3m2 11-2-3", "M12 12h10m-4-4 4 4-4 4"],
    ship: ["M7 15l-4 4 2 2 4-4M13 10l3-3a4.5 4.5 0 0 1 5-4l-3 3 1 2 3-2a5 5 0 0 1-6 5l-2 2", "M4 3l3 1 1 3 12 12-2 2L6 9 3 8 2 5Z"],
    voyage: ["M7 14C7 8 12 4 20 3c0 8-4 13-10 14ZM8 10H5l-3 5 5-1m7 2v3l-5 3 1-5", "M16 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM6 17l-3 3"],
    universe: ["M3 9a10 10 0 0 1 14-6M21 15a10 10 0 0 1-14 6M5 15a7 7 0 0 0 6 4M19 9a7 7 0 0 0-6-4", "M12 7l1.5 3.5L17 12l-3.5 1.5L12 17l-1.5-3.5L7 12l3.5-1.5Z"],
    sun: ["M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5", "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM10 10l1-1"],
    earth: ["M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM4 9l4 1 2 3-2 3 1 3M17 5l-2 4 4 1 2 3", "M5 6.5A9 9 0 0 1 14 3l-2 4-3 1-1-2Z"],
    collide: ["M2 9c4-6 13-7 12-2-1 4-10 6-9 2 1-2 4-2 4-2", "M22 15c-4 6-13 7-12 2 1-4 10-6 9-2-1 2-4 2-4 2"],
    star: ["M3 12c5-1 8-4 9-10 1 6 4 9 9 10-5 1-8 4-9 10-1-6-4-9-9-10Z", "M5 3v4M3 5h4m12 12v4m-2-2h4"],
    home: ["M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10", "M3 11l9-8 4 3.5"],
    full: ["M4 9V4h5m6 16h5v-5", "M15 4h5v5M4 15v5h5"],
    exit: ["M9 4v5H4m11 11v-5h5", "M15 4v5h5M4 15h5v5"],
    more: ["M3 7h3m4 0h11M3 17h11m4 0h3", "M10 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm8 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z"],
    life: ["M19 12a7 7 0 1 1-4-6.3M5 12l5 2 4-4 5 2", "M18 2l1.2 2.8L22 6l-2.8 1.2L18 10l-1.2-2.8L14 6l2.8-1.2Z"],
    pace: ["M3 17a10 10 0 1 1 18 0M6 11l1 1m5-5v2m5 3 1-1", "M12 17l4-5m-6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0"],
    jump: ["M3 6l6 6-6 6m7-12 6 6-6 6", "M17 4a8 9 0 0 1 0 16"]
  };
  function svg(id) {
    if (!Object.hasOwn(drawings, id)) return "";
    const [line, accent] = drawings[id];
    return '<svg class="sky-symbol" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="' +
      line + '"/><path class="symbol-accent" d="' + accent + '"/></svg>';
  }
  root.SkySymbols = { svg };
})(typeof window === "object" ? window : globalThis);
