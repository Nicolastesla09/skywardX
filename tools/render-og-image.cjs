/* SKY-146: draws the 1200x630 link preview from the app's own dome rendering (sources: assets/og/CREDITS.md).
   Run by hand when the picture should change; needs Playwright:  node tools/render-og-image.cjs */
const path = require("path");
const { pathToFileURL } = require("url");
const { chromium } = require("playwright");

const root = path.join(__dirname, "..");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.clock.setFixedTime(Date.parse("2026-01-18T13:00:00Z"));   // new moon (no Moon picture in frame), Orion up in the east over HCMC
  await page.addInitScript(() => {
    localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1");
    localStorage.setItem("skyward_lang_v1", "en"); localStorage.setItem("skyward_immersive_v1", "1");
  });
  await page.goto(pathToFileURL(path.join(root, "index.html")).href + "?debug=1");
  await page.waitForFunction(() => window.__skyDebug && window.__skyDebug.catalogReady(), null, { timeout: 60000 });
  await page.waitForTimeout(2000);
  await page.evaluate(() => {
    window.__skyDebug.setDomeView(102, 52, 62);
    const stage = document.getElementById("sky-stage");
    // only the sky stays: no panels, buttons or app chrome
    const css = document.createElement("style");
    css.textContent = "#sky-stage{position:fixed!important;inset:0!important;z-index:9999!important;width:1200px!important;height:630px!important}" +
      "#sky-stage *:not(canvas):not(:has(canvas)){display:none!important}";
    document.head.appendChild(css);
    window.dispatchEvent(new Event("resize"));
    const band = document.createElement("div");
    band.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:10000;padding:90px 56px 40px;background:linear-gradient(rgba(7,9,15,0),rgba(7,9,15,.94) 62%);font-family:'Be Vietnam Pro',sans-serif;color:#F4F0E8;display:flex;gap:28px;align-items:flex-end";
    band.innerHTML = "<img src='./assets/icons/icon-192.png' width='112' height='112' style='border-radius:24px'><div><div style='font:700 64px Cinzel,serif;color:#DFBC72;line-height:1.1'>SkywardX</div><div style='font-size:30px;font-weight:600'>Live star map · Bản đồ sao trực tiếp</div></div>";
    stage.ownerDocument.body.appendChild(band);
  });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: path.join(root, "assets", "og", "skywardx-og.jpg"), type: "jpeg", quality: 86 });
  await browser.close();
})();
