import { build } from "esbuild";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const release = process.env.SKYWARD_RELEASE;
if (release && !["android", "ios"].includes(release)) throw Error("Invalid release platform");
function publicKey(name, prefix) {
  const value = process.env[name] || "";
  if (release && name === "RC_" + release.toUpperCase() + "_PUBLIC_KEY" && !value) {
    throw Error("Missing " + name + " for release");
  }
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
const androidKey = publicKey("RC_ANDROID_PUBLIC_KEY", "goog");
const iosKey = publicKey("RC_IOS_PUBLIC_KEY", "appl");
cpSync("../assets", "www/assets", { recursive: true });
cpSync("../app", "www/app", { recursive: true });
cpSync("../feedback.html", "www/feedback.html");
cpSync("mobile.css", "www/mobile.css");
const html = readFileSync("../index.html", "utf8")
  .replace(/<dialog id="pricing-modal"[\s\S]*?<\/dialog>/, readFileSync("paywall.html", "utf8"))
  .replace(/<a id="check-update"[^>]*>[^<]*<\/a>/, "")
  .replace(/<link [^>]*(?:fonts\.googleapis|fonts\.gstatic|manifest\.json)[^>]*>/g, "")
  .replaceAll("/feedback.html", "https://skywardx.netlify.app/feedback.html")
  .replace('navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {});', "")
  .replace("viewport-fit=cover", "viewport-fit=contain")
  .replace("</head>", '<link rel="stylesheet" href="./mobile.css"></head>')
  .replace('  <script src="./assets/account.js"></script>', "")
  .replace('<script src="./assets/license-client.js">', '<script src="./assets/account.js"></script><script src="./assets/license-client.js">');
if (html.split('src="./assets/account.js"').length !== 2 || html.includes('id="pr-checkout"') || !html.includes('id="native-buy"')) throw Error("Could not isolate mobile checkout");
writeFileSync("www/index.html", html);
await build({
  entryPoints: ["app.mjs"], bundle: true, outfile: "www/assets/account.js",
  format: "iife", target: ["chrome100", "safari16"], minify: true,
  define: {
    REVENUECAT_ANDROID_PUBLIC_KEY: androidKey,
    REVENUECAT_IOS_PUBLIC_KEY: iosKey,
    SKYWARD_API_ORIGIN: originEnv("SKYWARD_API_ORIGIN"),
    GOOGLE_WEB_CLIENT_ID: JSON.stringify((process.env.GOOGLE_WEB_CLIENT_ID || "").trim()),
  },
});
