/* SkyCosmos (SKY-061): the history of the universe, from the Planck time to 10^14 years.
   Expansion: flat ΛCDM with radiation, Planck 2018 (TT,TE,EE+lowE+lensing+BAO, Table 2 last column):
   H0 = 67.66 km/s/Mpc, Ωm = 0.3111, T0 = 2.7255 K (Fixsen 2009), Ωr = Ωγ(1 + 0.2271·3.046) (massless ν).
   t(a) = ∫ da / (a H(a)), integrated once in ln a; before a = 1e-10 (t ≈ 0.24 s) radiation only, a ∝ √t;
   after a = 60 de Sitter growth at H0√ΩΛ. T = T0 / a (photon temperature; ignores the e± annihilation and the
   larger g* before ~1 s, a factor ≲ 1.4 there: shown as ≈).
   Epochs carry published times with sources; `approx` marks estimates, `hypo` untested theory.
   Times are seconds since the Big Bang. Pure: module.exports under node, window.SkyCosmos in the browser. */
(function (global) {
  "use strict";
  const YR = 365.25 * 86400, MPC_KM = 3.0856775814913673e19;
  const H0_KMS = 67.66, OM = 0.3111, T0 = 2.7255, NEFF = 3.046;
  const h = H0_KMS / 100;
  const OG = 2.4728e-5 * Math.pow(T0 / 2.7255, 4) / (h * h);   // Ωγ h² = 2.4728e-5 at T0 = 2.7255 K
  const OR = OG * (1 + 0.22711 * NEFF);
  const OL = 1 - OM - OR;
  const H0 = H0_KMS / MPC_KM;                                       // s^-1
  const HL = H0 * Math.sqrt(OL);

  function H(a) { return H0 * Math.sqrt(OR / (a * a * a * a) + OM / (a * a * a) + OL); }

  // t(ln a) table
  const X0 = Math.log(1e-10), X1 = Math.log(60), N = 6000, DX = (X1 - X0) / N;
  const TX = new Float64Array(N + 1);
  TX[0] = Math.exp(2 * X0) / (2 * H0 * Math.sqrt(OR));
  for (let i = 1; i <= N; i++) {
    const xa = X0 + (i - 1) * DX, xb = xa + DX;
    TX[i] = TX[i - 1] + 0.5 * DX * (1 / H(Math.exp(xa)) + 1 / H(Math.exp(xb)));
  }
  function tOfA(a) {
    const x = Math.log(a);
    if (x <= X0) return a * a / (2 * H0 * Math.sqrt(OR));
    if (x >= X1) return TX[N] + (x - X1) / HL;
    const f = (x - X0) / DX, i = Math.floor(f);
    return TX[i] + (TX[i + 1] - TX[i]) * (f - i);
  }
  function lnAOfT(t) {
    if (t <= TX[0]) return 0.5 * Math.log(2 * H0 * Math.sqrt(OR) * Math.max(t, 1e-300));
    if (t >= TX[N]) return X1 + HL * (t - TX[N]);
    let lo = 0, hi = N;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (TX[m] <= t) lo = m; else hi = m; }
    const lt = Math.log(t), l0 = Math.log(TX[lo]), l1 = Math.log(TX[hi]);
    return X0 + DX * (lo + (lt - l0) / (l1 - l0));
  }
  const tOfZ = (z) => tOfA(1 / (1 + z));
  const NOW_S = tOfA(1);
  const ageGyr = () => NOW_S / YR / 1e9;
  const zOfT = (t) => Math.exp(-lnAOfT(t)) - 1;
  const tempK = (t) => T0 * Math.exp(-lnAOfT(t));
  const zEq = () => OM / OR - 1;                                   // matter = radiation
  const zLambdaEq = () => Math.cbrt(OL / OM) - 1;                   // dark energy = matter
  const zAccel = () => Math.cbrt(2 * OL / OM) - 1;                  // q = 0 (radiation negligible there)

  /* ---- slider: log time early, linear Gyr for the last 12.8 Gyr and the next 10, log again to 10^14 yr ---- */
  const U_MAX = 1000, U_NOW = 760;
  const AGE_YR = NOW_S / YR, L0 = Math.log10(1e-43 / YR), LE0 = Math.log10(AGE_YR + 10e9);
  const SEG = [
    { u0: 0, u1: 160, kind: "log", v0: L0, v1: 0 },
    { u0: 160, u1: 360, kind: "log", v0: 0, v1: 9 },
    { u0: 360, u1: U_NOW, kind: "lin", v0: 1e9, v1: AGE_YR },
    { u0: U_NOW, u1: 900, kind: "lin", v0: AGE_YR, v1: AGE_YR + 10e9 },
    { u0: 900, u1: U_MAX, kind: "log", v0: LE0, v1: 14 },
  ];
  function tOfU(u) {
    u = Math.max(0, Math.min(U_MAX, u));
    for (let i = 0; i < SEG.length; i++) {
      const s = SEG[i];
      if (u <= s.u1 || i === SEG.length - 1) {
        const f = (u - s.u0) / (s.u1 - s.u0), v = s.v0 + (s.v1 - s.v0) * f;
        if (u === U_NOW) return NOW_S;
        return (s.kind === "log" ? Math.pow(10, v) : v) * YR;
      }
    }
    return NOW_S;
  }
  function uOfT(t) {
    const y = t / YR;
    for (let i = 0; i < SEG.length; i++) {
      const s = SEG[i], v = s.kind === "log" ? Math.log10(Math.max(y, 1e-300)) : y;
      if (v <= s.v1 || i === SEG.length - 1) return Math.max(0, Math.min(U_MAX, s.u0 + (s.u1 - s.u0) * (v - s.v0) / (s.v1 - s.v0)));
    }
    return U_MAX;
  }

  /* ---- epochs ---- */
  const ago = (yr) => NOW_S - yr * YR;
  const ahead = (yr) => NOW_S + yr * YR;
  const E = (id, t, vi, en, src, flags) => Object.assign({ id, t, vi: { name: vi[0], desc: vi[1] }, en: { name: en[0], desc: en[1] }, src }, flags || {});
  const EPOCHS = [
    E("planck", 1e-43, ["Kỷ Planck", "Mọi lực còn hợp nhất, nhiệt độ ~10³² K. Vật lý hiện nay chưa mô tả được: cần một lý thuyết hấp dẫn lượng tử."],
      ["Planck era", "All forces still unified, ~10³² K. Today's physics cannot describe it: it needs a quantum theory of gravity."], "Kolb & Turner, The Early Universe (1990)", { hypo: true }),
    E("inflation", 1e-36, ["Lạm phát", "Giả thuyết: không gian phình ra ít nhất 10²⁶ lần trong ~10⁻³² giây, làm vũ trụ phẳng và đồng đều; những gợn lượng tử nhỏ thành mầm của mọi thiên hà. Chưa kiểm chứng trực tiếp."],
      ["Inflation", "Hypothesis: space grows at least 10²⁶-fold in ~10⁻³² s, making the universe flat and even; tiny quantum ripples become the seeds of every galaxy. Not directly confirmed."], "Guth 1981; Planck 2018 X (constraints on inflation)", { hypo: true }),
    E("electroweak", 1e-12, ["Lực điện yếu tách ra", "~10¹⁵ K: trường Higgs cho các hạt khối lượng; lực điện từ và lực yếu tách nhau. Năng lượng này đã đạt được ở máy gia tốc LHC."],
      ["Electroweak split", "~10¹⁵ K: the Higgs field gives particles mass; electromagnetism and the weak force part. The LHC reaches these energies."], "Standard Model; ATLAS & CMS 2012 (Higgs boson)"),
    E("hadrons", 2e-5, ["Quark thành proton, neutron", "~2×10¹² K (≈156 MeV): biển quark–gluon nguội đi, quark bị nhốt vào proton và neutron."],
      ["Quarks become protons and neutrons", "~2×10¹² K (≈156 MeV): the quark–gluon sea cools and quarks are locked into protons and neutrons."], "HotQCD 2019 (lattice QCD, Tc ≈ 156 MeV)"),
    E("neutrinos", 1, ["Neutrino tách ra", "~10¹⁰ K: neutrino ngừng va chạm và bay tự do; hôm nay chúng vẫn còn, lạnh 1,95 K (chưa đo được trực tiếp)."],
      ["Neutrinos decouple", "~10¹⁰ K: neutrinos stop colliding and stream freely; they are still here today at 1.95 K (not yet detected directly)."], "Kolb & Turner 1990; Planck 2018 (N_eff = 2.99 ± 0.17)"),
    E("bbn", 180, ["Tổng hợp hạt nhân", "Trong khoảng 3 đến 20 phút, proton và neutron kết thành hạt nhân: ~75% hydro, ~25% heli (theo khối lượng), vết deuteri và liti. Đo được và khớp lý thuyết."],
      ["Nucleosynthesis", "From about 3 to 20 minutes, protons and neutrons fuse into nuclei: ~75% hydrogen, ~25% helium by mass, traces of deuterium and lithium. Measured, and it matches."], "Fields et al. 2020 (BBN); Planck 2018 (Y_p = 0.245)"),
    E("equality", tOfZ(zEq()), ["Vật chất lấn át bức xạ", "Từ đây vật chất (phần lớn là vật chất tối) nặng hơn ánh sáng: các vùng đậm đặc bắt đầu co lại nhanh hơn."],
      ["Matter overtakes radiation", "From here matter (mostly dark matter) outweighs light: dense regions start to collapse faster."], "Planck 2018 (z_eq ≈ 3400), computed here"),
    E("cmb", tOfZ(1089.9), ["Bức xạ nền vũ trụ", "~3000 K: electron gắn vào hạt nhân thành nguyên tử, vũ trụ trở nên trong suốt. Ánh sáng lúc đó vẫn còn đến ta hôm nay: bức xạ nền vi sóng 2,7 K."],
      ["Cosmic microwave background", "~3000 K: electrons join nuclei into atoms and the universe turns transparent. That light still reaches us today: the 2.7 K microwave background."], "Planck 2018 (z* = 1089.9), computed here"),
    E("darkages", 1e6 * YR, ["Thời kỳ tối", "Chưa có ngôi sao nào. Ánh sáng nền đỏ dần rồi thành hồng ngoại; khí hydro và heli tụ dần theo mạng vật chất tối."],
      ["Dark ages", "No stars yet. The background light reddens into the infrared; hydrogen and helium gather along the dark-matter web."], "Loeb & Furlanetto, The First Galaxies (2013)"),
    E("firststars", 1e8 * YR, ["Những ngôi sao đầu tiên", "Khoảng 100–200 triệu năm: các sao khổng lồ chỉ có hydro và heli bừng sáng trong những nút đặc nhất. Chưa quan sát trực tiếp được."],
      ["First stars", "Around 100–200 million years: giant stars of pure hydrogen and helium light up in the densest knots. Not yet observed directly."], "Bromm 2013 (review)", { approx: true }),
    E("firstgalaxy", tOfZ(14.44), ["Thiên hà xa nhất đã xác nhận", "MoM-z14 (z = 14,44), thấy bằng kính James Webb: đã sáng rực chỉ ~280 triệu năm sau Big Bang."],
      ["Farthest confirmed galaxy", "MoM-z14 (z = 14.44), seen by the James Webb telescope: already bright ~280 million years after the Big Bang."], "Naidu et al. 2025 (JWST)"),
    E("milkyway", ago(13e9), ["Ngân Hà bắt đầu thành hình", "Những sao già nhất của đĩa dày Ngân Hà ra đời khoảng 13 tỷ năm trước."],
      ["The Milky Way takes shape", "The oldest stars of the Milky Way's thick disc formed about 13 billion years ago."], "Xiang & Rix 2022 (Nature)", { approx: true }),
    E("reionization", tOfZ(5.5), ["Tái ion hóa xong", "Ánh sáng tử ngoại của sao và thiên hà đã ion hóa lại toàn bộ hydro giữa các thiên hà: vũ trụ trong suốt với ánh sáng nhìn thấy."],
      ["Reionization complete", "Ultraviolet light from stars and galaxies has ionised all the hydrogen between galaxies again: space is clear to visible light."], "Bosman et al. 2022 (z ≈ 5.3)", { approx: true }),
    E("noon", tOfZ(2), ["Đỉnh sinh sao", "Vũ trụ sinh sao nhiều nhất, gấp ~10 lần hôm nay."],
      ["Cosmic noon", "The universe forms stars fastest, ~10 times today's rate."], "Madau & Dickinson 2014 (peak z ≈ 1.9)"),
    E("accel", tOfZ(zAccel()), ["Giãn nở bắt đầu tăng tốc", "Năng lượng tối thắng lực hút của vật chất: các thiên hà xa lùi ra ngày càng nhanh."],
      ["Expansion starts to accelerate", "Dark energy beats the pull of matter: distant galaxies recede ever faster."], "Riess 1998, Perlmutter 1999; Planck 2018, computed here"),
    E("sun", ago(4.5673e9), ["Mặt Trời ra đời", "Một đám mây khí trong Ngân Hà co lại: Mặt Trời bừng sáng giữa một đĩa bụi khí, nơi các hành tinh sẽ hình thành."],
      ["The Sun is born", "A gas cloud in the Milky Way collapses: the Sun lights up inside a disc of gas and dust where the planets will form."], "Connelly et al. 2012 (4567.3 Myr, oldest meteorite grains)"),
    E("earth", ago(4.51e9), ["Trái Đất và Mặt Trăng", "Trái Đất lớn dần từ các mảnh đá; một vụ va chạm cỡ Sao Hỏa văng ra vật chất tạo thành Mặt Trăng."],
      ["Earth and the Moon", "Earth grows from rocky debris; an impact the size of Mars throws out the material that becomes the Moon."], "Barboni et al. 2017 (Moon ≥ 4.51 Gyr)", { approx: true }),
    E("life", ago(3.7e9), ["Sự sống đầu tiên", "Dấu vết sự sống sớm nhất được chấp nhận rộng rãi: vi khuẩn trong đá cổ ~3,5–3,7 tỷ năm (còn tranh luận)."],
      ["First life", "The earliest widely accepted traces of life: microbes in rocks ~3.5–3.7 billion years old (still debated)."], "Nutman et al. 2016; Allwood et al. 2006", { approx: true }),
    E("lambda", tOfZ(zLambdaEq()), ["Năng lượng tối chiếm ưu thế", "Năng lượng tối vượt vật chất: từ đây nó quyết định tương lai của vũ trụ."],
      ["Dark energy takes over", "Dark energy outweighs matter: from here on it decides the universe's future."], "Planck 2018, computed here"),
    E("oxygen", ago(2.4e9), ["Khí quyển có oxy", "Vi khuẩn lam quang hợp làm oxy tích tụ trong khí quyển Trái Đất."],
      ["Oxygen in the air", "Photosynthesising cyanobacteria build up oxygen in Earth's atmosphere."], "Lyons, Reinhard & Planavsky 2014 (Nature)", { approx: true }),
    E("cambrian", ago(538.8e6), ["Bùng nổ kỷ Cambri", "Động vật nhiều tế bào đa dạng hẳn lên trong vài chục triệu năm."],
      ["Cambrian explosion", "Animal life diversifies within a few tens of millions of years."], "ICS Chronostratigraphic Chart 2023 (538.8 Ma)"),
    E("dinos", ago(66.04e6), ["Khủng long tuyệt chủng", "Thiên thạch Chicxulub kết thúc kỷ Phấn Trắng; thú có vú lên ngôi."],
      ["Dinosaurs wiped out", "The Chicxulub impact ends the Cretaceous; mammals take over."], "Renne et al. 2013 (66.04 Ma)"),
    E("humans", ago(3e5), ["Con người xuất hiện", "Homo sapiens xuất hiện ở châu Phi khoảng 300 nghìn năm trước."],
      ["Humans appear", "Homo sapiens appears in Africa about 300,000 years ago."], "Hublin et al. 2017 (Jebel Irhoud)", { approx: true }),
    E("now", NOW_S, ["Hôm nay", "13,79 tỷ năm sau Big Bang. Bạn đang ở đây."],
      ["Today", "13.79 billion years after the Big Bang. You are here."], "Planck 2018 (13.787 ± 0.020 Gyr)"),
    E("oceans", ahead(1e9), ["Biển cạn", "Mặt Trời sáng thêm ~10%: Trái Đất quá nóng, đại dương bốc hơi dần (ước tính ~1–1,5 tỷ năm)."],
      ["Oceans lost", "The Sun is ~10% brighter: Earth overheats and its oceans boil away (estimate ~1–1.5 billion years)."], "Wolf & Toon 2015", { approx: true }),
    E("andromeda", ahead(4.5e9), ["Ngân Hà gặp Andromeda?", "Andromeda đang tiến lại 110 km/s. Mô phỏng mới nhất: chỉ khoảng 50% khả năng hai thiên hà hợp nhất trong 10 tỷ năm tới."],
      ["Milky Way meets Andromeda?", "Andromeda approaches at 110 km/s. The latest simulations give only about a 50% chance that the two merge in the next 10 billion years."], "Sawala et al. 2025 (Nature Astronomy); van der Marel et al. 2012", { approx: true }),
    E("subgiant", ahead(5e9), ["Mặt Trời cạn hydro ở lõi", "Mặt Trời rời dãy chính, phình to và đỏ dần."],
      ["The Sun's core runs out of hydrogen", "The Sun leaves the main sequence and swells and reddens."], "Schröder & Smith 2008", { approx: true }),
    E("redgiant", ahead(7.59e9), ["Sao khổng lồ đỏ", "Mặt Trời phình tới ~1,2 AU, sáng ~2700 lần: nuốt Sao Thủy, Sao Kim và rất có thể cả Trái Đất (lực triều kéo Trái Đất vào)."],
      ["Red giant", "The Sun swells to ~1.2 AU and ~2700 times brighter: it swallows Mercury, Venus and very likely Earth (tides drag Earth in)."], "Schröder & Smith 2008 (MNRAS 386, 155)"),
    E("whitedwarf", ahead(7.8e9), ["Tinh vân hành tinh, sao lùn trắng", "Lớp vỏ thổi ra thành tinh vân phát sáng; lõi còn lại là sao lùn trắng ~0,54 khối lượng Mặt Trời, cỡ Trái Đất, nguội dần mãi mãi."],
      ["Planetary nebula, white dwarf", "The envelope blows off as a glowing nebula; the core left is a white dwarf of ~0.54 solar masses, Earth-sized, cooling forever."], "Schröder & Smith 2008; Cummings et al. 2018", { approx: true }),
    E("laststars", 1e14 * YR, ["Những ngôi sao cuối cùng tắt", "Khí để sinh sao cạn; sao lùn đỏ cuối cùng tắt sau ~10¹⁴ năm. Vũ trụ chỉ còn sao lùn trắng nguội, sao neutron và hố đen."],
      ["The last stars go out", "Star-forming gas runs out; the last red dwarfs die after ~10¹⁴ years. Only cold white dwarfs, neutron stars and black holes remain."], "Adams & Laughlin 1997 (Rev. Mod. Phys.)", { approx: true }),
  ];
  function epochAt(t) {
    let k = 0;
    for (let i = 0; i < EPOCHS.length; i++) if (EPOCHS[i].t <= t) k = i;
    return EPOCHS[k];
  }

  /* ---- "10⁻³⁶ giây", "3 phút", "380 nghìn năm", "13,79 tỷ năm" ---- */
  const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
  const sup = (n) => String(n).split("").map((c) => SUP[c] || c).join("");
  function sig(v, n, lang) {
    const r = Number(v.toPrecision(n));
    const s = String(r >= 100 ? Math.round(r) : r);
    return lang === "vi" ? s.replace(".", ",") : s;
  }
  function pow10(v, unit, lang) {
    const e = Math.floor(Math.log10(v) + 1e-9), m = v / Math.pow(10, e), mr = Math.round(m * 10) / 10;
    if (mr >= 9.95) return "10" + sup(e + 1) + " " + unit;
    return (mr === 1 ? "" : sig(mr, 2, lang) + "×") + "10" + sup(e) + " " + unit;
  }
  function fmtTime(t, lang) {
    const vi = lang !== "en", y = t / YR;
    const U = vi ? { s: "giây", m: "phút", h: "giờ", d: "ngày", y: "năm", k: "nghìn năm", M: "triệu năm", G: "tỷ năm" }
      : { s: "seconds", m: "minutes", h: "hours", d: "days", y: "years", k: "thousand years", M: "million years", G: "billion years" };
    if (t < 1) return pow10(t, U.s, lang);
    if (t < 60) return sig(t, 2, lang) + " " + U.s;
    if (t < 3600) return sig(t / 60, 2, lang) + " " + U.m;
    if (t < 86400) return sig(t / 3600, 2, lang) + " " + U.h;
    if (y < 1) return sig(t / 86400, 2, lang) + " " + U.d;
    if (y < 1e3) return sig(y, 3, lang) + " " + U.y;
    if (y < 1e6) return sig(y / 1e3, 3, lang) + " " + U.k;
    if (y < 1e9) return sig(y / 1e6, 3, lang) + " " + U.M;
    if (y < 1e12) { const g = Math.round(y / 1e7) / 100; return (vi ? String(g).replace(".", ",") : String(g)) + " " + U.G; }
    return pow10(y, U.y, lang);
  }

  const api = { YR, P: { H0: H0_KMS, Om: OM, Or: OR, OL, T0 }, tOfA, lnAOfT, tOfZ, zOfT, tempK, zEq, zLambdaEq, zAccel, ageGyr, NOW_S,
    U_MAX, U_NOW, tOfU, uOfT, EPOCHS, epochAt, fmtTime };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkyCosmos = api;
})(typeof window !== "undefined" ? window : globalThis);
