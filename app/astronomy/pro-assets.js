/* Pro-only data fetched through short-lived signed URLs (SKY-021).
   The client check (license.can) only avoids pointless requests; the Worker's /api/asset-url is the gate. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SkyProAssets = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const PRO_STAR_TIER = "sky-c.bin";
  const PRO_PLANET_TEXTURES = {
    Earth: { map: "earth_day_4k.webp", night: "earth_night_4k.webp" },
    Jupiter: { map: "jupiter_4k.webp" },
    Saturn: { map: "saturn_4k.webp" },
    Mars: { map: "mars_4k.webp" },
    Moon: { map: "moon_4k.webp" },
    Mercury: { map: "mercury_4k.webp" },
    Neptune: { map: "neptune_4k.webp" },
  };

  async function loadProStarTier(license, fetchFn, parse) {
    try {
      if (!license || !license.can("deep_catalog")) return null;
      const url = await license.getSignedAssetUrl(PRO_STAR_TIER);
      if (!url) return null;
      const res = await fetchFn(url);
      if (!res || !res.ok) return null;
      return parse(await res.arrayBuffer());
    } catch (_) {
      return null;
    }
  }

  async function resolvePlanetTexture(license, bodyId, slot) {
    const key = PRO_PLANET_TEXTURES[bodyId] && PRO_PLANET_TEXTURES[bodyId][slot];
    if (!key || !license || !license.can("hd_planets")) return null;
    try {
      return (await license.getSignedAssetUrl(key)) || null;
    } catch (_) {
      return null;
    }
  }

  return { PRO_STAR_TIER, PRO_PLANET_TEXTURES, loadProStarTier, resolvePlanetTexture };
});
