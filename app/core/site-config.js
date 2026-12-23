/* SKY-140b: the public HTTPS address of this site, as window.SkySite = { origin }. "" means unknown:
   callers then do without it instead of guessing an address. The builds may fill in BUILD
   (tools/build-site.mjs and mobile/build.mjs replace the line below; keep it exactly as it is). */
(function (global) {
  var BUILD = "";
  var here = global.location;
  var own = here && here.protocol === "https:" && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(here.hostname) ? here.origin : "";
  global.SkySite = { origin: BUILD || own };
})(typeof window !== "undefined" ? window : globalThis);
