/* SkyCard (SKY-118): the small card of something tapped on the sky (#sky-hit-card): a name, a few lines, maybe a
   source link and up to two buttons. Text is written with textContent only. window.SkyCard in the browser. */
(function (global) {
  "use strict";
  let cur = "";
  const el = () => document.getElementById("sky-hit-card");
  const isOpen = () => { const c = el(); return !!c && !c.hidden; };
  function hide() { const c = el(); if (c) c.hidden = true; cur = ""; }
  function make(tag, cls, text) { const n = document.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; }
  /* o = {key, title, lines:[], actions:[{id, label, primary, run}], closeLabel} */
  function show(o) {
    const c = el(); if (!c) return;
    cur = o.key;
    c.textContent = "";
    const head = make("div", "shc-head");
    head.appendChild(make("b", "shc-title", o.title));
    const x = make("button", "shc-x", "✕"); x.type = "button"; x.setAttribute("aria-label", o.closeLabel || "Close"); x.addEventListener("click", hide);
    head.appendChild(x);
    c.appendChild(head);
    (o.lines || []).filter(Boolean).forEach((t) => c.appendChild(make("p", "shc-line", t)));
    if (o.link) {   // SKY-123: a source the reader can open
      const a = make("a", "shc-link", o.link.label); a.href = o.link.href; a.target = "_blank"; a.rel = "noopener";
      c.appendChild(a);
    }
    if (o.actions && o.actions.length) {
      const row = make("div", "shc-acts");
      o.actions.slice(0, 2).forEach((a) => {
        const b = make("button", "shc-btn" + (a.primary ? " shc-primary" : ""), a.label); b.type = "button"; b.dataset.act = a.id;
        b.addEventListener("click", () => { hide(); a.run(); });
        row.appendChild(b);
      });
      c.appendChild(row);
    }
    c.setAttribute("aria-label", o.title);
    c.hidden = false;
  }
  global.SkyCard = { show, hide, isOpen, key: () => cur };
})(window);
