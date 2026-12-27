/* SkyMySkyReminders (SKY-211 C3): Local in-app astronomical event reminders and privacy-safe UTC .ics export.
   - Stored strictly on device under "skyward_mysky_reminders_v1" with in-memory fallback on quota/security errors.
   - Deduplicates by personId|eventId and supports cascade delete via deleteForPerson(personId).
   - Enforces SkyLicense.can("my_star_forecast") on locked events (> 7 days ahead and not free preview).
   - Minimal privacy-safe .ics: UTC DTSTART/DTEND, stable UID, generic astronomical SUMMARY, zero PII/location/coords.
   - Explicit honesty: in-app reminders when SkywardX is open — NO fake background push timers.
   Pure UMD: module.exports under Node, window.SkyMySkyReminders in the browser. */
(function (global) {
  "use strict";

  const STORE_KEY = "skyward_mysky_reminders_v1";
  const DAY = 86400000;
  const LEADS = [
    { label: "1h", ms: 3600e3 },
    { label: "1d", ms: DAY },
    { label: "3d", ms: 3 * DAY },
  ];

  let memoryFallback = [];
  let storageFailed = false;
  let modalEl = null;

  const isVi = (lang) => lang === "vi";
  const txt = (lang, vi, en) => (isVi(lang) ? vi : en);

  function canProForecast() {
    return !!(global.SkyLicense && global.SkyLicense.can && global.SkyLicense.can("my_star_forecast"));
  }

  function makeKey(personId, eventId) {
    return `${personId || "anon"}|${eventId || ""}`;
  }

  function readAll(storage) {
    const s = storage || (typeof localStorage !== "undefined" ? localStorage : null);
    if (!s || storageFailed) return memoryFallback.slice();
    try {
      const raw = s.getItem(STORE_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return memoryFallback.slice();
    }
  }

  function writeAll(items, storage) {
    memoryFallback = items.slice();
    const s = storage || (typeof localStorage !== "undefined" ? localStorage : null);
    if (!s) { storageFailed = true; return false; }
    try {
      s.setItem(STORE_KEY, JSON.stringify(items));
      storageFailed = false;
      return true;
    } catch (_) {
      // QuotaExceededError or private-browsing lock: keep safe in-memory fallback
      storageFailed = true;
      return false;
    }
  }

  function list(personId, storage) {
    const all = readAll(storage);
    if (!personId) return all;
    return all.filter((r) => r.personId === personId);
  }

  function upsert(args, storage) {
    args = args || {};
    const ev = args.event;
    if (!ev || !ev.id || !Number.isFinite(ev.at)) return { ok: false, reason: "invalid_event" };
    const nowMs = Number.isFinite(args.nowMs) ? args.nowMs : Date.now();
    const isFreePreview = !!args.isFreePreview;
    if (!isFreePreview && ev.at > nowMs + 7 * DAY && !canProForecast()) {
      return { ok: false, reason: "locked" };
    }
    const key = makeKey(args.personId, ev.id);
    const items = readAll(storage);
    const idx = items.findIndex((r) => r.key === key);
    const leadMs = Number.isFinite(args.leadMs) ? args.leadMs : DAY;
    const rec = {
      key,
      personId: args.personId || "anon",
      bodyId: args.bodyId || "Sun",
      eventId: ev.id,
      eventKind: ev.kind || "event",
      atMs: ev.at,
      leadMs,
      enabled: args.enabled !== false,
      label: `${args.bodyId || "Sky"} · ${ev.kind || "event"}`,
      updatedAt: nowMs,
    };
    if (idx >= 0) items[idx] = rec;
    else items.push(rec);
    const persisted = writeAll(items, storage);
    return { ok: true, item: rec, deduplicated: idx >= 0, persisted };
  }

  function toggle(key, storage) {
    const items = readAll(storage);
    const rec = items.find((r) => r.key === key);
    if (!rec) return false;
    rec.enabled = !rec.enabled;
    writeAll(items, storage);
    return rec.enabled;
  }

  function remove(key, storage) {
    const items = readAll(storage).filter((r) => r.key !== key);
    writeAll(items, storage);
    return items.length;
  }

  function deleteForPerson(personId, storage) {
    if (!personId) return 0;
    const items = readAll(storage);
    const kept = items.filter((r) => r.personId !== personId);
    const deleted = items.length - kept.length;
    writeAll(kept, storage);
    return deleted;
  }

  function checkDue(nowMs, storage) {
    const t = Number.isFinite(nowMs) ? nowMs : Date.now();
    return readAll(storage).filter((r) => r.enabled && Number.isFinite(r.atMs) && t >= r.atMs - (r.leadMs || 0) && t <= r.atMs + 3600e3);
  }

  function formatIcsUtc(ms) {
    const d = new Date(ms);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
  }

  /* Minimal privacy-safe .ics: UTC DTSTART/DTEND, stable UID, generic astronomical SUMMARY, zero PII/place/coords */
  function buildIcs(ev, bodyId, leadMs) {
    if (!ev || !ev.id || !Number.isFinite(ev.at)) return "";
    const safeBody = String(bodyId || "Sky").replace(/[^A-Za-z0-9_-]/g, "");
    const safeEvId = String(ev.id).replace(/[^A-Za-z0-9_.:-]/g, "");
    const kindLabel = ev.kind === "station" ? "Station" : ev.kind === "ingress" ? "Sign Ingress" : ev.kind === "conj" ? "Conjunction" : "Sky Event";
    const summary = `SkywardX: ${safeBody} ${kindLabel}`;
    const startStr = formatIcsUtc(ev.at);
    const endStr = formatIcsUtc(ev.at + 3600e3);
    const mins = Math.max(15, Math.round((Number.isFinite(leadMs) ? leadMs : DAY) / 60000));
    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//SkywardX//MySky//EN",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:skywardx-${safeBody}-${safeEvId}@skywardx.local`,
      `DTSTAMP:${startStr}`,
      `DTSTART:${startStr}`,
      `DTEND:${endStr}`,
      `SUMMARY:${summary}`,
      "DESCRIPTION:Astronomical model event calculated by SkywardX. No personal details stored.",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${summary}`,
      `TRIGGER:-PT${mins}M`,
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n") + "\r\n";
  }

  function downloadIcs(ev, bodyId, leadMs) {
    const ics = buildIcs(ev, bodyId, leadMs);
    if (!ics || typeof document === "undefined") return false;
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "skywardx-event.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 1000);
    return true;
  }

  function openOrToggle(ev, bodyId, personId, lang) {
    if (typeof document === "undefined") return null;
    lang = lang || "en";
    if (!modalEl) {
      modalEl = document.createElement("div");
      modalEl.id = "mysky-remind-modal";
      modalEl.className = "mysky-modal";
      modalEl.hidden = true;
      modalEl.setAttribute("role", "dialog");
      modalEl.setAttribute("aria-modal", "true");
      document.body.appendChild(modalEl);
    }
    let selectedLead = DAY;
    let statusMsg = "";

    const render = () => {
      modalEl.textContent = "";
      const card = document.createElement("div");
      card.className = "mysky-modal-card";

      const h = document.createElement("h3");
      h.style.cssText = "margin:0;font-size:17px;color:#dfbc72;font-weight:700";
      h.textContent = txt(lang, "🔔 Nhắc lịch trong app", "🔔 In-App Event Reminders");
      card.appendChild(h);

      const note = document.createElement("p");
      note.style.cssText = "margin:0;font-size:12px;color:#cbd2df;line-height:1.4";
      note.textContent = txt(lang,
        "Nhắc lịch chỉ hiển thị khi mở SkywardX (không giả lập push nền). Bạn có thể tải tệp .ics riêng tư UTC (không tên, không địa điểm).",
        "Reminders trigger inside SkywardX when open (no fake background push). Export a minimal UTC .ics file (zero name or location) for your calendar.");
      card.appendChild(note);

      if (ev && ev.id) {
        const leadRow = document.createElement("div");
        leadRow.className = "mysky-seg";
        LEADS.forEach((l) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "mysky-btn" + (selectedLead === l.ms ? " is-active" : "");
          b.textContent = l.label;
          b.addEventListener("click", () => { selectedLead = l.ms; render(); });
          leadRow.appendChild(b);
        });
        card.appendChild(leadRow);

        const acts = document.createElement("div");
        acts.className = "mysky-seg";
        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "mysky-btn is-gold";
        saveBtn.textContent = txt(lang, "Lưu nhắc lịch", "Save reminder");
        saveBtn.addEventListener("click", () => {
          const r = upsert({ personId, bodyId, event: ev, leadMs: selectedLead, isFreePreview: false });
          if (!r.ok && r.reason === "locked") {
            if (global.SkyMySkyOverlayHost && global.SkyMySkyOverlayHost.openPro) global.SkyMySkyOverlayHost.openPro();
            return;
          }
          statusMsg = r.deduplicated
            ? txt(lang, "Đã cập nhật nhắc lịch hiện có.", "Updated existing reminder.")
            : txt(lang, "Đã lưu nhắc lịch cục bộ.", "Saved local reminder.");
          render();
        });
        const icsBtn = document.createElement("button");
        icsBtn.type = "button";
        icsBtn.className = "mysky-btn";
        icsBtn.textContent = txt(lang, "⬇ Tải .ics (UTC)", "⬇ Download .ics (UTC)");
        icsBtn.addEventListener("click", () => {
          downloadIcs(ev, bodyId, selectedLead);
          statusMsg = txt(lang, "Đã xuất tệp lịch tối giản skywardx-event.ics.", "Exported minimal skywardx-event.ics.");
          render();
        });
        acts.appendChild(saveBtn);
        acts.appendChild(icsBtn);
        card.appendChild(acts);
      }

      if (statusMsg) {
        const sm = document.createElement("p");
        sm.style.cssText = "margin:0;font-size:12px;color:#6ee0b8";
        sm.textContent = statusMsg;
        card.appendChild(sm);
      }

      const saved = list();
      const listLbl = document.createElement("p");
      listLbl.className = "mysky-section-lbl";
      listLbl.textContent = txt(lang, `Đã lưu (${saved.length})`, `Saved (${saved.length})`);
      card.appendChild(listLbl);

      saved.forEach((r) => {
        const row = document.createElement("div");
        row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;border-radius:10px;border:1px solid rgba(244,240,232,0.14);font-size:12px";
        const info = document.createElement("span");
        info.textContent = `${r.label} · ${new Date(r.atMs).toISOString().slice(0, 10)}`;
        const ctl = document.createElement("div");
        ctl.style.cssText = "display:flex;gap:4px";
        const del = document.createElement("button");
        del.type = "button";
        del.className = "mysky-btn";
        del.textContent = "✕";
        del.setAttribute("aria-label", txt(lang, "Xóa", "Delete"));
        del.addEventListener("click", () => { remove(r.key); render(); });
        ctl.appendChild(del);
        row.appendChild(info);
        row.appendChild(ctl);
        card.appendChild(row);
      });

      const close = document.createElement("button");
      close.type = "button";
      close.className = "mysky-btn";
      close.textContent = txt(lang, "Đóng", "Close");
      close.addEventListener("click", () => { modalEl.hidden = true; });
      card.appendChild(close);
      modalEl.appendChild(card);
    };

    render();
    modalEl.hidden = false;
    return modalEl;
  }

  const api = {
    STORE_KEY,
    LEADS,
    list,
    upsert,
    toggle,
    remove,
    deleteForPerson,
    checkDue,
    buildIcs,
    downloadIcs,
    openOrToggle,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyMySkyReminders = api;
})(typeof window !== "undefined" ? window : globalThis);
