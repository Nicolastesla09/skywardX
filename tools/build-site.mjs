// Publish only static UI files, never Worker sources or local credentials.
//   node tools/build-site.mjs             Cloudflare (Pages, or Workers Static Assets). The default, because
//                                         the live site is Cloudflare Pages and runs this plain command.
//   node tools/build-site.mjs netlify     rollback target: writes the Netlify /api proxy in _redirects.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { includeAsset, pagesForProfile, resolveProfile } from "./build-profile.mjs";

export const PRODUCTION_SITE = "https://skywardx.pages.dev";

const target = process.argv[2] || "cloudflare";
if (!["cloudflare", "netlify"].includes(target)) throw Error("Unknown build target: " + target);
const profile = resolveProfile(process.env);

function httpsOrigin(name) {
  const value = process.env[name] || "";
  if (value && (!value.startsWith("https://") || new URL(value).origin !== value)) {
    throw Error(name + " must be an HTTPS origin without a trailing slash");
  }
  return value;
}
// Two different addresses: where people open the site, and where the Worker answers.
const site = httpsOrigin("PUBLIC_SITE_ORIGIN");
const api = httpsOrigin("SKYWARD_API_ORIGIN");

// Start empty so a file removed from the sources cannot stay published.
rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });
for (const path of [...pagesForProfile(profile), "app", "manifest.json", "sw.js", "LICENSE", "_headers"]) {
  cpSync(path, "dist/" + path, { recursive: true });
}
cpSync("assets", "dist/assets", {
  recursive: true,
  filter: (src) => includeAsset(src, profile, { isMobile: false }),
});

function replaceIn(file, from, to) {
  const text = readFileSync(file, "utf8");
  if (!text.includes(from)) throw Error(`${file}: cannot find ${from}`);
  writeFileSync(file, text.replaceAll(from, to));
}
// SKY-226: explore.html is not in the default build, so the films must not offer their way to it.
if (profile !== "full") replaceIn("dist/films.html", 'data-explore="1"', 'data-explore="0"');
// Without PUBLIC_SITE_ORIGIN the page uses its own https address (previews and staging included).
if (site) {
  replaceIn("dist/app/core/site-config.js", 'var BUILD = "";', `var BUILD = ${JSON.stringify(site)};`);
  replaceIn("dist/index.html", `<meta property="og:url" content="${PRODUCTION_SITE}/" />`, `<meta property="og:url" content="${site}/" />`);
  // og:image and twitter:image
  replaceIn("dist/index.html", `content="${PRODUCTION_SITE}/assets/og/`, `content="${site}/assets/og/`);
}

if (target === "netlify") {
  // Do not forward logins to a placeholder host. The site owner sets the
  // origin of their deployed Worker in the Netlify build environment.
  writeFileSync("dist/_redirects", api ? `/api/*  ${api}/api/:splat  200!\n` : "");
} else {
  // Cloudflare Pages: only /api/* runs the Function (functions/api/[[path]].js); the rest stays static.
  writeFileSync("dist/_routes.json", JSON.stringify({ version: 1, include: ["/api/*"], exclude: [] }) + "\n");
}
