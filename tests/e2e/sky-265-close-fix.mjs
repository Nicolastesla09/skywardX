// SKY-265: Real-browser Playwright verification that #detail-sheet and #craft-sheet close via ✕ click and Esc
// across untouched, drag-resized, expanded, and reloaded-with-saved-size states at 1366x768 and 384x677.
// Run: node tests/e2e/sky-265-close-fix.mjs
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("../../", import.meta.url)));
let playwrightPkg;
try {
  playwrightPkg = createRequire(import.meta.url)("playwright");
} catch {
  // Allow running from a git worktree sharing node_modules with sibling worktree
  playwrightPkg = createRequire("d:/2. Work/2. Project/270101-Skyward/skyward/skywardX-sky-253-254/package.json")("playwright");
}
const { chromium } = playwrightPkg;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".bin": "application/octet-stream",
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  const full = path.join(root, urlPath === "/" ? "index.html" : urlPath);
  if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404); res.end("not found"); return;
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(full).toLowerCase()] || "application/octet-stream" });
  fs.createReadStream(full).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const baseUrl = `http://127.0.0.1:${server.address().port}/index.html?debug=1`;

const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=angle", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-webgl", "--disable-dev-shm-usage"],
});

async function waitFrames(page, n = 6) {
  await page.evaluate(async (k) => {
    for (let i = 0; i < k; i++) await new Promise((r) => requestAnimationFrame(r));
  }, n);
}

async function dismissPopups(page) {
  await page.evaluate(() => {
    const g = document.getElementById("guide-offer"); if (g) g.hidden = true;
    const w = document.getElementById("wow-card"); if (w) w.remove();
  });
}

async function openSheet(page, sheetId) {
  if (sheetId === "detail-sheet") {
    await page.evaluate(() => {
      window.__skyDebug.openOrbit("Venus");
    });
    await waitFrames(page, 6);
    await dismissPopups(page);
    await page.evaluate(() => {
      const b = document.getElementById("orb-btn-info") || document.getElementById("rh-btn-info");
      if (b) b.click();
    });
  } else {
    await page.evaluate(() => {
      const ok = window.__skyDebug.regOpen("ISS") || window.__skyDebug.regOpen("JWST");
      if (!ok) {
        const list = window.__skyDebug.regSearch("ISS", { limit: 5 });
        if (list.length) window.__skyDebug.regOpen(list[0].id);
      }
    });
  }
  await waitFrames(page, 8);
  await dismissPopups(page);
}

