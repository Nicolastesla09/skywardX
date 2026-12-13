// Publish only static UI files, never Worker sources or local credentials.
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
mkdirSync("dist", { recursive: true });
for (const path of ["index.html", "refresh.html", "feedback.html", "assets", "app", "manifest.json", "sw.js", "LICENSE", "_headers"]) {
  cpSync(path, "dist/" + path, { recursive: true });
}

// Do not forward logins to a placeholder host. The site owner sets the
// origin of their deployed Worker in the Netlify build environment.
const api = process.env.SKYWARD_API_ORIGIN;
if (api && (new URL(api).origin !== api || !api.startsWith("https://"))) {
  throw Error("SKYWARD_API_ORIGIN must be an HTTPS origin without a trailing slash");
}
writeFileSync("dist/_redirects", api ? `/api/*  ${api}/api/:splat  200!\n` : "");
