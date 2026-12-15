/* Typical temperature, environment ("weather") and mass of deep-sky objects by kind.
   These are textbook ranges for the class, not measurements of the particular object, and the app says so
   ("điển hình" / "typical"). Sources: Osterbrock & Ferland, Astrophysics of Gaseous Nebulae (2006) for H II
   regions and planetary nebulae; Draine, Physics of the Interstellar and Intergalactic Medium (2011) for dust,
   molecular clouds, the ISM phases and supernova remnants; Sarazin (1988) for intracluster gas.
   Pure: module.exports under node, window.SkyDsoClimate in the browser. */
(function (global) {
  "use strict";

  const T = {
    en: {
      tempVi: "~10.000 K (khí hydro bị ion hoá)", tempEn: "~10,000 K (ionised hydrogen gas)",
      envVi: "Bức xạ cực tím của các sao trẻ nóng ion hoá khí hydro, làm nó phát sáng đỏ (vạch Hα). Gió sao thổi khí thành cột và vách; mật độ chỉ ~100–10.000 hạt/cm³, loãng hơn chân không tốt nhất làm được trên Trái Đất.",
      envEn: "Ultraviolet light from hot young stars ionises the hydrogen and makes it glow red (Hα). Stellar winds carve the gas into pillars and walls; with only ~100–10,000 particles per cm³ it is thinner than the best vacuum made on Earth.",
      massVi: "~hàng trăm – hàng chục nghìn M☉ khí", massEn: "~hundreds to tens of thousands of M☉ of gas",
    },
    rn: {
      tempVi: "~20–100 K (hạt bụi)", tempEn: "~20–100 K (dust grains)",
      envVi: "Đám bụi lạnh không tự phát sáng mà phản chiếu ánh sáng của sao gần đó; bụi tán xạ ánh xanh mạnh hơn nên tinh vân có màu xanh lam, giống bầu trời ban ngày.",
      envEn: "A cold dust cloud that does not shine by itself but reflects a nearby star; dust scatters blue light best, so the nebula looks blue, like the daytime sky.",
      massVi: "~vài – vài chục M☉", massEn: "~a few to tens of M☉",
    },
    dn: {
      tempVi: "~10–20 K (mây phân tử)", tempEn: "~10–20 K (molecular cloud)",
      envVi: "Mây khí phân tử và bụi lạnh, đặc đến mức che ánh sáng sao phía sau. Đây là nơi sao mới hình thành khi các lõi đặc co sập dưới lực hấp dẫn.",
      envEn: "Cold molecular gas and dust, dense enough to block the starlight behind it. New stars are born here when dense cores collapse under gravity.",
      massVi: "~hàng trăm – hàng trăm nghìn M☉", massEn: "~hundreds to hundreds of thousands of M☉",
    },
    pn: {
      tempVi: "~10.000 K (vỏ khí); sao trung tâm ~25.000–200.000 K", tempEn: "~10,000 K (gas shell); central star ~25,000–200,000 K",
      envVi: "Lớp vỏ ngoài do một ngôi sao già cỡ Mặt Trời thổi ra, nở ra ~20–40 km/s và bị lõi sao nóng trắng ion hoá. Chỉ tồn tại ~10.000–20.000 năm trước khi tan vào không gian.",
      envEn: "The outer layers shed by an old Sun-like star, expanding at ~20–40 km/s and lit up by the hot exposed core. It lasts only ~10,000–20,000 years before fading into space.",
      massVi: "~0,1–1 M☉ khí", massEn: "~0.1–1 M☉ of gas",
    },
    snr: {
      tempVi: "~1–10 triệu K (khí sau sóng xung kích)", tempEn: "~1–10 million K (shocked gas)",
      envVi: "Mảnh vỡ của một vụ nổ siêu tân tinh lao ra hàng nghìn km/s; sóng xung kích nung khí lên hàng triệu độ nên phát tia X, và gia tốc các hạt tia vũ trụ.",
      envEn: "Debris from a supernova rushing out at thousands of km/s; the shock heats the gas to millions of degrees, so it shines in X-rays and accelerates cosmic rays.",
      massVi: "~vài M☉ mảnh vỡ + khí bị quét", massEn: "~a few M☉ of ejecta plus swept-up gas",
    },
    galaxy: {
      tempVi: "Từ ~10 K (mây phân tử) đến ~1 triệu K (quầng khí nóng); sao ~3.000–40.000 K", tempEn: "From ~10 K (molecular clouds) to ~1 million K (hot halo gas); stars ~3,000–40,000 K",
      envVi: "Hàng tỷ ngôi sao cùng khí và bụi giữa các sao ở nhiều pha: mây lạnh nơi sao sinh ra, khí ấm, và khí nóng do siêu tân tinh thổi lên. Phần lớn khối lượng là vật chất tối không phát sáng.",
      envEn: "Billions of stars plus interstellar gas and dust in several phases: cold clouds where stars form, warm gas, and hot gas blown up by supernovae. Most of the mass is dark matter that does not shine.",
      massVi: "~10⁸–10¹² M☉ (kể cả vật chất tối)", massEn: "~10⁸–10¹² M☉ (including dark matter)",
    },
    galaxycluster: {
      tempVi: "~10–100 triệu K (khí giữa các thiên hà)", tempEn: "~10–100 million K (intracluster gas)",
      envVi: "Hàng trăm đến hàng nghìn thiên hà chìm trong khí siêu nóng phát tia X; khối lượng khí này còn lớn hơn tổng khối lượng sao của mọi thiên hà trong đám.",
      envEn: "Hundreds to thousands of galaxies bathed in superheated X-ray gas, which outweighs all the stars of the cluster's galaxies together.",
      massVi: "~10¹⁴–10¹⁵ M☉", massEn: "~10¹⁴–10¹⁵ M☉",
    },
    oc: {
      tempVi: "Sao ~4.000–30.000 K", tempEn: "Stars ~4,000–30,000 K",
      envVi: "Vài chục đến vài nghìn ngôi sao trẻ sinh ra từ cùng một đám mây; nhiều sao xanh nóng. Cụm tan dần sau vài trăm triệu năm vì lực kéo của Ngân Hà.",
      envEn: "Tens to thousands of young stars born from the same cloud, many of them hot and blue. The cluster drifts apart within a few hundred million years under the Galaxy's pull.",
      massVi: "~10²–10⁴ M☉", massEn: "~10²–10⁴ M☉",
    },
    gc: {
      tempVi: "Sao ~4.000–6.500 K (sao già)", tempEn: "Stars ~4,000–6,500 K (old stars)",
      envVi: "Hàng trăm nghìn đến hàng triệu ngôi sao rất già (~10–13 tỷ năm) dồn trong một quả cầu; gần như không còn khí nên không sinh sao mới.",
      envEn: "Hundreds of thousands to millions of very old stars (~10–13 billion years) packed into a ball; almost no gas is left, so no new stars form.",
      massVi: "~10⁴–10⁶ M☉", massEn: "~10⁴–10⁶ M☉",
    },
  };
  T.cn = T.en;                    // cluster + nebula: an H II region around its young cluster
  const GALAXY = new Set(["galaxy", "lvgalaxy", "galaxygroup"]);
  const CLUSTERS = new Set(["galaxycluster", "supercluster"]);

  function key(obj) {
    if (!obj || typeof obj !== "object") return "";
    const type = obj.type || obj.kind || "", sub = obj.sub || "";
    if (type === "nebula") return T[sub] ? sub : "en";
    if (GALAXY.has(type)) return "galaxy";
    if (CLUSTERS.has(type)) return "galaxycluster";
    if (type === "cluster") return sub === "gc" ? "gc" : "oc";
    return "";
  }
  /* obj → { tempVi, tempEn, envVi, envEn, massVi, massEn, typical: true } or null when the object is not a DSO */
  function dsoClimate(obj) {
    const k = key(obj);
    return k ? Object.assign({ kind: k, typical: true }, T[k]) : null;
  }
  // one representative object per entry (for tests and the docs)
  const KINDS = [
    { type: "nebula", sub: "en" }, { type: "nebula", sub: "rn" }, { type: "nebula", sub: "dn" }, { type: "nebula", sub: "pn" },
    { type: "nebula", sub: "snr" }, { type: "nebula", sub: "cn" }, { type: "galaxy" }, { type: "galaxycluster" },
    { type: "cluster", sub: "oc" }, { type: "cluster", sub: "gc" },
  ];

  const api = { dsoClimate, KINDS };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyDsoClimate = api;
})(typeof window !== "undefined" ? window : globalThis);