async function closeByX(page, sheetId, closeSel) {
  const btn = page.locator(closeSel);
  await btn.waitFor({ state: "visible", timeout: 5000 });
  const box = await btn.boundingBox();
  assert.ok(box && box.width > 0 && box.height > 0, `${closeSel} has valid box`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await waitFrames(page, 6);
  const st = await page.evaluate((id) => {
    const el = document.getElementById(id);
    return { hidden: el.classList.contains("hidden"), ow: el.offsetWidth, oh: el.offsetHeight };
  }, sheetId);
  assert.equal(st.hidden, true, `${sheetId} should have .hidden after ✕ click`);
  assert.equal(st.ow, 0, `${sheetId} offsetWidth must be 0 after ✕ click (got ${st.ow})`);
}

async function closeByEsc(page, sheetId) {
  await page.keyboard.press("Escape");
  await waitFrames(page, 6);
  const st = await page.evaluate((id) => {
    const el = document.getElementById(id);
    return { hidden: el.classList.contains("hidden"), ow: el.offsetWidth, oh: el.offsetHeight };
  }, sheetId);
  assert.equal(st.hidden, true, `${sheetId} should have .hidden after Esc`);
  assert.equal(st.ow, 0, `${sheetId} offsetWidth must be 0 after Esc (got ${st.ow})`);
}

async function measureSheet(page, sheetId) {
  return page.evaluate((id) => {
    const el = document.getElementById(id);
    const r = el.getBoundingClientRect();
    return {
      ow: el.offsetWidth,
      oh: el.offsetHeight,
      w: Math.round(r.width),
      h: Math.round(r.height),
      sized: el.dataset.pdSized || "",
      expanded: el.classList.contains("pd-expanded"),
      hidden: el.classList.contains("hidden"),
    };
  }, sheetId);
}

const results = [];
try {
  for (const vp of [{ width: 1366, height: 768 }, { width: 384, height: 677 }]) {
    const isDesktop = vp.width >= 1024;
    const ctx = await browser.newContext({ viewport: vp });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      try {
        localStorage.setItem("skyward_onboarded_v1", "1");
        localStorage.setItem("sky_tour_done", "1");
        localStorage.setItem("skyward_wow_seen_v1", "1");
      } catch {}
    });
    await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(2200);
    await dismissPopups(page);

    for (const [sheetId, closeSel] of [
      ["detail-sheet", "#btn-close-detail"],
      ["craft-sheet", "#btn-close-craft"],
    ]) {
      const tag = `${vp.width}x${vp.height}:${sheetId}`;

      // 1. Untouched: close by X, reopen, close by Esc
      await openSheet(page, sheetId);
      const base = await measureSheet(page, sheetId);
      assert.ok(base.ow > 0, `${tag} untouched should open`);
      await closeByX(page, sheetId, closeSel);
      await openSheet(page, sheetId);
      await closeByEsc(page, sheetId);
      results.push(`${tag} untouched X+Esc OK (${base.w}x${base.h})`);

      // 2. Desktop drag-resized: drag SE handle, close by X, reopen (size preserved), close by Esc
      let saved = null;
      if (isDesktop) {
        await openSheet(page, sheetId);
        const handle = page.locator(`#${sheetId} .pd-resizer.pd-se`);
        const hb = await handle.boundingBox();
        assert.ok(hb, `${tag} should have SE resize handle on desktop`);
        await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
        await page.mouse.down();
        await page.mouse.move(hb.x + hb.width / 2 + 120, hb.y + hb.height / 2 + 50, { steps: 6 });
        await page.mouse.up();
        await waitFrames(page, 6);
        saved = await measureSheet(page, sheetId);
        assert.equal(saved.sized, "1", `${tag} should have data-pd-sized="1" after drag resize`);
        await closeByX(page, sheetId, closeSel);
        await openSheet(page, sheetId);
        const reopened = await measureSheet(page, sheetId);
        assert.ok(Math.abs(reopened.w - saved.w) <= 2 && Math.abs(reopened.h - saved.h) <= 2,
          `${tag} reopened size mismatch: got ${reopened.w}x${reopened.h}, expected ${saved.w}x${saved.h}`);
        await closeByEsc(page, sheetId);
        results.push(`${tag} resized X+Esc+reopen OK (${saved.w}x${saved.h})`);
      }

      // 3. Expanded: click expand button, close by X, reopen, close by Esc
      await openSheet(page, sheetId);
      const expBtn = page.locator(`#${sheetId} .pd-expand-btn`);
      const eb = await expBtn.boundingBox();
      assert.ok(eb, `${tag} should have .pd-expand-btn`);
      await page.mouse.click(eb.x + eb.width / 2, eb.y + eb.height / 2);
      await waitFrames(page, 6);
      const exp = await measureSheet(page, sheetId);
      assert.equal(exp.expanded, true, `${tag} should be .pd-expanded`);
      await closeByX(page, sheetId, closeSel);
      await openSheet(page, sheetId);
      const expReopen = await measureSheet(page, sheetId);
      assert.ok(expReopen.ow > 0, `${tag} reopen after expand close should succeed`);
      await closeByEsc(page, sheetId);
      results.push(`${tag} expanded X+Esc+reopen OK (${exp.w}x${exp.h})`);

      // 4. Reload page with saved size / expanded state in localStorage
      if (isDesktop && saved) {
        // Turn expand off first so reload restores the exact drag-resized rect
        await openSheet(page, sheetId);
        await page.locator(`#${sheetId} .pd-expand-btn`).click();
        await waitFrames(page, 4);
        await closeByX(page, sheetId, closeSel);
        await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForTimeout(2000);
        await dismissPopups(page);
        await openSheet(page, sheetId);
        const afterReload = await measureSheet(page, sheetId);
        assert.equal(afterReload.sized, "1", `${tag} reload should keep data-pd-sized="1"`);
        assert.ok(Math.abs(afterReload.w - saved.w) <= 2 && Math.abs(afterReload.h - saved.h) <= 2,
          `${tag} reload size mismatch: got ${afterReload.w}x${afterReload.h}, expected ${saved.w}x${saved.h}`);
        await closeByX(page, sheetId, closeSel);
        await openSheet(page, sheetId);
        await closeByEsc(page, sheetId);
        results.push(`${tag} reload-saved-size X+Esc OK (${afterReload.w}x${afterReload.h})`);
      } else {
        await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForTimeout(2000);
        await dismissPopups(page);
        await openSheet(page, sheetId);
        const afterReload = await measureSheet(page, sheetId);
        assert.ok(afterReload.ow > 0, `${tag} mobile reload should open sheet`);
        await closeByX(page, sheetId, closeSel);
        await openSheet(page, sheetId);
        await closeByEsc(page, sheetId);
        results.push(`${tag} reload X+Esc OK (${afterReload.w}x${afterReload.h})`);
      }
    }

    await ctx.close();
  }
  console.log("ALL SKY-265 BROWSER CHECKS PASSED:");
  for (const r of results) console.log("  ✔", r);
} finally {
  await browser.close();
  server.close();
}
