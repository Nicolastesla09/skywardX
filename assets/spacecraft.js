/* =====================================================================
   SkySpacecraft - satellites, space telescopes, deep-space probes and ground observatories.
   Pure maths + data + a small TLE manager. UMD-style: module.exports under node (unit tests),
   window.SkySpacecraft in the browser.
   Dependencies (globals, both optional at load time): global.Astronomy (vendored Astronomy Engine) and
   global.satellite (satellite.js 5.0.0, MIT, lazily loaded by ensureSgp4()).
   Frames: near-Earth craft are geocentric EQJ (J2000 equatorial) in km; L2 / probes / Parker are
   heliocentric EQJ in AU. Everything not computed from a real TLE is flagged phaseKnown:false /
   accuracy "approx" and shown as illustrative in the UI. Values typed from memory carry "// approx".
   Live data policy (same as assets/live-data.js): fetched only on demand, 12 s timeout, one request
   in flight, 24 h back-off after a network / 403 / 429 failure, nothing invented, never console.error.
   ===================================================================== */
(function (global) {
  "use strict";

  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;
  const AU_KM = 149597870.7;
  const RE_KM = 6378.137;
  const MU_E = 398600.4418;       // km^3/s^2
  const J2 = 1.08263e-3;
  const GM_SUN = 0.00029591220828559115; // AU^3/day^2
  const CO = 0.9174821430670688, SO = 0.3977769691083922; // cos / sin of the J2000 obliquity
  const LIGHT_DAY_AU = 173.1;     // 1 light-day, AU (approx)
  const AU_LIGHT_SEC = 499.004783836;
  const TLE_KEY = "skyward_tle_v1";
  const BLOCK_KEY = "skyward_tle_block_v1";
  const TLE_TTL_MS = 6 * 3600e3;
  const BLOCK_MS = 24 * 3600e3;
  const FETCH_GAP_MS = 1500;
  const FETCH_TIMEOUT_MS = 12000;
  const STALE_DAYS = 14;
  const DAILY_FRESH_MS = 7 * 86400e3;
  const RETRY_MS = 10 * 60e3;   // do not re-request the same NORAD id within 10 min (even when the answer was empty)
  const lastTry = {};
  const CELESTRAK = "https://celestrak.org/NORAD/elements/gp.php?CATNR=";

  const A = () => global.Astronomy;
  const SAT = () => global.satellite;
  const mod = (a, n) => ((a % n) + n) % n;

  /* ---------------------------------------------------------------- data */
  // Mission facts are NASA / ESA / CNSA public information written in our own words.
  // elements: Kepler fallback [a km, e, i deg, raan0 deg, argp0 deg, M0 deg] at 2025-01-01 (a, e, i from memory: approx;
  // raan / argp / M0 are arbitrary, so the phase is unknown and the position is illustrative only).
  const CRAFT = [
    { id: "ISS", vi: "Trạm Vũ trụ Quốc tế (ISS)", en: "International Space Station (ISS)", kind: "leo", norad: 25544, launch: "1998-11-20",
      agencyVi: "NASA, Roscosmos, ESA, JAXA, CSA", agencyEn: "NASA, Roscosmos, ESA, JAXA, CSA", statusVi: "Đang hoạt động", statusEn: "Operational", color: "#9EF0D2", alias: "iss tram vu tru quoc te space station",
      el: [6788, 0.0002, 51.64, 60, 30, 0], // approx
      factsVi: ["Module đầu tiên (Zarya) lên quỹ đạo ngày 20/11/1998; có phi hành đoàn liên tục từ tháng 11/2000.", "Bay ở độ cao khoảng 400–420 km, hết một vòng Trái Đất trong khoảng 92,5 phút.", "Trong một ngày, các phi hành gia trên trạm thấy khoảng 16 lần bình minh."],
      factsEn: ["The first module (Zarya) reached orbit on 20 Nov 1998; crewed continuously since Nov 2000.", "It flies at roughly 400–420 km and circles Earth in about 92.5 minutes.", "Astronauts aboard see about 16 sunrises every day."] },
    { id: "CSS", vi: "Trạm Vũ trụ Thiên Cung (Tiangong)", en: "Tiangong space station", kind: "leo", norad: 48274, launch: "2021-04-29",
      agencyVi: "CMSA (Trung Quốc)", agencyEn: "CMSA (China)", statusVi: "Đang hoạt động", statusEn: "Operational", color: "#FFB27A", alias: "tiangong thien cung css chinese space station tianhe",
      el: [6758, 0.0003, 41.47, 200, 80, 120], // approx
      factsVi: ["Module lõi Thiên Hòa (Tianhe) phóng ngày 29/4/2021; hai module thí nghiệm Vấn Thiên và Mộng Thiên gắn thêm năm 2022.", "Quỹ đạo nghiêng khoảng 41,5° so với xích đạo, độ cao chừng 340–450 km.", "Dùng làm nơi sống và làm việc cho phi hành đoàn Thần Châu luân phiên."],
      factsEn: ["The Tianhe core module launched on 29 Apr 2021; the Wentian and Mengtian lab modules were added in 2022.", "Its orbit is inclined about 41.5° to the equator, at roughly 340–450 km.", "It hosts rotating Shenzhou crews."] },
    { id: "HST", vi: "Kính viễn vọng Không gian Hubble", en: "Hubble Space Telescope", kind: "leo", norad: 20580, launch: "1990-04-24",
      agencyVi: "NASA / ESA", agencyEn: "NASA / ESA", statusVi: "Đang hoạt động", statusEn: "Operational", color: "#A9D4FF", alias: "hubble hst kinh vien vong khong gian space telescope",
      el: [6881, 0.0003, 28.47, 120, 10, 250], // approx
      factsVi: ["Phóng ngày 24/4/1990 trên tàu con thoi Discovery; gương chính rộng 2,4 m.", "Được các phi hành gia bảo dưỡng và nâng cấp 5 lần, từ 1993 đến 2009.", "Bay ở độ cao khoảng 540 km, trên bầu khí quyển nên ảnh không bị nhiễu."],
      factsEn: ["Launched 24 Apr 1990 aboard Space Shuttle Discovery; its main mirror is 2.4 m wide.", "Astronauts serviced and upgraded it five times between 1993 and 2009.", "It orbits at about 540 km, above the atmosphere, so its images are free of turbulence."] },
    { id: "Fermi", vi: "Kính thiên văn tia gamma Fermi", en: "Fermi Gamma-ray Space Telescope", kind: "leo", norad: 33053, launch: "2008-06-11",
      agencyVi: "NASA", agencyEn: "NASA", statusVi: "Đang hoạt động", statusEn: "Operational", color: "#D9B8FF", alias: "fermi gamma ray tia gamma",
      el: [6896, 0.001, 25.58, 300, 40, 90], // approx
      factsVi: ["Phóng ngày 11/6/2008, quan sát bầu trời tia gamma năng lượng cao.", "Hai máy chính: LAT quét toàn bầu trời và GBM bắt các vụ bùng nổ tia gamma.", "Bay ở độ cao khoảng 530 km, nghiêng 25,6°."],
      factsEn: ["Launched 11 Jun 2008 to watch the high-energy gamma-ray sky.", "Two main instruments: the LAT surveys the whole sky and the GBM catches gamma-ray bursts.", "It flies at about 530 km, inclined 25.6°."] },
    { id: "Chandra", vi: "Đài quan sát tia X Chandra", en: "Chandra X-ray Observatory", kind: "heo", norad: 25867, launch: "1999-07-23",
      agencyVi: "NASA", agencyEn: "NASA", statusVi: "Đang hoạt động", statusEn: "Operational", color: "#FFD27A", alias: "chandra x ray tia x",
      el: [81400, 0.74, 63, 40, 250, 160], // approx; period ~64 h
      factsVi: ["Phóng ngày 23/7/1999 trên tàu con thoi Columbia.", "Quỹ đạo elip rất dẹt, xa nhất hơn 130.000 km, một vòng mất khoảng 64 giờ.", "Chụp ảnh tia X từ hố đen, tàn dư siêu tân tinh và cụm thiên hà."],
      factsEn: ["Launched 23 Jul 1999 aboard Space Shuttle Columbia.", "Its very elongated orbit reaches beyond 130,000 km; one lap takes about 64 hours.", "It images X-rays from black holes, supernova remnants and galaxy clusters."] },
    { id: "XMM", vi: "XMM-Newton (tia X, ESA)", en: "XMM-Newton (ESA X-ray)", kind: "heo", norad: 25989, launch: "1999-12-10",
      agencyVi: "ESA", agencyEn: "ESA", statusVi: "Đang hoạt động", statusEn: "Operational", color: "#FFC9A0", alias: "xmm newton x ray tia x esa",
      el: [66950, 0.80, 70, 210, 120, 20], // approx; period ~47.9 h
      factsVi: ["Phóng ngày 10/12/1999 bằng tên lửa Ariane 5.", "Quỹ đạo elip dài gần 48 giờ một vòng nên có thể quan sát liên tục rất lâu.", "Mang ba kính tia X lồng nhau, nhạy với các nguồn tia X yếu."],
      factsEn: ["Launched 10 Dec 1999 on an Ariane 5.", "Its orbit takes almost 48 hours per lap, allowing very long uninterrupted observations.", "It carries three nested X-ray mirror modules sensitive to faint sources."] },
    { id: "TESS", vi: "TESS – săn hành tinh ngoài hệ", en: "TESS exoplanet survey", kind: "heo", norad: 43435, launch: "2018-04-18",
      agencyVi: "NASA / MIT", agencyEn: "NASA / MIT", statusVi: "Đang hoạt động", statusEn: "Operational", color: "#9EF0D2", alias: "tess exoplanet hanh tinh ngoai he transiting",
      el: [241500, 0.553, 30, 100, 90, 200], // approx; perigee ~17 Re, apogee ~59 Re, period 13.7 d
      factsVi: ["Phóng ngày 18/4/2018 để tìm hành tinh quanh các sao sáng gần Mặt Trời bằng phương pháp quá cảnh.", "Quỹ đạo 13,7 ngày, cộng hưởng 2:1 với chu kỳ của Mặt Trăng, cực kỳ ổn định.", "Đã chỉ ra hàng nghìn ứng viên hành tinh."],
      factsEn: ["Launched 18 Apr 2018 to find planets around bright nearby stars by the transit method.", "Its 13.7-day orbit is in a 2:1 resonance with the Moon and very stable.", "It has flagged thousands of planet candidates."] },
    { id: "JWST", vi: "Kính viễn vọng Không gian James Webb", en: "James Webb Space Telescope", kind: "l2", norad: 0, launch: "2021-12-25", halo: 0,
      agencyVi: "NASA / ESA / CSA", agencyEn: "NASA / ESA / CSA", statusVi: "Đang hoạt động", statusEn: "Operational", color: "#FFD98E", alias: "jwst james webb webb telescope l2",
      factsVi: ["Phóng ngày 25/12/2021; gương chính 6,5 m gồm 18 mảnh lục giác mạ vàng.", "Quan sát hồng ngoại, tìm ánh sáng của những thiên hà đầu tiên và khí quyển hành tinh ngoài hệ.", "Đặt gần điểm Lagrange L2, cách Trái Đất khoảng 1,5 triệu km, sau tấm chắn nắng cỡ một sân tennis."],
      factsEn: ["Launched 25 Dec 2021; its 6.5 m primary mirror has 18 gold-coated hexagonal segments.", "It observes in the infrared, hunting light from the first galaxies and exoplanet atmospheres.", "It sits near the Lagrange point L2, about 1.5 million km from Earth, behind a sunshield the size of a tennis court."] },
    { id: "Gaia", vi: "Tàu Gaia (đã nghỉ hưu 2025)", en: "Gaia (retired 2025)", kind: "l2", norad: 0, launch: "2013-12-19", halo: 120, retired: true,
      agencyVi: "ESA", agencyEn: "ESA", statusVi: "Đã ngừng hoạt động (khoa học kết thúc 15/01/2025, tắt hẳn 27/03/2025)", statusEn: "Retired (science ended 15 Jan 2025, passivated 27 Mar 2025)", color: "#C9B8FF", alias: "gaia esa astrometry l2",
      factsVi: ["Phóng ngày 19/12/2013 để đo vị trí và chuyển động của khoảng hai tỉ ngôi sao.", "Quan sát khoa học kết thúc ngày 15/1/2025; tàu được đưa vào quỹ đạo nghỉ và tắt hẳn ngày 27/3/2025.", "Bản đồ Ngân Hà của Gaia vẫn là nền tảng cho thiên văn học vị trí."],
      factsEn: ["Launched 19 Dec 2013 to measure the positions and motions of about two billion stars.", "Science observations ended 15 Jan 2025; the craft was moved to a retirement orbit and switched off on 27 Mar 2025.", "Gaia's map of the Milky Way remains a cornerstone of astrometry."] },
    { id: "Euclid", vi: "Kính viễn vọng Euclid (ESA)", en: "Euclid (ESA)", kind: "l2", norad: 0, launch: "2023-07-01", halo: 240,
      agencyVi: "ESA", agencyEn: "ESA", statusVi: "Đang hoạt động", statusEn: "Operational", color: "#FFB0C8", alias: "euclid esa dark matter dark energy l2",
      factsVi: ["Phóng ngày 1/7/2023 để lập bản đồ vật chất tối và năng lượng tối.", "Kính thiên văn 1,2 m chụp quang học và hồng ngoại gần trên một vùng trời rất rộng.", "Cũng bay quanh điểm L2 giống James Webb."],
      factsEn: ["Launched 1 Jul 2023 to map dark matter and dark energy.", "Its 1.2 m telescope images in optical and near-infrared over a very wide area of sky.", "It also circles the L2 point, like the James Webb telescope."] },
    { id: "Voyager1", vi: "Tàu Voyager 1", en: "Voyager 1", kind: "escape", norad: 0, launch: "1977-09-05",
      agencyVi: "NASA", agencyEn: "NASA", statusVi: "Đang hoạt động (không gian giữa các sao)", statusEn: "Operating (interstellar space)", color: "#FFE08A", alias: "voyager 1 interstellar probe tau tham do",
      probe: { r0: 165.6, v: 3.57, ra: 258.25, dec: 12.0 }, // approx, from memory: 17h13m +12.0 deg; AU at 2025-01-01, AU/yr
      factsVi: ["Phóng ngày 5/9/1977; bay qua Mộc Tinh (1979) và Thổ Tinh (1980).", "Năm 2012 trở thành vật thể nhân tạo đầu tiên vào không gian giữa các sao.", "Là vật thể do con người chế tạo ở xa Trái Đất nhất; tín hiệu radio mất hơn nửa ngày để về tới nhà."],
      factsEn: ["Launched 5 Sep 1977; flew past Jupiter (1979) and Saturn (1980).", "In 2012 it became the first human-made object to enter interstellar space.", "It is the most distant human-made object; its radio signal takes over half a day to reach us."] },
    { id: "Voyager2", vi: "Tàu Voyager 2", en: "Voyager 2", kind: "escape", norad: 0, launch: "1977-08-20",
      agencyVi: "NASA", agencyEn: "NASA", statusVi: "Đang hoạt động (không gian giữa các sao)", statusEn: "Operating (interstellar space)", color: "#FFC48A", alias: "voyager 2 interstellar probe tau tham do",
      probe: { r0: 138.8, v: 3.25, ra: 302.75, dec: -59.5 }, // approx, from memory: 20h11m -59.5 deg
      factsVi: ["Phóng ngày 20/8/1977, sớm hơn Voyager 1 mười sáu ngày.", "Là tàu duy nhất từng bay qua Thiên Vương Tinh (1986) và Hải Vương Tinh (1989).", "Vào không gian giữa các sao năm 2018."],
      factsEn: ["Launched 20 Aug 1977, sixteen days before Voyager 1.", "It is the only craft to have visited Uranus (1986) and Neptune (1989).", "It entered interstellar space in 2018."] },
    { id: "NewHorizons", vi: "Tàu New Horizons", en: "New Horizons", kind: "escape", norad: 0, launch: "2006-01-19",
      agencyVi: "NASA", agencyEn: "NASA", statusVi: "Đang hoạt động (vành đai Kuiper)", statusEn: "Operating (Kuiper belt)", color: "#FFB0A0", alias: "new horizons pluto tau tham do dien vuong",
      probe: { r0: 60.8, v: 2.9, ra: 288.25, dec: -20.5 }, // approx, from memory: 19h13m -20.5 deg
      factsVi: ["Phóng ngày 19/1/2006; bay qua Sao Diêm Vương ngày 14/7/2015.", "Năm 2019 bay qua Arrokoth, thiên thể xa nhất từng được tàu vũ trụ ghé thăm lúc đó.", "Hiện còn tiếp tục khảo sát vành đai Kuiper."],
      factsEn: ["Launched 19 Jan 2006; flew past Pluto on 14 Jul 2015.", "In 2019 it passed Arrokoth, the most distant object a spacecraft had visited at the time.", "It continues to survey the Kuiper belt."] },
    { id: "Parker", vi: "Tàu thăm dò Mặt Trời Parker", en: "Parker Solar Probe", kind: "helio", norad: 0, launch: "2018-08-12",
      agencyVi: "NASA / APL", agencyEn: "NASA / APL", statusVi: "Đang hoạt động", statusEn: "Operational", color: "#FFA860", alias: "parker solar probe mat troi tham do",
      factsVi: ["Phóng ngày 12/8/2018; là tàu vũ trụ đến gần Mặt Trời nhất từ trước tới nay.", "Ở điểm cận nhật cách tâm Mặt Trời khoảng 0,046 AU (gần 6,9 triệu km), bay nhanh khoảng 190 km/s.", "Mỗi vòng quanh Mặt Trời mất chừng 88 ngày; hướng quỹ đạo trên bản đồ chỉ minh họa."],
      factsEn: ["Launched 12 Aug 2018; it has come closer to the Sun than any other spacecraft.", "At perihelion it is about 0.046 AU (nearly 6.9 million km) from the Sun's centre, moving roughly 190 km/s.", "One lap around the Sun takes about 88 days; the orbit's orientation on the map is illustrative."] },
  ];
  const ROLE = { ISS: "station", CSS: "station", Voyager1: "probe", Voyager2: "probe", NewHorizons: "probe", Parker: "probe" };
  const SHORT = { // [vi, en] label used on the 2D overlay
    ISS: ["ISS", "ISS"], CSS: ["Thiên Cung", "Tiangong"], HST: ["Hubble", "Hubble"], Fermi: ["Fermi", "Fermi"], Chandra: ["Chandra", "Chandra"], XMM: ["XMM-Newton", "XMM-Newton"],
    TESS: ["TESS", "TESS"], JWST: ["Webb", "Webb"], Gaia: ["Gaia", "Gaia"], Euclid: ["Euclid", "Euclid"], Voyager1: ["Voyager 1", "Voyager 1"], Voyager2: ["Voyager 2", "Voyager 2"],
    NewHorizons: ["New Horizons", "New Horizons"], Parker: ["Parker", "Parker"],
  };
  const CRAFT_BY_ID = {};
  CRAFT.forEach((c) => { c.role = ROLE[c.id] || "telescope"; c.shortVi = SHORT[c.id][0]; c.shortEn = SHORT[c.id][1]; CRAFT_BY_ID[c.id] = c; });

  /* Ground observatories. spotId: coordinates are taken from assets/stargazing-spots.js (SKY_SPOTS) at runtime. */
  const OBSERVATORIES = [
    { id: "Obs_Keck", vi: "Đài W. M. Keck", en: "W. M. Keck Observatory", lat: 19.8263, lon: -155.4742, elev: 4145, cc: "US", alias: "keck mauna kea hawaii",
      factsVi: ["Hai kính thiên văn 10 m ở độ cao 4.145 m trên đỉnh Mauna Kea.", "Mỗi gương ghép từ 36 mảnh lục giác."], factsEn: ["Two 10 m telescopes at 4,145 m on Mauna Kea.", "Each mirror is built from 36 hexagonal segments."] },
    { id: "Obs_Subaru", vi: "Kính Subaru", en: "Subaru Telescope", lat: 19.8255, lon: -155.4761, elev: 4139, cc: "US", alias: "subaru nao japan mauna kea",
      factsVi: ["Gương liền 8,2 m của Nhật Bản, ánh sáng đầu tiên năm 1999.", "Nằm trên Mauna Kea, Hawaii."], factsEn: ["Japan's single-piece 8.2 m mirror, first light in 1999.", "Located on Mauna Kea, Hawaii."] },
    { id: "Obs_MaunaKea", vi: "Mauna Kea", en: "Mauna Kea Observatories", spotId: "mauna-kea", alias: "mauna kea hawaii",
      factsVi: ["Đỉnh núi lửa tắt cao hơn 4.200 m, trên lớp mây, có hơn chục kính thiên văn.", "Một trong những địa điểm thiên văn tốt nhất thế giới."], factsEn: ["A dormant volcano summit above 4,200 m and above the clouds, hosting a dozen-plus telescopes.", "One of the best astronomical sites in the world."] },
    { id: "Obs_VLT", vi: "VLT (Paranal)", en: "Very Large Telescope (Paranal)", spotId: "paranal", alias: "vlt very large telescope paranal eso",
      factsVi: ["Bốn kính 8,2 m của ESO, kính đầu tiên có ánh sáng đầu năm 1998.", "Có thể ghép ánh sáng bốn kính thành một giao thoa kế."], factsEn: ["Four 8.2 m ESO telescopes; the first saw first light in 1998.", "Their light can be combined into one interferometer."] },
    { id: "Obs_ELT", vi: "ELT (Armazones)", en: "Extremely Large Telescope (Armazones)", lat: -24.5892, lon: -70.1922, elev: 3046, cc: "CL", planned: true, alias: "elt extremely large telescope armazones eso",
      factsVi: ["Gương chính 39 m, độ cao 3.046 m ở Chile.", "Đang xây; dự kiến ~2029–2030."], factsEn: ["A 39 m primary mirror at 3,046 m in Chile.", "Under construction; planned ~2029–2030."] }, // approx: schedule from memory
    { id: "Obs_ALMA", vi: "ALMA", en: "ALMA", spotId: "alma", alias: "alma atacama large millimeter array chajnantor",
      factsVi: ["66 ăng-ten ở độ cao 5.050 m trên cao nguyên Chajnantor.", "Quan sát sóng milimét để xem nơi hình thành sao và hành tinh."], factsEn: ["66 antennas at 5,050 m on the Chajnantor plateau.", "It observes millimetre waves to see where stars and planets form."] },
    { id: "Obs_Rubin", vi: "Đài Vera C. Rubin", en: "Vera C. Rubin Observatory", spotId: "rubin", alias: "rubin lsst vera",
      factsVi: ["Kính 8,4 m với camera 3,2 gigapixel.", "Khảo sát toàn bầu trời phía nam trong 10 năm."], factsEn: ["An 8.4 m telescope with a 3.2-gigapixel camera.", "It surveys the whole southern sky over 10 years."] },
    { id: "Obs_GTC", vi: "Gran Telescopio Canarias", en: "Gran Telescopio Canarias", spotId: "roque-muchachos", alias: "gtc canarias la palma roque de los muchachos",
      factsVi: ["Gương 10,4 m, một trong những kính quang học lớn nhất thế giới.", "Khánh thành năm 2009 trên đảo La Palma."], factsEn: ["A 10.4 m mirror, among the largest optical telescopes.", "Inaugurated in 2009 on La Palma."] },
    { id: "Obs_LaSilla", vi: "La Silla", en: "La Silla Observatory", spotId: "la-silla", alias: "la silla eso harps",
      factsVi: ["Đài ESO đầu tiên ở Chile.", "Máy HARPS tìm hành tinh ngoài hệ bằng tốc độ xuyên tâm."], factsEn: ["ESO's first Chilean observatory.", "HARPS finds exoplanets by radial velocity."] },
    { id: "Obs_FAST", vi: "Kính FAST", en: "FAST radio telescope", lat: 25.6529, lon: 106.8566, elev: 1100, cc: "CN", alias: "fast thien nhan 500 m radio",
      factsVi: ["Kính vô tuyến một đĩa lớn nhất thế giới: 500 m.", "Hoàn thành năm 2016 ở Quý Châu, Trung Quốc."], factsEn: ["The world's largest single-dish radio telescope: 500 m.", "Completed in 2016 in Guizhou, China."] },
    { id: "Obs_Arecibo", vi: "Arecibo (đã sập 2020)", en: "Arecibo (collapsed 2020)", lat: 18.3442, lon: -66.7528, elev: 497, cc: "PR", historic: true, alias: "arecibo puerto rico radio",
      factsVi: ["Đĩa 305 m hoạt động từ 1963 đến 2020.", "Sập ngày 1/12/2020."], factsEn: ["A 305 m dish that worked from 1963 to 2020.", "Collapsed on 1 Dec 2020."] },
    { id: "Obs_NhaTrang", vi: "Đài Thiên văn Nha Trang", en: "Nha Trang Observatory", spotId: "nha-trang", alias: "nha trang vnsc viet nam",
      factsVi: ["Đài thiên văn công lập đầu tiên của Việt Nam, thuộc VNSC."], factsEn: ["Vietnam's first public astronomical observatory (VNSC)."] },
    { id: "Obs_HoaLac", vi: "Đài Thiên văn Hòa Lạc", en: "Hoa Lac Observatory (VNSC)", spotId: "hoa-lac", alias: "hoa lac vnsc viet nam",
      factsVi: ["Khu Công nghệ cao Hòa Lạc, có mái vòm kính 50 cm."], factsEn: ["In the Hoa Lac hi-tech park, with a 50 cm telescope dome."] },
  ];
  const OBS_BY_ID = {};
  OBSERVATORIES.forEach((o) => { OBS_BY_ID[o.id] = o; });

  // Embedded fallback TLEs: none shipped. tools/build_tle_fallback.py is not part of this repo; a maintainer with
  // CelesTrak access can fill this table. Without them near-Earth craft use the Kepler fallback, flagged approximate.
  const FALLBACK_TLES = {};

  /* ---------------------------------------------------------------- small vector helpers */
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len3 = (a) => Math.sqrt(dot3(a, a));
  const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const ecl2eqj = (v) => [v[0], CO * v[1] - SO * v[2], SO * v[1] + CO * v[2]];
  const eqj2ecl = (v) => [v[0], CO * v[1] + SO * v[2], -SO * v[1] + CO * v[2]];

  /* ---------------------------------------------------------------- TLE parsing / validation */
  function tleChecksum(line) {
    let s = 0;
    for (let i = 0; i < 68; i++) {
      const c = line.charAt(i);
      if (c >= "0" && c <= "9") s += c.charCodeAt(0) - 48;
      else if (c === "-") s += 1;
    }
    return s % 10;
  }
  function validTleLine(line, n) {
    if (typeof line !== "string" || line.length !== 69) return false;
    if (line.charAt(0) !== String(n) || line.charAt(1) !== " ") return false;
    const ck = line.charCodeAt(68) - 48;
    return ck >= 0 && ck <= 9 && ck === tleChecksum(line);
  }
  function tleEpochMs(l1) {
    const yy = parseInt(l1.substr(18, 2), 10), day = parseFloat(l1.substr(20, 12));
    if (!Number.isFinite(yy) || !Number.isFinite(day)) return NaN;
    const year = yy < 57 ? 2000 + yy : 1900 + yy;
    return Date.UTC(year, 0, 1) + (day - 1) * 86400e3;
  }
  /* Parse a CelesTrak "TLE" body (optional name line + two lines). Returns null unless both checksums and the NORAD id match. */
  function parseTleText(text, norad) {
    if (typeof text !== "string" || text.length > 5000) return null;
    const lines = text.split(/\r?\n/).map((s) => s.replace(/\s+$/, "")).filter(Boolean);
    for (let i = 0; i + 1 < lines.length; i++) {
      const l1 = lines[i], l2 = lines[i + 1];
      if (l1.charAt(0) !== "1" || l2.charAt(0) !== "2") continue;
      if (!validTleLine(l1, 1) || !validTleLine(l2, 2)) return null;
      const n1 = parseInt(l1.substr(2, 5), 10), n2 = parseInt(l2.substr(2, 5), 10);
      if (n1 !== n2 || (norad != null && n2 !== norad)) return null;
      const epoch = tleEpochMs(l1);
      if (!Number.isFinite(epoch)) return null;
      return { l1, l2, norad: n2, epoch };
    }
    return null;
  }

  /* ---------------------------------------------------------------- TLE manager */
  const tleMem = {};           // id -> { l1, l2, epoch, fetchedAt, source: "live" | "cached" }
  let inflight = null;
  const satrecCache = {};      // l1|l2 -> satrec

  function readJson(storage, key) {
    try { const s = storage && storage.getItem(key); return s ? JSON.parse(s) : null; } catch (e) { return null; }
  }
  function writeJson(storage, key, v) {
    try { if (storage) storage.setItem(key, JSON.stringify(v)); } catch (e) { /* quota / privacy mode: ignore */ }
  }
  function defaultStorage() {
    try { return global.localStorage || null; } catch (e) { return null; }
  }
  function blockedUntil(storage, now) {
    const b = readJson(storage, BLOCK_KEY);
    const until = b && typeof b === "object" ? Number(b.until) : Number(b);
    return Number.isFinite(until) && until > now ? until : 0;
  }

  // a copy from the browser or from CelesTrak never replaces newer elements from the daily file
  function hold(id, rec) {
    const cur = tleMem[id];
    if (!(cur && cur.source === "daily" && cur.epoch > rec.epoch)) tleMem[id] = rec;
  }
  /* SKY-235: the TLEs that the daily job publishes (assets/live/daily.json; the website cannot reach CelesTrak).
     Returns those of `ids` that still have no elements younger than DAILY_FRESH_MS. */
  function useDaily(data, ids, now) {
    const list = (data && data.tle) || {}, at = now == null ? Date.now() : now;
    CRAFT.forEach((c) => {
      const r = c.norad && list[c.id];
      const rec = r && parseTleText(r.l1 + "\n" + r.l2, c.norad);
      if (rec && !(tleMem[c.id] && tleMem[c.id].epoch >= rec.epoch)) tleMem[c.id] = { l1: rec.l1, l2: rec.l2, epoch: rec.epoch, fetchedAt: 0, source: "daily" };
    });
    return (ids || []).filter((id) => !(tleMem[id] && at - tleMem[id].epoch < DAILY_FRESH_MS));
  }
  /* loadTles(ids, { now, fetchImpl, storage, gapMs, sleep, timeoutMs }) -> Promise<{ [id]: "live"|"cached"|"fresh"|"none" }>
     Never throws, never logs. One batch in flight at a time (a second call waits for the first, then re-checks the cache). */
  function loadTles(ids, opts) {
    const o = opts || {};
    const run = () => loadTlesNow(ids, o);
    const p = inflight ? inflight.then(run, run) : run();
    inflight = p.then(() => null, () => null);
    return p;
  }
  async function loadTlesNow(ids, o) {
    const now = typeof o.now === "function" ? o.now : () => Date.now();
    const storage = o.storage !== undefined ? o.storage : defaultStorage();
    const fetchImpl = o.fetchImpl || (typeof global.fetch === "function" ? global.fetch.bind(global) : null);
    const gap = o.gapMs != null ? o.gapMs : FETCH_GAP_MS;
    const sleep = o.sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
    const timeoutMs = o.timeoutMs || FETCH_TIMEOUT_MS;
    const out = {};
    const cache = readJson(storage, TLE_KEY) || {};
    let blocked = blockedUntil(storage, now());
    let fetched = 0, cacheDirty = false;
    for (const id of ids || []) {
      const c = CRAFT_BY_ID[id];
      if (!c || !c.norad) continue;
      const key = String(c.norad);
      const ent = cache[key];
      const okEnt = ent && validTleLine(ent.l1, 1) && validTleLine(ent.l2, 2);
      if (okEnt && now() - ent.fetchedAt < TLE_TTL_MS) {
        hold(id, { l1: ent.l1, l2: ent.l2, epoch: ent.epoch, fetchedAt: ent.fetchedAt, source: ent.live ? "live" : "cached" });
        out[id] = "fresh";
        continue;
      }
      if (!blocked && fetchImpl && !(lastTry[key] && now() - lastTry[key] < RETRY_MS)) {
        lastTry[key] = now();
        if (fetched > 0 && gap > 0) await sleep(gap);
        fetched++;
        let res = null;
        const ctl = typeof AbortController === "function" ? new AbortController() : null;
        const timer = ctl ? setTimeout(() => { try { ctl.abort(); } catch (e) { /* ignore */ } }, timeoutMs) : 0;
        try {
          res = await fetchImpl(CELESTRAK + key + "&FORMAT=TLE", ctl ? { signal: ctl.signal, cache: "no-store", referrerPolicy: "no-referrer" } : undefined);
        } catch (e) {
          // TypeError = network / CORS failure; AbortError = timeout. Both back off for 24 h.
          blocked = now() + BLOCK_MS;
          writeJson(storage, BLOCK_KEY, { until: blocked, why: String(e && e.name || "error") });
        }
        if (timer) clearTimeout(timer);
        if (res) {
          if (res.status === 403 || res.status === 429) {
            blocked = now() + BLOCK_MS;
            writeJson(storage, BLOCK_KEY, { until: blocked, why: String(res.status) });
          } else if (res.ok) {
            let txt = "";
            try { txt = await res.text(); } catch (e) { txt = ""; }
            const rec = parseTleText(txt, c.norad);
            if (rec) {
              const e2 = { l1: rec.l1, l2: rec.l2, epoch: rec.epoch, fetchedAt: now(), live: true };
              cache[key] = e2; cacheDirty = true;
              hold(id, { l1: rec.l1, l2: rec.l2, epoch: rec.epoch, fetchedAt: e2.fetchedAt, source: "live" });
              out[id] = "live";
              continue;
            }
          }
        }
      }
      if (okEnt) { hold(id, { l1: ent.l1, l2: ent.l2, epoch: ent.epoch, fetchedAt: ent.fetchedAt, source: "cached" }); out[id] = "cached"; }
      else out[id] = "none";
    }
    if (cacheDirty) writeJson(storage, TLE_KEY, cache);
    return out;
  }
  /* Best available TLE record for a craft: live / cached from the manager, else an embedded fallback, else null. */
  function tleFor(id) {
    if (tleMem[id]) return tleMem[id];
    const c = CRAFT_BY_ID[id];
    const fb = c && FALLBACK_TLES[c.norad];
    if (fb && validTleLine(fb.l1, 1) && validTleLine(fb.l2, 2)) return { l1: fb.l1, l2: fb.l2, epoch: tleEpochMs(fb.l1), fetchedAt: 0, source: "fallback" };
    return null;
  }
  function clearTleMemory() { Object.keys(tleMem).forEach((k) => { delete tleMem[k]; }); Object.keys(lastTry).forEach((k) => { delete lastTry[k]; }); inflight = null; }

  /* ---------------------------------------------------------------- satellite.js lazy loader */
  let sgp4Promise = null;
  function ensureSgp4(src) {
    if (SAT()) return Promise.resolve(true);
    if (typeof document === "undefined") return Promise.resolve(false);
    if (sgp4Promise) return sgp4Promise;
    sgp4Promise = new Promise((resolve) => {
      try {
        const s = document.createElement("script");
        s.src = src || "./assets/vendor/satellite.min.js";
        s.async = true;
        s.onload = () => resolve(!!SAT());
        s.onerror = () => { sgp4Promise = null; resolve(false); };
        document.head.appendChild(s);
      } catch (e) { sgp4Promise = null; resolve(false); }
    });
    return sgp4Promise;
  }

  /* ---------------------------------------------------------------- near-Earth: TLE and Kepler fallback */
  function satrecOf(rec) {
    const k = rec.l1 + "|" + rec.l2;
    return satrecCache[k] || (satrecCache[k] = SAT().twoline2satrec(rec.l1, rec.l2));
  }
  /* geocentric EQJ position (km) from a TLE. TEME is treated as the true equator of date (the difference is < 20 arcsec). */
  function propagateTle(rec, date) {
    const S = SAT(), Ast = A();
    if (!S || !Ast || !rec) return null;
    const d = date instanceof Date ? date : new Date(date);
    const sr = satrecOf(rec);
    const pv = S.propagate(sr, d);
    if (!pv || !pv.position || typeof pv.position !== "object" || !Number.isFinite(pv.position.x)) return null;
    const rot = Ast.Rotation_EQD_EQJ(new Ast.AstroTime(d));
    const M = rot.rot, px = pv.position.x, py = pv.position.y, pz = pv.position.z;
    const eqjKm = [M[0][0] * px + M[0][1] * py + M[0][2] * pz, M[1][0] * px + M[1][1] * py + M[1][2] * pz, M[2][0] * px + M[2][1] * py + M[2][2] * pz];
    const r = len3(eqjKm);
    const n = sr.no; // rad/min (Kozai mean motion)
    const epoch = tleEpochMs(rec.l1);
    return {
      eqjKm, altKm: r - RE_KM, rKm: r, periodMin: (2 * Math.PI) / n, incDeg: sr.inclo * RAD,
      epoch, ageDays: (d.getTime() - epoch) / 86400e3, phaseKnown: true, teme: [pv.position.x, pv.position.y, pv.position.z],
    };
  }

  const KEPLER_EPOCH_MS = Date.UTC(2025, 0, 1);
  function solveKepler(M, e) {
    let E = M + e * Math.sin(M);
    for (let i = 0; i < 12; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    return E;
  }
  /* two-body + J2 nodal regression. el = [a km, e, i deg, raan0 deg, argp0 deg, M0 deg] at 2025-01-01. phaseKnown is false. */
  function keplerFallback(el, date) {
    const a = el[0], e = el[1], inc = el[2] * DEG;
    const n = Math.sqrt(MU_E / (a * a * a));                 // rad/s
    const p = a * (1 - e * e);
    const dt = ((date instanceof Date ? date.getTime() : +date) - KEPLER_EPOCH_MS) / 1000;
    const dOmega = -1.5 * n * J2 * Math.pow(RE_KM / p, 2) * Math.cos(inc); // rad/s
    const raan = el[3] * DEG + dOmega * dt;
    const M = mod(el[5] * DEG + n * dt, 2 * Math.PI);
    const E = solveKepler(M, e);
    const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const w = el[4] * DEG, cw = Math.cos(w), sw = Math.sin(w), ci = Math.cos(inc), si = Math.sin(inc), cO = Math.cos(raan), sO = Math.sin(raan);
    const x1 = xp * cw - yp * sw, y1 = xp * sw + yp * cw;
    const eqjKm = [x1 * cO - y1 * ci * sO, x1 * sO + y1 * ci * cO, y1 * si];
    const r = len3(eqjKm);
    return { eqjKm, altKm: r - RE_KM, rKm: r, periodMin: (2 * Math.PI / n) / 60, incDeg: el[2], epoch: NaN, ageDays: NaN, phaseKnown: false };
  }

  /* ---------------------------------------------------------------- L2, deep probes, Parker */
  /* L2 = Earth + 0.01 AU along the Sun->Earth direction. halo (deg, optional) adds the illustrative halo: two perpendicular
     sinusoids of amplitude 0.0017 and 0.0056 AU, period 182.6 d. Without a halo phase the pure L2 point is returned. */
  function l2Position(date, halo) {
    const Ast = A();
    const d = date instanceof Date ? date : new Date(date);
    const t = new Ast.AstroTime(d);
    const E = Ast.HelioVector(Ast.Body.Earth, t);
    const ev = [E.x, E.y, E.z], el = len3(ev), eh = [ev[0] / el, ev[1] / el, ev[2] / el];
    const L2 = [ev[0] + 0.01 * eh[0], ev[1] + 0.01 * eh[1], ev[2] + 0.01 * eh[2]];
    let pos = L2;
    if (halo != null && Number.isFinite(halo)) {
      let u = cross3(eh, [0, 0, 1]); const ul = len3(u); u = [u[0] / ul, u[1] / ul, u[2] / ul];
      const v = cross3(eh, u);
      const ph = (2 * Math.PI * (d.getTime() / 86400e3) / 182.6) + halo * DEG;
      const a1 = 0.0056 * Math.sin(ph), a2 = 0.0017 * Math.cos(ph);
      pos = [L2[0] + u[0] * a1 + v[0] * a2, L2[1] + u[1] * a1 + v[1] * a2, L2[2] + u[2] * a1 + v[2] * a2];
    }
    return { eqjAU: pos, earthAU: ev, centerAU: L2 };
  }
  /* linear radial extrapolation from 2025-01-01 along a fixed RA/Dec (heliocentric EQJ, AU) */
  function deepProbe(rec, date) {
    const yrs = ((date instanceof Date ? date.getTime() : +date) - KEPLER_EPOCH_MS) / (365.25 * 86400e3);
    const r = rec.r0 + rec.v * yrs, ra = rec.ra * DEG, de = rec.dec * DEG;
    return { eqjAU: [r * Math.cos(de) * Math.cos(ra), r * Math.cos(de) * Math.sin(ra), r * Math.sin(de)], rAU: r };
  }
  /* Parker Solar Probe: Kepler orbit, perihelion 2024-12-24 11:53 UTC; orientation (Omega, omega) is illustrative. */
  const PARKER = { q: 0.0459, a: 0.388, e: 0.8817, incDeg: 3.4, raanDeg: 100, argpDeg: 20, peri: Date.UTC(2024, 11, 24, 11, 53) }; // approx
  function parkerOrbit(date) {
    const P = PARKER, n = Math.sqrt(GM_SUN / (P.a * P.a * P.a));          // rad/day
    const dt = ((date instanceof Date ? date.getTime() : +date) - P.peri) / 86400e3;
    const M = mod(n * dt, 2 * Math.PI);
    const E = solveKepler(M, P.e);
    const xp = P.a * (Math.cos(E) - P.e), yp = P.a * Math.sqrt(1 - P.e * P.e) * Math.sin(E);
    const w = P.argpDeg * DEG, i = P.incDeg * DEG, O = P.raanDeg * DEG;
    const x1 = xp * Math.cos(w) - yp * Math.sin(w), y1 = xp * Math.sin(w) + yp * Math.cos(w);
    const ecl = [x1 * Math.cos(O) - y1 * Math.cos(i) * Math.sin(O), x1 * Math.sin(O) + y1 * Math.cos(i) * Math.cos(O), y1 * Math.sin(i)];
    return { eqjAU: ecl2eqj(ecl), rAU: len3(ecl), periodDays: 2 * Math.PI / n, perihelion: P.peri };
  }
  function lightTimeText(rAU, lang) {
    const s = rAU * AU_LIGHT_SEC;
    if (rAU >= LIGHT_DAY_AU * 0.995) return lang === "en" ? "≈ 1 light-day" : "≈ 1 ngày ánh sáng";
    if (s >= 3600) return (s / 3600).toFixed(1) + (lang === "en" ? " h" : " giờ");
    if (s >= 60) return (s / 60).toFixed(1) + (lang === "en" ? " min" : " phút");
    return Math.round(s) + (lang === "en" ? " s" : " giây");
  }

  /* ---------------------------------------------------------------- unified state */
  /* craftState(id, date) -> { id, kind, frame: "geo"|"helio", eqj (km | AU), accuracy, ... }.
     accuracy: "live" | "daily" | "cached" | "fallback" (near-Earth Kepler / embedded TLE) | "l2" | "deep" | "helio". */
  function craftState(id, date) {
    const c = CRAFT_BY_ID[id];
    if (!c) return null;
    const d = date instanceof Date ? date : new Date(date);
    if (c.kind === "leo" || c.kind === "heo") {
      const tle = SAT() && A() ? tleFor(id) : null;
      let st = null, acc = "fallback", src = "";
      if (tle) {
        try { st = propagateTle(tle, d); } catch (e) { st = null; }
        if (st) {
          src = tle.source;
          acc = tle.source === "live" || tle.source === "cached" || tle.source === "daily" ? tle.source : "fallback";
          // a TLE decades out of date is no better than the Kepler fallback
          if (Math.abs(st.ageDays) > 60 || st.altKm < 120) { st = null; acc = "fallback"; src = ""; }
        }
      }
      if (!st) { st = keplerFallback(c.el, d); acc = "fallback"; src = ""; }
      return Object.assign({ id, kind: c.kind, frame: "geo", eqj: st.eqjKm, accuracy: acc, source: src, stale: !!st.phaseKnown && st.ageDays > STALE_DAYS }, st);
    }
    if (c.kind === "l2") {
      const l = l2Position(d, c.halo != null ? c.halo : 0);
      const dE = Math.hypot(l.eqjAU[0] - l.earthAU[0], l.eqjAU[1] - l.earthAU[1], l.eqjAU[2] - l.earthAU[2]);
      return { id, kind: "l2", frame: "helio", eqj: l.eqjAU, earthAU: l.earthAU, accuracy: "l2", phaseKnown: false, rAU: len3(l.eqjAU), fromEarthKm: dE * AU_KM };
    }
    if (c.kind === "escape") {
      const p = deepProbe(c.probe, d);
      return { id, kind: "escape", frame: "helio", eqj: p.eqjAU, accuracy: "deep", phaseKnown: true, rAU: p.rAU, lightDay: p.rAU >= LIGHT_DAY_AU - 1.1 };
    }
    if (c.kind === "helio") {
      const p = parkerOrbit(d);
      return { id, kind: "helio", frame: "helio", eqj: p.eqjAU, accuracy: "helio", phaseKnown: false, rAU: p.rAU, periodDays: p.periodDays };
    }
    return null;
  }

  /* orbit-view radius: LEO true scale, HEO compressed (r' = r < 1.5 ? r : 1.5 + 2.2 ln(r / 1.5)), radii in Earth radii */
  function compressR(r) { return r < 1.5 ? r : 1.5 + 2.2 * Math.log(r / 1.5); }
  function orbitViewPos(st) {
    const k = RE_KM, r = st.rKm / k, rc = compressR(r), s = rc / r;
    return [st.eqj[0] / k * s, st.eqj[1] / k * s, st.eqj[2] / k * s];
  }
  /* one period of the selected craft's track, in the same compressed units (geo craft only) */
  function trackPoints(id, date, n) {
    const c = CRAFT_BY_ID[id];
    if (!c || (c.kind !== "leo" && c.kind !== "heo")) return null;
    const d0 = date instanceof Date ? date.getTime() : +date;
    const s0 = craftState(id, new Date(d0));
    if (!s0) return null;
    const T = s0.periodMin * 60e3, N = n || 180, out = new Float32Array((N + 1) * 3);
    for (let i = 0; i <= N; i++) {
      const s = craftState(id, new Date(d0 + (T * i) / N));
      const p = orbitViewPos(s);
      out[i * 3] = p[0]; out[i * 3 + 1] = p[1]; out[i * 3 + 2] = p[2];
    }
    return out;
  }

  /* ---------------------------------------------------------------- sky: topocentric position and passes */
  function sunVectorEqj(d) {
    const Ast = A();
    const v = Ast.GeoVector(Ast.Body.Sun, new Ast.AstroTime(d), true);
    return [v.x, v.y, v.z];
  }
  function sunAltDeg(d, lat, lon) {
    const Ast = A();
    const obs = new Ast.Observer(lat, lon, 0), t = new Ast.AstroTime(d);
    const eq = Ast.Equator(Ast.Body.Sun, t, obs, true, true);
    return Ast.Horizon(t, obs, eq.ra, eq.dec, "normal").altitude;
  }
  /* az / el (deg), range (km) of a TLE-propagated craft seen from (lat, lon, heightKm), plus sunlit / dark-observer flags */
  function topocentric(id, date, lat, lon, heightKm) {
    const S = SAT();
    const tle = S ? tleFor(id) : null;
    if (!tle) return null;
    const d = date instanceof Date ? date : new Date(date);
    const sr = satrecOf(tle);
    const pv = S.propagate(sr, d);
    if (!pv || !pv.position || typeof pv.position !== "object" || !Number.isFinite(pv.position.x)) return null;
    const gmst = S.gstime(d);
    const ecf = S.eciToEcf(pv.position, gmst);
    const la = S.ecfToLookAngles({ longitude: lon * DEG, latitude: lat * DEG, height: heightKm || 0 }, ecf);
    return { az: mod(la.azimuth * RAD, 360), el: la.elevation * RAD, rangeKm: la.rangeSat, eci: pv.position, ageDays: (d.getTime() - tleEpochMs(tle.l1)) / 86400e3, source: tle.source };
  }
  function sunlit(eci, d) {
    const s = sunVectorEqj(d), sl = len3(s), sh = [s[0] / sl, s[1] / sl, s[2] / sl];
    const p = [eci.x, eci.y, eci.z], along = dot3(p, sh);
    if (along > 0) return true;
    const perp = Math.sqrt(Math.max(0, dot3(p, p) - along * along));
    return perp > RE_KM;
  }
  const DIRS8 = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  function dir8(az) { return DIRS8[Math.round(mod(az, 360) / 45) % 8]; }
  /* Next pass above the horizon within 24 h: step 30 s, refine rise / set by bisection. Returns null without a TLE. */
  function nextPass(id, observer, now) {
    const lat = observer.lat, lon = observer.lon, h = observer.heightKm || 0;
    const t0 = (now instanceof Date ? now.getTime() : +now);
    const el = (ms) => { const t = topocentric(id, new Date(ms), lat, lon, h); return t ? t : null; };
    const first = el(t0);
    if (!first) return null;
    const step = 30000, end = t0 + 24 * 3600e3;
    let prev = first, prevMs = t0, riseMs = null;
    if (first.el > 0) riseMs = t0;        // already up: the pass is in progress
    let maxEl = first.el > 0 ? first.el : -90, maxMs = t0, setMs = null;
    for (let ms = t0 + step; ms <= end; ms += step) {
      const cur = el(ms);
      if (!cur) return null;
      if (riseMs == null) {
        if (prev.el <= 0 && cur.el > 0) {
          let lo = prevMs, hi = ms;
          for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; const m = el(mid); if (m && m.el > 0) hi = mid; else lo = mid; }
          riseMs = hi; maxEl = cur.el; maxMs = ms;
        }
      } else {
        if (cur.el > maxEl) { maxEl = cur.el; maxMs = ms; }
        if (prev.el > 0 && cur.el <= 0) {
          let lo = prevMs, hi = ms;
          for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; const m = el(mid); if (m && m.el > 0) lo = mid; else hi = mid; }
          setMs = lo;
          break;
        }
      }
      prev = cur; prevMs = ms;
    }
    if (riseMs == null) return null;
    const rt = el(riseMs), st = setMs != null ? el(setMs) : null, mt = el(maxMs);
    let visible = false;
    try { visible = !!mt && mt.el > 10 && sunAltDeg(new Date(maxMs), lat, lon) < -6 && sunlit(mt.eci, new Date(maxMs)); } catch (e) { visible = false; }
    return {
      rise: riseMs, set: setMs, max: maxMs, maxAlt: maxEl, azRise: rt ? rt.az : NaN, azSet: st ? st.az : NaN,
      dirRise: rt ? dir8(rt.az) : "", dirSet: st ? dir8(st.az) : "", inProgress: riseMs === t0 && first.el > 0, visible, source: first.source,
    };
  }

  /* ---------------------------------------------------------------- accuracy badge */
  function ymd(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function badgeInfo(st, lang) {
    const en = lang === "en";
    if (!st) return { key: "none", text: "" };
    if (st.accuracy === "live") return { key: "live", text: en ? `🛰 Live TLE (epoch ${ymd(st.epoch)})` : `🛰 TLE trực tiếp (epoch ${ymd(st.epoch)})` };
    if (st.accuracy === "daily") {
      const d = ymd(st.epoch);
      return { key: "daily", text: (en ? `🛰 TLE of ${d}` : `🛰 TLE ngày ${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`) + (st.stale ? (en ? " ⚠ old" : " ⚠ cũ") : "") };
    }
    if (st.accuracy === "cached") {
      const n = Math.max(0, Math.round(st.ageDays));
      return { key: "cached", text: (en ? `Cached TLE, ${n} days old` : `TLE lưu tạm, ${n} ngày tuổi`) + (st.stale ? (en ? " ⚠ old" : " ⚠ cũ") : "") };
    }
    if (st.accuracy === "l2") return { key: "l2", text: en ? "Halo orbit around L2 (illustrative)" : "Quỹ đạo halo quanh L2 (minh họa)" };
    if (st.accuracy === "deep") return { key: "deep", text: en ? "Linear extrapolation from Jan 2025" : "Ngoại suy tuyến tính từ 01/2025" };
    if (st.accuracy === "helio") return { key: "helio", text: en ? "Illustrative orbit orientation (shape and period are real)" : "Hướng quỹ đạo chỉ minh họa (hình dạng và chu kỳ là thật)" };
    return { key: "fallback", text: en ? "⚠ Approximate orbit — position illustrative" : "⚠ Quỹ đạo gần đúng — vị trí chỉ minh họa" };
  }

  const api = {
    CRAFT, CRAFT_BY_ID, OBSERVATORIES, OBS_BY_ID, FALLBACK_TLES, PARKER,
    CONST: { AU_KM, RE_KM, LIGHT_DAY_AU, TLE_KEY, BLOCK_KEY, TLE_TTL_MS, BLOCK_MS, STALE_DAYS, CELESTRAK },
    tleChecksum, validTleLine, tleEpochMs, parseTleText, loadTles, useDaily, tleFor, clearTleMemory, ensureSgp4,
    propagateTle, keplerFallback, l2Position, deepProbe, parkerOrbit, lightTimeText,
    craftState, compressR, orbitViewPos, trackPoints, topocentric, sunlit, sunAltDeg, nextPass, dir8, badgeInfo,
    ecl2eqj, eqj2ecl,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkySpacecraft = api;
})(typeof window !== "undefined" ? window : globalThis);
