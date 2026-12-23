/* The objects that have a photograph in assets/dso but no row in assets/catalog/dso.js (SKY-130), in the same row format
   as SkyDsoData, so that search, taps and flying to them work like for any other object.

   Positions and sizes: OpenNGC where it has the object (the "object" of tools/dso-photos.source.json), otherwise the
   centre of the picture. Distances: ONLY a figure stated on the ESO or ESA/Webb page given as distSrc; no figure there
   means no distance here (NGC 2899 and NGC 6781). No magnitudes. Descriptions are written here from those pages.

   Pure: module.exports under node, window.SkyDsoExtra in the browser. */
(function (global) {
  "use strict";
  const ESO = "https://www.eso.org/public/";
  const WEBB = "https://esawebb.org/";
  const fields = ["id", "m", "c", "ngc", "ic", "sub", "ra", "dec", "mag", "magSrc", "majAx", "minAx", "pa", "con", "en", "akaEn", "hubble", "distLy", "distSrc"];
  const rows = [];
  const names = {};
  const text = {};

  function add(id, sub, ra, dec, con, maj, min, distLy, src, en, vi, aka, descVi, descEn) {
    const ngc = /^NGC(\d+)$/.exec(id), ic = /^IC(\d+)$/.exec(id);
    rows.push([id, 0, 0, ngc ? +ngc[1] : 0, ic ? +ic[1] : 0, sub, ra, dec, null, "", maj, min, null, con, en, aka, "", distLy, src]);
    names[id] = { en, vi };
    text[id] = { vi: descVi, en: descEn };
  }

  add("NGC6334", "en", 260.2071, -36.1027, "Sco", 8.4, null, 5500, ESO + "images/eso1003a/", "Cat's Paw Nebula", "Tinh vân Chân Mèo", [],
    "Vườn ươm sao rộng khoảng 50 năm ánh sáng, nơi nhiều ngôi sao rất nặng vừa ra đời. Màu đỏ chủ yếu do khí hydro phát sáng; ánh sáng xanh bị bụi dọc đường cản nhiều hơn.",
    "A star-forming region about 50 light-years wide where many very massive stars have just been born. It looks red mostly because of glowing hydrogen, while dust on the way removes more of the blue light.");
  add("NGC2359", "en", 109.6291, -13.2272, "CMa", 10, 5, 15000, ESO + "images/eso1238a/", "Thor's Helmet", "Tinh vân Mũ Thần Thor", [],
    "Một bong bóng khí rộng hơn 30 năm ánh sáng trong chòm Đại Khuyển. Gió từ ngôi sao nặng và sáng ở giữa thổi quét lớp mây xung quanh thành hình chiếc mũ.",
    "A gas bubble more than 30 light-years across in Canis Major. The wind of the bright, massive star inside sweeps the surrounding cloud into the shape of a helmet.");
  add("SH2-29", "en", 272.41837, -24.02489, "Sgr", null, null, 5500, ESO + "news/eso1740/", "Sharpless 29", "Sharpless 29", ["Sh 2-29", "Sh2-29"],
    "Một vườn ươm sao trong chòm Nhân Mã, nằm cạnh Tinh vân Đầm Phá. Khí và bụi ở đây vừa phản xạ, vừa che khuất, vừa phát lại ánh sáng của các ngôi sao trẻ nóng.",
    "A stellar nursery in Sagittarius, next to the Lagoon Nebula. Its gas and dust reflect, block and re-emit the light of hot young stars.");
  add("NGC2899", "pn", 141.7623, -56.106, "Vel", 1.5, null, null, "", "NGC 2899", "NGC 2899", [],
    "Tinh vân hành tinh trong chòm Thuyền Phàm: lớp khí mà một ngôi sao sắp tàn đã đẩy ra. Ảnh của kính VLT cho thấy cả những rìa ngoài rất mờ. Trang ảnh không nêu khoảng cách.",
    "A planetary nebula in Vela: gas thrown off by a dying star. The VLT picture shows even its very faint outer edges. The picture page gives no distance.");
  add("NGC6781", "pn", 289.6178, 6.5397, "Aql", 1.8, null, null, "", "NGC 6781", "NGC 6781", [],
    "Tinh vân hành tinh trong chòm Thiên Ưng, rộng khoảng hai năm ánh sáng. Bức xạ tử ngoại của ngôi sao trung tâm rất nóng làm các vỏ khí phát sáng.",
    "A planetary nebula in Aquila, about two light-years across. Ultraviolet light from the very hot central star makes its gas shells glow.");
  add("IC1295", "pn", 283.6547, -8.827, "Sct", 1.5, null, 3300, ESO + "images/eso1317a/", "IC 1295", "IC 1295", [],
    "Tinh vân hành tinh màu lục bao quanh một ngôi sao mờ đang tàn, trong chòm Thuẫn Bài. Lớp khí đó từng là phần ngoài của chính ngôi sao.",
    "A green planetary nebula around a faint dying star in Scutum. The glowing gas was once the outer part of that star.");
  add("ESO378-1", "pn", 171.68313, -34.37081, "Hya", null, null, 3500, ESO + "images/eso1532a/", "Southern Owl Nebula", "Tinh vân Cú Phương Nam", ["ESO 378-1", "PN K1-22"],
    "Một quả cầu khí mờ ảo trong chòm Trường Xà, đường kính gần bốn năm ánh sáng. Đây là phần còn lại của một ngôi sao đang tàn.",
    "A ghostly bubble of gas in Hydra, almost four light-years across. It is what a dying star leaves behind.");
  add("ABELL21", "pn", 112.29721, 13.26583, "Gem", null, null, 1500, ESO + "news/eso1520/", "Medusa Nebula", "Tinh vân Medusa", ["Abell 21", "Sh 2-274"],
    "Tinh vân hành tinh trong chòm Song Tử, trải rộng khoảng bốn năm ánh sáng. Nó cho thấy trước số phận của những ngôi sao như Mặt Trời.",
    "A planetary nebula in Gemini, about four light-years across. It shows what eventually happens to stars like the Sun.");
  add("ABELL33", "pn", 144.76725, -2.83961, "Hya", null, null, 2500, ESO + "news/eso1412/", "Abell 33", "Abell 33", [],
    "Một bong bóng khí xanh gần như tròn hoàn hảo trong chòm Trường Xà. Một ngôi sao phía trước tình cờ nằm trên rìa, khiến nó trông như chiếc nhẫn kim cương.",
    "A remarkably round blue bubble of gas in Hydra. A foreground star happens to sit on its rim, so it looks like a diamond ring.");
  add("NGC5189", "pn", 203.3871, -65.9741, "Mus", 2.33, null, 1800, ESO + "images/potw1012a/", "NGC 5189", "NGC 5189", ["Spiral Planetary Nebula"],
    "Tinh vân hành tinh trong chòm Thương Dăng có hình chữ S lạ mắt. Thanh giữa có lẽ là một vành khí nhìn nghiêng; vì sao hình dạng phức tạp đến vậy vẫn còn được tranh luận.",
    "A planetary nebula in Musca with a curious S shape. The central bar is probably a ring of gas seen edge-on; why the shape is so complex is still debated.");
  add("IC5148", "pn", 329.8967, -39.3858, "Gru", 2.3, null, 3000, ESO + "images/potw1242a/", "Spare Tyre Nebula", "Tinh vân Lốp Dự Phòng", [],
    "Tinh vân hành tinh trong chòm Thiên Hạc, rộng vài năm ánh sáng và đang nở ra hơn 50 km mỗi giây. Qua kính nhỏ nó trông như một chiếc vòng, nên có tên lốp dự phòng.",
    "A planetary nebula in Grus, a couple of light-years wide and expanding at over 50 km per second. Through a small telescope it looks like a ring, hence the nickname.");
  add("VELASNR", "snr", 127.85829, -43.98675, "Vel", null, null, 800, ESO + "news/eso2214/", "Vela Supernova Remnant", "Tàn dư siêu tân tinh Thuyền Phàm", ["Vela SNR"],
    "Những dải mây còn lại sau khi một ngôi sao rất nặng phát nổ, trong chòm Thuyền Phàm. Đây là một trong những tàn dư siêu tân tinh gần chúng ta nhất.",
    "The clouds left after a massive star exploded, in Vela. It is one of the closest supernova remnants known.");
  add("CASA", "snr", 350.84975, 58.81506, "Cas", null, null, 11000, WEBB + "news/weic2330/", "Cassiopeia A", "Cassiopeia A", ["Cas A"],
    "Tàn dư của một ngôi sao đã nổ tung, rộng khoảng 10 năm ánh sáng. Ảnh hồng ngoại của kính Webb cho thấy các sợi và cụm khí như mảnh kính vỡ; màu trong ảnh là màu quy ước.",
    "What is left of an exploded star, about 10 light-years across. The Webb infrared picture shows filaments and knots like broken glass; its colours are representative.");
  add("NGC6726", "rn", 285.4137, -36.8913, "CrA", 9, 7, 420, ESO + "news/eso1027/", "R Coronae Australis region", "Vùng R Nam Miện", [],
    "Vùng hình thành sao quanh sao R Coronae Australis, thuộc chòm Nam Miện. Bụi ở đây tán xạ ánh sáng của các sao trẻ và che khuất phần phía sau.",
    "A star-forming region around the star R Coronae Australis. Its dust scatters the light of young stars and hides what lies behind.");
  add("IC2631", "rn", 167.47, -76.6143, "Cha", null, null, 500, ESO + "news/eso1605/", "IC 2631", "IC 2631", [],
    "Tinh vân phản xạ trong chòm Yển Đình, được một ngôi sao trẻ (HD 97300) chiếu sáng. Bụi tán xạ ánh sáng như đèn pha trong sương mù.",
    "A reflection nebula in Chamaeleon lit by the young star HD 97300. Its dust scatters the light like a headlight in fog.");
  add("IC2220", "rn", 119.2123, -59.1258, "Car", 5, null, 1200, ESO + "images/eso1343a/", "Toby Jug Nebula", "Tinh vân Bình Toby", [],
    "Tinh vân phản xạ trong chòm Thuyền Để: đám mây khí bụi được ngôi sao HD 65750 ở giữa chiếu sáng từ bên trong.",
    "A reflection nebula in Carina: a cloud of gas and dust lit from inside by the central star HD 65750.");
  add("RHOOPH", "rn", 246.62733, -24.38539, "Oph", null, null, 390, WEBB + "news/weic2316/", "Rho Ophiuchi cloud", "Đám mây Rho Xà Phu", ["Rho Ophiuchi"],
    "Một trong những vùng hình thành sao gần chúng ta nhất, trong chòm Xà Phu. Ảnh hồng ngoại của kính Webb cho thấy các tia khí phun từ sao trẻ; màu trong ảnh là màu quy ước.",
    "One of the closest star-forming regions, in Ophiuchus. The Webb infrared picture shows jets from young stars; its colours are representative.");
  add("B68", "dn", 260.65929, -23.82617, "Oph", null, null, 410, ESO + "news/eso0102/", "Barnard 68", "Barnard 68", ["B 68"],
    "Đám mây tối nhỏ trong chòm Xà Phu. Bụi bên trong dày đến mức che kín hoàn toàn các ngôi sao phía sau trong ánh sáng nhìn thấy.",
    "A small dark cloud in Ophiuchus. Its dust is so dense that in visible light it completely hides the stars behind it.");
  add("LUPUS3", "dn", 242.40033, -39.04978, "Sco", null, null, 600, ESO + "images/eso1303a/", "Lupus 3", "Lupus 3", ["Lupus 3"],
    "Đám mây tối trong chòm Thiên Yết, nơi sao mới đang hình thành. Cạnh đó là một cụm sao trẻ sáng đã thoát khỏi lớp bụi.",
    "A dark cloud in Scorpius where new stars are forming. Beside it, bright young stars have already broken out of the dust.");
  add("DARKWOLF", "dn", 253.54167, -43.38611, "Sco", null, null, 5300, ESO + "images/eso2416a/", "Dark Wolf Nebula", "Tinh vân Sói Bóng Đêm", ["Dark Wolf"],
    "Mây bụi lạnh trong chòm Thiên Yết tạo thành bóng đen giống con sói trên nền khí phát sáng.",
    "Cold dust clouds in Scorpius form a wolf-like silhouette against a background of glowing gas.");
  add("B59", "dn", 257.82012, -27.37008, "Oph", null, null, 600, ESO + "news/eso1233/", "Barnard 59 (Pipe Nebula)", "Barnard 59 (Tinh vân Tẩu Thuốc)", ["Barnard 59", "Pipe Nebula"],
    "Phần miệng của Tinh vân Tẩu Thuốc, một đám mây tối lớn trong chòm Xà Phu. Bụi liên sao chặn ánh sáng của các ngôi sao phía sau.",
    "The mouthpiece of the Pipe Nebula, a large dark cloud in Ophiuchus. Interstellar dust blocks the light of the stars behind it.");

  const api = { v: 1, fields, rows, names, text, catCredit: {
    vi: "Vị trí: OpenNGC (CC BY-SA 4.0) hoặc tâm ảnh. Khoảng cách và mô tả: theo trang ảnh của ESO, ESA/Webb.",
    en: "Position: OpenNGC (CC BY-SA 4.0) or the picture centre. Distance and description: from the ESO and ESA/Webb picture pages.",
  } };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyDsoExtra = api;
})(typeof window !== "undefined" ? window : globalThis);
