import { build } from "esbuild";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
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
// SKY-115: about 60 MB of recorded stories stay on the site and are streamed; the phone app keeps only their list
const STORY_AUDIO = "https://skywardx.netlify.app/assets/audio/stories/";
// SKY-132: the large -l photographs stay on the site too; the app keeps -s, -m and the point samples
const DSO_LARGE = "https://skywardx.netlify.app/assets/dso/";
cpSync("../assets", "www/assets", { recursive: true, filter: (src) => !/audio[\\/]stories[\\/].*\.mp3$/.test(src) && !/assets[\\/]dso[\\/].*-l\.webp$/.test(src) });
cpSync("../app", "www/app", { recursive: true });
cpSync("../feedback.html", "www/feedback.html");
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
