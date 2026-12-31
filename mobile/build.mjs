import { build } from "esbuild";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { APP_KEEPS, includeAsset, resolveProfile } from "../tools/build-profile.mjs";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const profile = resolveProfile(process.env);
function publicKey(name, prefix) {
  const value = process.env[name] || "";
  if (value && !new RegExp("^" + prefix + "_[a-zA-Z0-9]+$").test(value)) {
    throw Error("Use a RevenueCat public SDK key for " + name);
  }
  return JSON.stringify(value);
}
function originEnv(name) {
  const value = (process.env[name] || "").trim().replace(/\/+$/, "");
  if (value && (!value.startsWith("https://") || new URL(value).origin !== value)) {
    throw Error(name + " must be an HTTPS origin without a trailing slash");
  }
  return JSON.stringify(value);
}
// SKY-140b: the public website the app streams recorded stories and news from (not the API origin).
const PRODUCTION_SITE = "https://skywardx.pages.dev";
const SITE = JSON.parse(originEnv("PUBLIC_SITE_ORIGIN")) || PRODUCTION_SITE;
if (!(process.env.PUBLIC_SITE_ORIGIN || "").trim()) console.warn("PUBLIC_SITE_ORIGIN is not set: using " + PRODUCTION_SITE);
if (!(process.env.SKYWARD_API_ORIGIN || "").trim()) console.warn("SKYWARD_API_ORIGIN is not set: sign-in and feedback are unavailable in this build");
// Start empty so archived assets/pages from earlier builds never linger in mobile/www.
rmSync("www", { recursive: true, force: true });
mkdirSync("www", { recursive: true });
// SKY-115: about 60 MB of recorded stories stay on the site and are streamed; the phone app keeps only their list
const STORY_AUDIO = SITE + "/assets/audio/stories/";
// SKY-132: the large -l photographs stay on the site too; the app keeps -s, -m and the point samples
const DSO_LARGE = SITE + "/assets/dso/";
cpSync("../assets", "www/assets", {
  recursive: true,
  filter: (src) => includeAsset(src, profile, { isMobile: true }),
});
cpSync("../app", "www/app", { recursive: true });
// The app page runs on https://localhost, so both addresses must be written into the bundle.
function replaceIn(file, from, to) {
  const text = readFileSync(file, "utf8");
  if (!text.includes(from)) throw Error(`${file}: cannot find ${from}`);
  writeFileSync(file, text.replace(from, to));
}
replaceIn("www/app/core/site-config.js", 'var BUILD = "";', `var BUILD = ${JSON.stringify(SITE)};`);
// SKY-239: the films', the workshop's and the voices' files stay on the site; the store is told what is inside
replaceIn("www/app/core/packs.js", "var APP = null;", `var APP = ${JSON.stringify(APP_KEEPS)};`);
cpSync("../feedback.html", "www/feedback.html");
replaceIn("www/feedback.html", "<!-- native-api -->", `<script>window.SKYWARD_API_BASE = ${originEnv("SKYWARD_API_ORIGIN")};</script>`);
if (profile === "full") {
  writeFileSync("www/explore.html", readFileSync("../explore.html", "utf8").replace("viewport-fit=cover", "viewport-fit=contain"));
  writeFileSync("www/journey.html", readFileSync("../journey.html", "utf8").replace("viewport-fit=cover", "viewport-fit=contain"));
}
writeFileSync("www/starflight.html", readFileSync("../starflight.html", "utf8").replace("viewport-fit=cover", "viewport-fit=contain"));
replaceIn("www/starflight.html", "<!-- native-api -->", `<script>window.SKYWARD_API_BASE = ${originEnv("SKYWARD_API_ORIGIN")};</script>`);
writeFileSync("www/films.html", readFileSync("../films.html", "utf8").replace("viewport-fit=cover", "viewport-fit=contain"));
// SKY-226: without explore.html in the app, the films do not offer it
if (profile !== "full") replaceIn("www/films.html", 'data-explore="1"', 'data-explore="0"');
writeFileSync("www/lab.html", readFileSync("../lab.html", "utf8").replace("viewport-fit=cover", "viewport-fit=contain"));
writeFileSync("www/nebula.html", readFileSync("../nebula.html", "utf8").replace("viewport-fit=cover", "viewport-fit=contain"));
cpSync("mobile.css", "www/mobile.css");
const html = readFileSync("../index.html", "utf8")
  .replace(/<dialog id="pricing-modal"[\s\S]*?<\/dialog>/, readFileSync("paywall.html", "utf8"))
  .replace(/<a id="check-update"[^>]*>[^<]*<\/a>/, "")
  .replace(/<link [^>]*(?:fonts\.googleapis|fonts\.gstatic|manifest\.json)[^>]*>/g, "")
  .replace("viewport-fit=cover", "viewport-fit=contain")
  .replace('const STORY_AUDIO_BASE = "./assets/audio/stories/";', `const STORY_AUDIO_BASE = "${STORY_AUDIO}";`)
  .replace('const DSO_REMOTE_BASE = "./assets/dso/";', `const DSO_REMOTE_BASE = "${DSO_LARGE}";`)
  .replace("</head>", '<link rel="stylesheet" href="./mobile.css"></head>')
  .replace('  <script src="./assets/account.js"></script>', "")
  .replace('<script src="./assets/license-client.js">', '<script src="./assets/account.js"></script><script src="./assets/license-client.js">');
if (html.split('src="./assets/account.js"').length !== 2 || html.includes('id="pr-checkout"') || !html.includes('id="native-buy"')) throw Error("Could not isolate mobile checkout");
if (!html.includes(`STORY_AUDIO_BASE = "${STORY_AUDIO}"`)) throw Error("Could not point the story audio at the site");
if (!html.includes(`DSO_REMOTE_BASE = "${DSO_LARGE}"`)) throw Error("Could not point the large photographs at the site");
writeFileSync("www/index.html", html);
await build({
  entryPoints: ["app.mjs"], bundle: true, outfile: "www/assets/account.js",
  format: "iife", target: ["chrome100", "safari16"], minify: true,
  define: {
    REVENUECAT_ANDROID_PUBLIC_KEY: publicKey("RC_ANDROID_PUBLIC_KEY", "goog"),
    REVENUECAT_IOS_PUBLIC_KEY: publicKey("RC_IOS_PUBLIC_KEY", "appl"),
    SKYWARD_API_ORIGIN: originEnv("SKYWARD_API_ORIGIN"),
    GOOGLE_WEB_CLIENT_ID: JSON.stringify((process.env.GOOGLE_WEB_CLIENT_ID || "").trim()),
  },
});
