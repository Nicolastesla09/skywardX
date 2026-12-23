/* SkySpinControl (SKY-122): the on-screen control that spins the globe slower, faster or holds it still.
   init(stage, onPress) -> {show(model)}: model is null to hide, or
   {lang, period, speed, paused, chip} - the two lines of text, the ⏸/▶ state and whether "back to real" is offered. */
(function () {
  "use strict";

  const TEXT = {
    vi: { group: "Tốc độ quay của thiên thể", slower: "Quay chậm lại", faster: "Quay nhanh hơn", stop: "dừng", go: "quay", stopA: "Cho đứng yên", goA: "Cho quay tiếp", chip: "minh hoạ • về tốc độ thật" },
    en: { group: "Spin speed of the globe", slower: "Spin slower", faster: "Spin faster", stop: "stop", go: "spin", stopA: "Hold it still", goA: "Spin again", chip: "illustrative • back to real speed" },
  };

  function init(stage, onPress) {
    const el = document.createElement("div");
    el.id = "spin-ctl"; el.setAttribute("role", "group"); el.hidden = true;
    el.innerHTML = '<p class="spc-info"><b class="spc-period"></b><span class="spc-speed"></span></p>' +
      '<button type="button" class="spc-chip" data-spin="real" hidden></button>' +
      '<div class="spc-row"><button type="button" data-spin="slower">−</button>' +
      '<button type="button" data-spin="toggle"><i></i><small></small></button>' +
      '<button type="button" data-spin="faster">+</button></div>';
    stage.appendChild(el);
    el.addEventListener("click", (e) => { const b = e.target.closest("[data-spin]"); if (b) onPress(b.dataset.spin); });
    ["pointerdown", "wheel", "touchstart"].forEach((n) => el.addEventListener(n, (e) => e.stopPropagation(), { passive: true }));
    const q = (s) => el.querySelector(s);
    let last = "";
    return {
      show(m) {
        if (!m) { if (!el.hidden) el.hidden = true; return; }
        el.hidden = false;
        const key = [m.lang, m.period, m.speed, m.paused, m.chip].join("|");
        if (key === last) return;
        last = key;
        const t = TEXT[m.lang === "en" ? "en" : "vi"];
        el.setAttribute("aria-label", t.group);
        q(".spc-period").textContent = m.period;
        q(".spc-speed").textContent = m.speed.replace(" • ", "\n");
        q(".spc-chip").textContent = t.chip;
        q(".spc-chip").hidden = !m.chip;
        q('[data-spin="slower"]').setAttribute("aria-label", t.slower);
        q('[data-spin="faster"]').setAttribute("aria-label", t.faster);
        const tg = q('[data-spin="toggle"]');
        tg.setAttribute("aria-label", m.paused ? t.goA : t.stopA);
        tg.setAttribute("aria-pressed", m.paused ? "true" : "false");
        tg.querySelector("i").textContent = m.paused ? "▶" : "⏸";
        tg.querySelector("small").textContent = m.paused ? t.go : t.stop;
      },
    };
  }
  window.SkySpinControl = { init };
})();
