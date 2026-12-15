/* ==========================================================================
   SKYWARD v3.6 — Offline 2-Layer Cosmic Sonification & Audio Engine
   Layer 1: Ambient harmonic space pad (safe for Ceiling Mode + Sleep Timer)
   Layer 2: 14 Astrophysics & Planetary Audio Modes — Nebulae (NGC 7293 Helix,
            M16 Pillars, M42 Orion, M57 Ring), Black Holes (Perseus B♭),
            Planets & Sun (Saturn SKR, Jupiter, Mars Wind, Neptune, Sun, Earth),
            and Pulsars/Gravitational Waves (Crab 30.2Hz, MSP 716Hz, GW Chirp)
   ========================================================================== */
(function (global) {
  "use strict";

  const SOUND_CATALOG = [
    {
      id: "ngc7293",
      category: "nebula_bh",
      icon: "👁",
      nameVi: "NGC 7293 — Tinh vân Xoắn Ốc",
      nameEn: "NGC 7293 — Helix Nebula",
      shortVi: "NGC 7293 (Xoắn Ốc)",
      shortEn: "NGC 7293 (Helix)",
      descVi: "Tinh vân hành tinh gần nhất (~650 năm ánh sáng): sao lùn trắng ~120.000 K ở tâm, vầng tử ngoại và vỏ bụi hồng ngoại. NASA từng chuyển ảnh đa phổ của các tinh vân như thế này thành âm thanh; bản ở đây là âm thanh tổng hợp gợi lại cảm giác đó, không phải dữ liệu đo.",
      descEn: "The nearest planetary nebula (~650 ly): a ~120,000 K central white dwarf, an ultraviolet halo and an infrared dust shell. NASA has turned multi-wavelength images of nebulae like this into sound; this track is a synthesized impression of that idea, not measured data.",
      provenance: "illustrative",
      inspiredBy: { vi: "các bản chuyển ảnh đa phổ thành âm thanh của NASA (Chandra, Hubble, Spitzer)", en: "Multi-wavelength image sonification (Chandra + Hubble + Spitzer)" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo các bản chuyển ảnh đa phổ thành âm thanh của NASA (Chandra, Hubble, Spitzer)",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by Multi-wavelength image sonification (Chandra + Hubble + Spitzer)",
    },
    {
      id: "perseus_bh",
      category: "nebula_bh",
      icon: "🕳",
      nameVi: "Hố đen cụm Perseus (B♭ -57 quãng 8)",
      nameEn: "Perseus Black Hole (B♭ -57 Octaves)",
      shortVi: "Hố đen Perseus B♭",
      shortEn: "Perseus BH (B♭)",
      descVi: "Sóng áp suất lan truyền trong khí nóng quanh hố đen siêu khối lượng cụm Perseus có tần số gốc B♭ thấp hơn 57 quãng tám — được NASA dịch âm cao lên để tai người nghe được tiếng gầm rợn lạnh từ lõi thiên hà.",
      descEn: "NASA Chandra X-ray pressure ripples moving through hot cluster gas start 57 octaves below middle C; rescaled upward as a dark B♭ sub-drone pulsing through cosmic plasma.",
      provenance: "illustrative",
      inspiredBy: { vi: "bản chuyển sóng áp suất X-quang Chandra thành âm thanh (nâng 57–58 quãng tám)", en: "Chandra X-ray pressure-wave sonification (+57/+58 octaves)" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo bản chuyển sóng áp suất X-quang Chandra thành âm thanh (nâng 57–58 quãng tám)",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by Chandra X-ray pressure-wave sonification (+57/+58 octaves)",
    },
    {
      id: "pillars_m16",
      category: "nebula_bh",
      icon: "🏛",
      nameVi: "Cột Sáng Tạo — M16 Đại Bàng",
      nameEn: "Pillars of Creation — M16 Eagle",
      shortVi: "M16 Cột Sáng Tạo",
      shortEn: "M16 Pillars",
      descVi: "Quét dọc các cột khí hydro khổng lồ cao nhiều năm ánh sáng: mây bụi lạnh tạo nền âm trầm huyền ảo, còn các ngôi sao sơ sinh ở đỉnh cột vang lên thành tiếng chuông thủy tinh trong vắt.",
      descEn: "Horizontal scan across light-year-tall gas columns: dense dust pillars generate bowed ambient tones while newborn embedded stars chime brightly at X-ray & infrared peaks.",
      provenance: "illustrative",
      inspiredBy: { vi: "bản quét ảnh đa dải Hubble, Webb và Chandra dọc theo các cột khí", en: "Hubble + Webb + Chandra multi-band height scan" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo bản quét ảnh đa dải Hubble, Webb và Chandra dọc theo các cột khí",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by Hubble + Webb + Chandra multi-band height scan",
    },
    {
      id: "orion_m42",
      category: "nebula_bh",
      icon: "🌌",
      nameVi: "Tinh vân Lạp Hộ — M42 Orion",
      nameEn: "Orion Nebula — M42",
      shortVi: "Tinh vân M42 Orion",
      shortEn: "M42 Orion Nebula",
      descVi: "Vườn ươm sao sáng nhất bầu trời đêm (1.344 năm ánh sáng): khí Hydro & Oxy [O III] bị 4 sao trẻ Trapezium nung nóng tạo hợp âm ấm áp cuồn cuộn giữa những luồng gió bức xạ.",
      descEn: "Closest massive star-forming nursery (1,344 ly): warm swirling H-alpha and [O III] gas clouds illuminated by the hot young Trapezium cluster.",
      provenance: "illustrative",
      inspiredBy: { vi: "cường độ quang học, hồng ngoại và bức xạ của cụm sao Trapezium", en: "Optical/IR intensity & Trapezium stellar flux mapping" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo cường độ quang học, hồng ngoại và bức xạ của cụm sao Trapezium",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by Optical/IR intensity & Trapezium stellar flux mapping",
    },
    {
      id: "ring_m57",
      category: "nebula_bh",
      icon: "💍",
      nameVi: "Tinh vân Chiếc Nhẫn — M57 Lyra",
      nameEn: "Ring Nebula — M57 Lyra",
      shortVi: "Tinh vân Nhẫn M57",
      shortEn: "M57 Ring Nebula",
      descVi: "Vành khí hình xuyến giãn nở quanh sao lùn trắng: âm vang rỗng lạnh và hòa âm phách chậm mô phỏng vỏ khí mỏng dần trong không gian sâu.",
      descEn: "Hollow glowing gas torus expanding around an aging white dwarf—synthesized as an icy, beating circular resonance floating in deep space.",
      provenance: "illustrative",
      inspiredBy: { vi: "cấu trúc vành khí hình xuyến và lớp vỏ ion hoá của M57", en: "Azimuthal torus density & ionized shell harmonic synthesis" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo cấu trúc vành khí hình xuyến và lớp vỏ ion hoá của M57",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by Azimuthal torus density & ionized shell harmonic synthesis",
    },
    {
      id: "saturn",
      category: "planet_sun",
      icon: "♄",
      nameVi: "Sao Thổ — Sóng vô tuyến Cassini SKR",
      nameEn: "Saturn — Cassini Radio Waves (SKR)",
      shortVi: "Sao Thổ (Cassini)",
      shortEn: "Saturn Radio",
      descVi: "Âm thanh ma mị nổi tiếng từ tàu Cassini thu cực quang và bức xạ vô tuyến Kilometric gần vành đai Sao Thổ — những dải tần réo rắt lên xuống đầy kỳ bí.",
      descEn: "Famous eerie alien sweeps modeled after Cassini's RPWS recordings of Saturn Kilometric Radiation emitted by polar auroras above the icy rings.",
      provenance: "illustrative",
      inspiredBy: { vi: "bản ghi sóng vô tuyến Cassini RPWS, hạ tần xuống vùng tai nghe được", en: "Cassini RPWS radio-wave frequency downconversion" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo bản ghi sóng vô tuyến Cassini RPWS, hạ tần xuống vùng tai nghe được",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by Cassini RPWS radio-wave frequency downconversion",
    },
    {
      id: "jupiter",
      category: "planet_sun",
      icon: "♃",
      nameVi: "Sao Mộc — Từ quyển Voyager / Juno",
      nameEn: "Jupiter — Magnetosphere Whistlers",
      shortVi: "Sao Mộc (Juno)",
      shortEn: "Jupiter Waves",
      descVi: "Tiếng va đập khi gió Mặt Trời chạm sóng sốc mũi (bow shock) của từ quyển khổng lồ Sao Mộc, xen lẫn những tiếng huýt plasma (whistlers) do sét trong bão lớn gây ra.",
      descEn: "Voyager & Juno plasma-wave sonification of Jupiter's violent magnetopause bow shock interleaved with sweeping lightning whistlers.",
      provenance: "illustrative",
      inspiredBy: { vi: "sóng plasma đo bởi Voyager PWS và Juno Waves", en: "Voyager PWS / Juno Waves plasma wave sonification" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo sóng plasma đo bởi Voyager PWS và Juno Waves",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by Voyager PWS / Juno Waves plasma wave sonification",
    },
    {
      id: "mars",
      category: "planet_sun",
      icon: "♂",
      nameVi: "Sao Hỏa — Gió bụi & Địa chấn InSight",
      nameEn: "Mars — Wind & InSight Marsquakes",
      shortVi: "Gió Sao Hỏa",
      shortEn: "Mars Wind",
      descVi: "Khí quyển CO₂ loãng chỉ ~0,6% áp suất Trái Đất truyền âm trầm và rỗng: tiếng gió hoang mạc thổi qua miệng hố Jezero xen nhịp rung động địa chấn Marsquake.",
      descEn: "Acoustic model of Mars's thin 6 mbar CO₂ atmosphere: hollow low-frequency crater gusts paired with InSight seismic marsquake thumps.",
      provenance: "illustrative",
      inspiredBy: { vi: "âm thanh InSight và Perseverance ghi trong khí quyển loãng Sao Hỏa", en: "InSight & Perseverance thin-atmosphere acoustic model" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo âm thanh InSight và Perseverance ghi trong khí quyển loãng Sao Hỏa",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by InSight & Perseverance thin-atmosphere acoustic model",
    },
    {
      id: "neptune",
      category: "planet_sun",
      icon: "♆",
      nameVi: "Sao Hải Vương — Bão băng siêu thanh",
      nameEn: "Neptune — Supersonic Ice Storms",
      shortVi: "Bão Sao Hải Vương",
      shortEn: "Neptune Storm",
      descVi: "Hành tinh xa Mặt Trời nhất với những cơn gió đạt ~2.100 km/giờ giữa bóng tối băng giá: tiếng rít lạnh buốt xuyên qua lớp nền âm trầm sâu thẳm.",
      descEn: "Frozen outer ice giant whipped by 2,100 km/h winds in near-darkness—high-Q sweeping cryo-howls suspended over a frigid sub-bass drone.",
      provenance: "illustrative",
      inspiredBy: { vi: "gió tầng đối lưu và từ quyển của Sao Hải Vương", en: "Tropospheric jet-stream & magnetospheric flux sonification" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo gió tầng đối lưu và từ quyển của Sao Hải Vương",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by Tropospheric jet-stream & magnetospheric flux sonification",
    },
    {
      id: "sun",
      category: "planet_sun",
      icon: "☀",
      nameVi: "Mặt Trời — Dao động Nhật chấn SOHO",
      nameEn: "Sun — SOHO Acoustic Helioseismology",
      shortVi: "Nhật chấn Mặt Trời",
      shortEn: "Solar Hum",
      descVi: "Trái tim plasma đối lưu sôi sục của Hệ Mặt Trời: hàng triệu sóng âm áp suất (p-mode) dội bên trong Mặt Trời được tăng tốc gấp ~42.000 lần thành tiếng ầm vang rền.",
      descEn: "Millions of trapped solar acoustic p-mode pressure oscillations sped up into an audible deep harmonic convective rumble.",
      provenance: "illustrative",
      inspiredBy: { vi: "dao động nhật chấn đo bởi SOHO/SDO, tăng tốc để nghe được", en: "SOHO / SDO Doppler helioseismology speed-up sonification" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo dao động nhật chấn đo bởi SOHO/SDO, tăng tốc để nghe được",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by SOHO / SDO Doppler helioseismology speed-up sonification",
    },
    {
      id: "earth_chorus",
      category: "planet_sun",
      icon: "🌍",
      nameVi: "Trái Đất — Hợp xướng Vành đai Van Allen",
      nameEn: "Earth — Van Allen Dawn Chorus",
      shortVi: "Từ quyển Trái Đất",
      shortEn: "Earth Chorus",
      descVi: "Những tiếng lảnh lót như chim hót lúc bình minh trong vành đai bức xạ Van Allen bảo vệ Trái Đất — do sóng vô tuyến ELF tương tác với các electron năng lượng cao.",
      descEn: "Chirping bird-like ELF radio 'dawn chorus' waves surging through Earth's protective Van Allen radiation belts.",
      provenance: "illustrative",
      inspiredBy: { vi: "sóng \"hợp xướng bình minh\" đo bởi Van Allen Probes EMFISIS", en: "Van Allen Probes EMFISIS whistler-mode chorus synthesis" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo sóng \"hợp xướng bình minh\" đo bởi Van Allen Probes EMFISIS",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by Van Allen Probes EMFISIS whistler-mode chorus synthesis",
    },
    {
      id: "crab",
      category: "pulsar_gw",
      icon: "🦀",
      nameVi: "Crab Pulsar (PSR B0531+21 • 30,2 Hz)",
      nameEn: "Crab Pulsar (PSR B0531+21 • 30.2 Hz)",
      shortVi: "Crab 30,2 Hz",
      shortEn: "Crab 30.2Hz",
      descVi: "Sao neutron lõi Tinh vân Con Cua (M1) tự quay 30,2 vòng mỗi giây, quét chùm vô tuyến qua Trái Đất thành nhịp xung đều đặn.",
      descEn: "Neutron star at the heart of the Crab Nebula (M1) spinning 30.2 times per second, sweeping dual radio beams past Earth.",
      provenance: "illustrative",
      inspiredBy: { vi: "chu kỳ quay 30,2 Hz của pulsar Con Cua", en: "30.2 Hz radio pulsar spin-modulation" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo chu kỳ quay 30,2 Hz của pulsar Con Cua",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by 30.2 Hz radio pulsar spin-modulation",
    },
    {
      id: "msp",
      category: "pulsar_gw",
      icon: "⚡",
      nameVi: "Pulsar Mili-giây (PSR J1748 • 716 Hz)",
      nameEn: "Millisecond Pulsar (PSR J1748 • 716 Hz)",
      shortVi: "MSP 716 Hz",
      shortEn: "MSP 716Hz",
      descVi: "Pulsar quay nhanh nhất từng biết (716 vòng/giây — xích đạo quay gần 24% tốc độ ánh sáng!), nghe như một nốt nhạc điện tử sắc lẹm.",
      descEn: "Fastest-spinning pulsar known (716 rotations/sec — nearly 24% light speed at its equator!), audible directly at 716 Hz.",
      provenance: "illustrative",
      inspiredBy: { vi: "tần số quay 716 Hz của pulsar PSR J1748−2446ad", en: "Direct 716 Hz rotational radio pulse frequency" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo tần số quay 716 Hz của pulsar PSR J1748−2446ad",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by Direct 716 Hz rotational radio pulse frequency",
    },
    {
      id: "gw",
      category: "pulsar_gw",
      icon: "〰",
      nameVi: "Sóng Hấp Dẫn (LIGO GW150914 Chirp)",
      nameEn: "Gravitational Wave (LIGO Chirp)",
      shortVi: "Sóng Hấp Dẫn",
      shortEn: "GW Chirp",
      descVi: "Âm thanh \"vút\" (chirp 35 → 260 Hz) khi hai hố đen xoắn ốc lao vào hợp nhất, làm gợn sóng chính cấu trúc không-thời gian.",
      descEn: "Signature 35 → 260 Hz spacetime chirp of two orbiting black holes spiraling inward and ringing down into one.",
      provenance: "illustrative",
      inspiredBy: { vi: "dạng sóng hấp dẫn LIGO: xoắn ốc, hợp nhất, dao động tắt dần", en: "LIGO strain waveform inspiral-merger-ringdown sweep" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo dạng sóng hấp dẫn LIGO: xoắn ốc, hợp nhất, dao động tắt dần",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by LIGO strain waveform inspiral-merger-ringdown sweep",
    },
  ];

  /* Generic families: every nebula, galaxy, cluster and star can be heard from its own card. */
  SOUND_CATALOG.push(
    {
      id: "snr",
      family: true,
      category: "nebula_bh",
      icon: "💥",
      nameVi: "Tàn tích siêu tân tinh",
      nameEn: "Supernova remnant",
      shortVi: "Tàn tích siêu tân tinh",
      shortEn: "Supernova remnant",
      descVi: "Lớp vỏ khí còn lại sau vụ nổ của một ngôi sao, vẫn đang lan rộng với tốc độ hàng nghìn ki-lô-mét mỗi giây. Tiếng ồn quét chậm gợi lại sóng xung kích đang nở ra.",
      descEn: "The gas shell left after a star exploded, still expanding at thousands of kilometres per second. A slow sweep of noise suggests the spreading shock wave.",
      provenance: "illustrative",
      inspiredBy: { vi: "các bản chuyển ảnh X-quang của tàn tích siêu tân tinh thành âm thanh", en: "X-ray image sonifications of supernova remnants" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo các bản chuyển ảnh X-quang của tàn tích siêu tân tinh thành âm thanh",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by X-ray image sonifications of supernova remnants",
    },
    {
      id: "galaxy",
      family: true,
      category: "nebula_bh",
      icon: "🌌",
      nameVi: "Thiên hà",
      nameEn: "Galaxy",
      shortVi: "Thiên hà",
      shortEn: "Galaxy",
      descVi: "Hàng trăm tỉ ngôi sao quay chậm quanh tâm thiên hà, một vòng mất hàng trăm triệu năm. Hợp âm trầm xoay chầm chậm gợi lại vòng quay đó.",
      descEn: "Hundreds of billions of stars circle the galaxy's centre, one turn taking hundreds of millions of years. A slowly turning low chord suggests that rotation.",
      provenance: "illustrative",
      inspiredBy: { vi: "các bản chuyển ảnh thiên hà của NASA thành âm thanh", en: "NASA galaxy image sonifications" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo các bản chuyển ảnh thiên hà của NASA thành âm thanh",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by NASA galaxy image sonifications",
    },
    {
      id: "cluster",
      family: true,
      category: "nebula_bh",
      icon: "✨",
      nameVi: "Cụm sao",
      nameEn: "Star cluster",
      shortVi: "Cụm sao",
      shortEn: "Star cluster",
      descVi: "Hàng trăm đến hàng trăm nghìn ngôi sao sinh ra cùng nhau từ một đám mây khí. Mỗi tiếng chuông nhỏ là một ngôi sao trong cụm.",
      descEn: "Hundreds to hundreds of thousands of stars born together from one gas cloud. Each small chime stands for one star of the cluster.",
      provenance: "illustrative",
      inspiredBy: { vi: "các bản chuyển ảnh cụm sao thành âm thanh, mỗi ngôi sao là một nốt", en: "star-cluster image sonifications, one note per star" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio), phỏng theo các bản chuyển ảnh cụm sao thành âm thanh",
      methodEn: "Illustrative synthesized audio (Web Audio), inspired by star-cluster image sonifications",
    },
    {
      id: "star",
      family: true,
      category: "planet_sun",
      icon: "⭐",
      nameVi: "Âm thanh của ngôi sao",
      nameEn: "Sound of the star",
      shortVi: "Ngôi sao",
      shortEn: "Star",
      descVi: "Mỗi ngôi sao có một nốt riêng: sao càng nóng nghe càng cao, sao càng sáng nghe càng to, và tiếng rung nhẹ gợi lại ánh sao lấp lánh qua khí quyển.",
      descEn: "Each star gets its own note: hotter stars sound higher, brighter stars sound louder, and a gentle tremble recalls twinkling through the atmosphere.",
      provenance: "illustrative",
      inspiredBy: { vi: "cách chuyển thông số của ngôi sao (nhiệt độ, độ sáng) thành cao độ và âm lượng", en: "turning a star's parameters (temperature, brightness) into pitch and loudness" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio): cao độ theo nhiệt độ bề mặt, âm lượng theo độ sáng",
      methodEn: "Illustrative synthesized audio (Web Audio): pitch follows surface temperature, loudness follows brightness",
    },
    {
      id: "planet",
      family: true,
      category: "planet_sun",
      icon: "🪐",
      nameVi: "Âm thanh của hành tinh",
      nameEn: "Sound of the planet",
      shortVi: "Hành tinh",
      shortEn: "Planet",
      descVi: "Mỗi hành tinh có một nốt riêng: vòng quay quanh sao càng nhanh nghe càng cao, như Sao Thuỷ; càng chậm nghe càng trầm, như Diêm Vương. Tiếng ngân chậm gợi lại vòng quỹ đạo.",
      descEn: "Each planet gets its own note: the faster it circles its star, the higher it sounds, like Mercury; the slower, the deeper, like Pluto. A slow swell recalls the orbit.",
      provenance: "illustrative",
      inspiredBy: { vi: "cách chuyển chu kỳ quỹ đạo thành cao độ, như trong các bản 'âm nhạc của các hành tinh'", en: "turning orbital periods into pitch, as in 'music of the planets' sonifications" },
      methodVi: "Âm thanh tổng hợp minh hoạ (Web Audio): cao độ theo chu kỳ quỹ đạo",
      methodEn: "Illustrative synthesized audio (Web Audio): pitch follows the orbital period",
    },
  );

  const SOUND_BY_ID = Object.create(null);
  SOUND_CATALOG.forEach((s) => { SOUND_BY_ID[s.id] = s; });

  const state = {
    ctx: null,
    masterGain: null,
    compressor: null,
    noiseBuf: null,
    ambientOn: false,
    ambientVol: 0.28,
    ambientGain: null,
    ambientNodes: [],
    physicsMode: "off",
    physicsKey: "",
    physicsGain: null,
    physicsNodes: [],
    physicsTimers: [],
  };

  function ensureContext() {
    if (state.ctx) {
      if (state.ctx.state === "suspended" && state.ctx.resume) {
        try { state.ctx.resume(); } catch (_) {}
      }
      return state.ctx;
    }
    const Ctor = global && (global.AudioContext || global.webkitAudioContext);
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = 0.85;
      if (typeof ctx.createDynamicsCompressor === "function") {
        try {
          const comp = ctx.createDynamicsCompressor();
          if (comp.threshold) comp.threshold.value = -14;
          if (comp.ratio) comp.ratio.value = 4;
          master.connect(comp);
          comp.connect(ctx.destination);
          state.compressor = comp;
        } catch (_) {
          master.connect(ctx.destination);
        }
      } else {
        master.connect(ctx.destination);
      }
      state.ctx = ctx;
      state.masterGain = master;
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function stopNodes(list) {
    while (list.length) {
      const n = list.pop();
      try { if (n.stop) n.stop(); } catch (_) {}
      try { if (n.disconnect) n.disconnect(); } catch (_) {}
    }
  }

  function clearTimers() {
    while (state.physicsTimers.length) {
      const id = state.physicsTimers.pop();
      try { clearInterval(id); clearTimeout(id); } catch (_) {}
    }
  }

  function addTimer(id) {
    if (id != null) state.physicsTimers.push(id);
    return id;
  }

  function makeFilter(ctx, type, freq, q) {
    if (!ctx || typeof ctx.createBiquadFilter !== "function") {
      const pass = ctx.createGain();
      pass.frequency = { value: freq, setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} };
      pass.Q = { value: q || 1 };
      return pass;
    }
    const f = ctx.createBiquadFilter();
    f.type = type;
    if (f.frequency) f.frequency.value = freq;
    if (f.Q && q != null) f.Q.value = q;
    return f;
  }

  function getNoiseBuffer(ctx) {
    if (state.noiseBuf && state.noiseBuf.sampleRate === (ctx.sampleRate || 44100)) {
      return state.noiseBuf;
    }
    if (!ctx || typeof ctx.createBuffer !== "function") return null;
    const sr = ctx.sampleRate || 44100;
    const len = Math.floor(sr * 3);
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2) * 1.4));
    }
    state.noiseBuf = buf;
    return buf;
  }

  function createNoiseLoop(ctx, dest, filterType, freq, q, gainVal) {
    if (!ctx || typeof ctx.createBufferSource !== "function") return null;
    const buf = getNoiseBuffer(ctx);
    if (!buf) return null;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const flt = makeFilter(ctx, filterType, freq, q);
    const g = ctx.createGain();
    g.gain.value = gainVal;
    src.connect(flt);
    flt.connect(g);
    g.connect(dest);
    src.start();
    state.physicsNodes.push(src, flt, g);
    return { src, flt, g };
  }

  function spawnOsc(ctx, dest, type, freq, gainVal) {
    const osc = ctx.createOscillator();
    osc.type = type;
    if (osc.frequency) osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = gainVal;
    osc.connect(g);
    g.connect(dest);
    osc.start();
    state.physicsNodes.push(osc, g);
    return { osc, g };
  }

  function attachLfo(ctx, targetParam, rateHz, depth) {
    if (!ctx || !targetParam) return null;
    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    if (lfo.frequency) lfo.frequency.value = rateHz;
    const g = ctx.createGain();
    g.gain.value = depth;
    lfo.connect(g);
    g.connect(targetParam);
    lfo.start();
    state.physicsNodes.push(lfo, g);
    return { lfo, g };
  }

  function setAmbient(on, vol) {
    state.ambientOn = !!on;
    if (typeof vol === "number") state.ambientVol = Math.max(0, Math.min(1, vol));
    if (!state.ambientOn) {
      if (state.ambientGain && state.ctx && state.ambientGain.gain && state.ambientGain.gain.setTargetAtTime) {
        const now = state.ctx.currentTime || 0;
        if (state.ambientGain.gain.cancelScheduledValues) state.ambientGain.gain.cancelScheduledValues(now);
        state.ambientGain.gain.setTargetAtTime(0.0001, now, 0.15);
      }
      setTimeout(() => { if (!state.ambientOn) stopNodes(state.ambientNodes); }, 380);
      return false;
    }
    const ctx = ensureContext();
    if (!ctx) return false;
    stopNodes(state.ambientNodes);
    const bus = ctx.createGain();
    bus.gain.value = 0.0001;
    const filter = makeFilter(ctx, "lowpass", 340, 1.4);
    bus.connect(filter);
    filter.connect(state.masterGain);

    // Warm deep harmonic chord (D2, A2, E3, F#3 low shimmer)
    const freqs = [73.42, 110.0, 164.81, 185.0];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? "sine" : "triangle";
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = 0.22 / (idx + 1);
      osc.connect(g);
      g.connect(bus);
      osc.start();
      state.ambientNodes.push(osc, g);
    });

    // Slow breathing filter LFO
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain);
    if (filter.frequency) lfoGain.connect(filter.frequency);
    lfo.start();

    state.ambientGain = bus;
    state.ambientNodes.push(lfo, lfoGain, filter, bus);
    if (bus.gain.setTargetAtTime) bus.gain.setTargetAtTime(state.ambientVol, ctx.currentTime || 0, 0.45);
    else bus.gain.value = state.ambientVol;
    return true;
  }

  function triggerGwChirp(ctx, dest) {
    const now = ctx.currentTime || 0;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = "sine";
    if (osc.frequency && osc.frequency.setValueAtTime) {
      osc.frequency.setValueAtTime(35, now);
      osc.frequency.exponentialRampToValueAtTime(260, now + 1.05);
    }
    if (env.gain && env.gain.setValueAtTime) {
      env.gain.setValueAtTime(0.001, now);
      env.gain.exponentialRampToValueAtTime(0.35, now + 0.85);
      env.gain.exponentialRampToValueAtTime(0.0008, now + 1.35);
    }
    osc.connect(env);
    env.connect(dest);
    osc.start(now);
    osc.stop(now + 1.4);
  }

  function triggerBellChime(ctx, dest, freqs, durSec, amp) {
    const now = ctx.currentTime || 0;
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? "sine" : "triangle";
      if (osc.frequency) osc.frequency.value = f;
      const g = ctx.createGain();
      const gainLevel = (amp || 0.09) / (i * 0.7 + 1);
      if (g.gain && g.gain.setValueAtTime) {
        g.gain.setValueAtTime(0.0008, now);
        g.gain.exponentialRampToValueAtTime(gainLevel, now + 0.14);
        g.gain.exponentialRampToValueAtTime(0.0005, now + durSec);
      } else {
        g.gain.value = gainLevel;
      }
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + durSec + 0.05);
    });
  }

  function triggerSweepBurst(ctx, dest, f0, f1, durSec, type, amp) {
    const now = ctx.currentTime || 0;
    const osc = ctx.createOscillator();
    osc.type = type || "sine";
    if (osc.frequency && osc.frequency.setValueAtTime) {
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + durSec);
    }
    const env = ctx.createGain();
    if (env.gain && env.gain.setValueAtTime) {
      env.gain.setValueAtTime(0.0008, now);
      env.gain.exponentialRampToValueAtTime(amp || 0.16, now + durSec * 0.25);
      env.gain.exponentialRampToValueAtTime(0.0006, now + durSec);
    } else {
      env.gain.value = amp || 0.16;
    }
    osc.connect(env);
    env.connect(dest);
    osc.start(now);
    osc.stop(now + durSec + 0.04);
  }

  function buildNgc7293Helix(ctx, bus) {
    // NGC 7293 (Helix Nebula): cavernous abyssal pulse + eerie hollow choir + 120k K UV white dwarf shimmer + cometary wind
    const subLp = makeFilter(ctx, "lowpass", 155, 1.8);
    subLp.connect(bus);
    state.physicsNodes.push(subLp);
    spawnOsc(ctx, subLp, "sine", 49.0, 0.34);
    spawnOsc(ctx, subLp, "triangle", 51.6, 0.20); // slow eerie beating
    attachLfo(ctx, subLp.frequency, 0.11, 55);

    // Eerie hollow formant choir (minor 2nd & tritone ghostly cluster)
    const fmtA = makeFilter(ctx, "bandpass", 295, 4.6);
    const fmtB = makeFilter(ctx, "bandpass", 760, 5.2);
    fmtA.connect(bus);
    fmtB.connect(bus);
    state.physicsNodes.push(fmtA, fmtB);
    [
      ["sawtooth", 146.83, 0.14], // D3
      ["triangle", 155.56, 0.12], // Eb3 eerie semitone tension
      ["sine", 207.65, 0.13],     // G#3 tritone void
      ["triangle", 293.66, 0.08], // D4
    ].forEach(([tp, f, lv]) => {
      const oA = spawnOsc(ctx, fmtA, tp, f, lv);
      spawnOsc(ctx, fmtB, "sine", f * 2.004, lv * 0.45);
      attachLfo(ctx, oA.osc.frequency, 0.17 + (f % 0.13), 1.6);
    });
    attachLfo(ctx, fmtA.frequency, 0.09, 65);
    attachLfo(ctx, fmtB.frequency, 0.13, 140);

    // 120,000 K Central White Dwarf high crystalline shimmer
    const uvShimm = spawnOsc(ctx, bus, "sine", 1480, 0.032);
    spawnOsc(ctx, bus, "sine", 2217, 0.018);
    attachLfo(ctx, uvShimm.g.gain, 0.24, 0.022);

    // Ghostly cometary-knot wind
    const wind = createNoiseLoop(ctx, bus, "bandpass", 520, 3.8, 0.16);
    if (wind && wind.flt) attachLfo(ctx, wind.flt.frequency, 0.14, 210);

    // Soft haunting echo chimes
    let chimeBus = bus;
    if (typeof ctx.createDelay === "function") {
      try {
        const dly = ctx.createDelay(1.0);
        dly.delayTime.value = 0.42;
        const fb = ctx.createGain();
        fb.gain.value = 0.42;
        const mix = ctx.createGain();
        mix.gain.value = 0.55;
        dly.connect(fb);
        fb.connect(dly);
        dly.connect(mix);
        mix.connect(bus);
        state.physicsNodes.push(dly, fb, mix);
        chimeBus = dly;
      } catch (_) {}
    }

    const eerieScale = [[587.33, 622.25], [880, 932.33], [440, 622.25], [739.99, 1108.73]];
    let step = 0;
    const playEeriePulse = () => {
      if (state.physicsMode !== "ngc7293" || !state.ctx || !state.physicsGain) return;
      const pair = eerieScale[step % eerieScale.length];
      step++;
      triggerBellChime(ctx, bus, pair, 2.3, 0.075);
      if (chimeBus !== bus) triggerBellChime(ctx, chimeBus, [pair[1] * 2], 1.9, 0.045);
    };
    playEeriePulse();
    addTimer(setInterval(playEeriePulse, 2600));
  }

  function buildPerseusBh(ctx, bus) {
    // NASA Chandra B-flat pressure wave (+57/+58 octaves)
    const lp = makeFilter(ctx, "lowpass", 190, 2.2);
    lp.connect(bus);
    state.physicsNodes.push(lp);
    spawnOsc(ctx, lp, "sine", 58.27, 0.42);     // B♭1
    spawnOsc(ctx, lp, "triangle", 59.15, 0.24); // ominous beat
    spawnOsc(ctx, lp, "sawtooth", 87.31, 0.13); // F2 fifth shadow
    spawnOsc(ctx, lp, "sine", 116.54, 0.18);    // B♭2
    attachLfo(ctx, lp.frequency, 0.07, 75);
    const wind = createNoiseLoop(ctx, bus, "bandpass", 110, 2.8, 0.22);
    if (wind && wind.flt) attachLfo(ctx, wind.flt.frequency, 0.09, 45);
  }

  function buildSaturnSkr(ctx, bus) {
    // Cassini Saturn Kilometric Radiation: eerie wavering FM radio sweeps + ring static
    const radioLp = makeFilter(ctx, "bandpass", 620, 2.6);
    radioLp.connect(bus);
    state.physicsNodes.push(radioLp);
    const c1 = spawnOsc(ctx, radioLp, "sine", 430, 0.18);
    const c2 = spawnOsc(ctx, radioLp, "triangle", 645, 0.12);
    attachLfo(ctx, c1.osc.frequency, 0.41, 140);
    attachLfo(ctx, c2.osc.frequency, 0.67, 210);
    attachLfo(ctx, radioLp.frequency, 0.18, 260);
    spawnOsc(ctx, bus, "sine", 78, 0.18);
    createNoiseLoop(ctx, bus, "bandpass", 1350, 5.5, 0.08);
    let idx = 0;
    const sweep = () => {
      if (state.physicsMode !== "saturn" || !state.ctx || !state.physicsGain) return;
      idx++;
      triggerSweepBurst(ctx, bus, idx % 2 ? 910 : 540, idx % 2 ? 360 : 1040, 1.4, "sine", 0.11);
    };
    sweep();
    addTimer(setInterval(sweep, 1850));
  }

  function buildJupiterWaves(ctx, bus) {
    // Bow shock plasma hum + sweeping whistlers
    const lp = makeFilter(ctx, "lowpass", 260, 2.0);
    lp.connect(bus);
    state.physicsNodes.push(lp);
    spawnOsc(ctx, lp, "sawtooth", 72, 0.18);
    spawnOsc(ctx, lp, "sine", 108, 0.20);
    attachLfo(ctx, lp.frequency, 0.22, 95);
    const hiss = createNoiseLoop(ctx, bus, "bandpass", 410, 3.2, 0.14);
    if (hiss && hiss.flt) attachLfo(ctx, hiss.flt.frequency, 0.35, 190);
    const whistler = () => {
      if (state.physicsMode !== "jupiter" || !state.ctx || !state.physicsGain) return;
      triggerSweepBurst(ctx, bus, 1180, 190, 0.85, "sine", 0.16);
    };
    whistler();
    addTimer(setInterval(whistler, 2100));
  }

  function buildMarsWind(ctx, bus) {
    // Thin CO2 desert gusts + periodic InSight seismic marsquake thud
    const g1 = createNoiseLoop(ctx, bus, "bandpass", 145, 3.8, 0.28);
    const g2 = createNoiseLoop(ctx, bus, "bandpass", 360, 4.4, 0.14);
    if (g1 && g1.flt) attachLfo(ctx, g1.flt.frequency, 0.16, 48);
    if (g2 && g2.flt) attachLfo(ctx, g2.flt.frequency, 0.23, 120);
    const thump = () => {
      if (state.physicsMode !== "mars" || !state.ctx || !state.physicsGain) return;
      triggerSweepBurst(ctx, bus, 62, 34, 0.9, "sine", 0.28);
    };
    addTimer(setInterval(thump, 3600));
  }

  function buildNeptuneStorm(ctx, bus) {
    // 2,100 km/h supersonic frozen winds over dark sub-bass
    spawnOsc(ctx, bus, "sine", 62, 0.26);
    const jet = createNoiseLoop(ctx, bus, "bandpass", 780, 6.2, 0.20);
    if (jet && jet.flt) attachLfo(ctx, jet.flt.frequency, 0.27, 340);
    const howl = spawnOsc(ctx, bus, "sine", 540, 0.07);
    attachLfo(ctx, howl.osc.frequency, 0.19, 120);
  }

  function buildSunSeismo(ctx, bus) {
    // Solar p-mode harmonic convective rumble
    const lp = makeFilter(ctx, "lowpass", 240, 1.4);
    lp.connect(bus);
    state.physicsNodes.push(lp);
    [68, 102, 136, 170].forEach((f, idx) => {
      spawnOsc(ctx, lp, idx % 2 === 0 ? "sine" : "triangle", f, 0.24 / (idx + 1));
    });
    attachLfo(ctx, lp.frequency, 0.14, 70);
    createNoiseLoop(ctx, bus, "lowpass", 180, 1.0, 0.16);
  }

  function buildEarthChorus(ctx, bus) {
    spawnOsc(ctx, bus, "sine", 110, 0.14);
    createNoiseLoop(ctx, bus, "bandpass", 920, 2.2, 0.06);
    let step = 0;
    const chirp = () => {
      if (state.physicsMode !== "earth_chorus" || !state.ctx || !state.physicsGain) return;
      step++;
      const base = 460 + (step % 3) * 140;
      triggerSweepBurst(ctx, bus, base, base * 2.1, 0.28, "sine", 0.16);
      setTimeout(() => {
        if (state.physicsMode === "earth_chorus" && state.ctx && state.physicsGain) {
          triggerSweepBurst(ctx, bus, base * 1.15, base * 2.35, 0.24, "sine", 0.12);
        }
      }, 220);
    };
    chirp();
    addTimer(setInterval(chirp, 1150));
  }

  function buildSnr(ctx, bus) {
    const sweep = createNoiseLoop(ctx, bus, "bandpass", 900, 1.8, 0.16);
    if (sweep && sweep.flt) attachLfo(ctx, sweep.flt.frequency, 0.05, 650);
    const lp = makeFilter(ctx, "lowpass", 260, 1.2);
    lp.connect(bus);
    state.physicsNodes.push(lp);
    spawnOsc(ctx, lp, "sawtooth", 55, 0.1);
    spawnOsc(ctx, lp, "sine", 82.41, 0.12);
    const burst = () => {
      if (state.physicsMode !== "snr" || !state.ctx || !state.physicsGain) return;
      triggerSweepBurst(ctx, bus, 1600, 240, 2.6, "triangle", 0.05);
    };
    burst();
    addTimer(setInterval(burst, 4200));
  }

  function buildGalaxy(ctx, bus) {
    const lp = makeFilter(ctx, "lowpass", 600, 1.1);
    lp.connect(bus);
    state.physicsNodes.push(lp);
    [73.42, 110.0, 146.83, 174.61, 220.0].forEach((f, i) => {
      const o = spawnOsc(ctx, lp, i % 2 ? "triangle" : "sine", f, 0.14 / (i * 0.4 + 1));
      if (o && o.osc) attachLfo(ctx, o.osc.detune, 0.03 + i * 0.01, 6);
    });
    attachLfo(ctx, lp.frequency, 0.04, 260);
    createNoiseLoop(ctx, bus, "highpass", 3200, 0.7, 0.025);
  }

  function buildCluster(ctx, bus) {
    const lp = makeFilter(ctx, "lowpass", 900, 1.0);
    lp.connect(bus);
    state.physicsNodes.push(lp);
    spawnOsc(ctx, lp, "sine", 196.0, 0.08);
    spawnOsc(ctx, lp, "sine", 293.66, 0.06);
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    let k = 0;
    const chime = () => {
      if (state.physicsMode !== "cluster" || !state.ctx || !state.physicsGain) return;
      k = (k * 5 + 3) % scale.length;
      triggerBellChime(ctx, bus, [scale[k], scale[(k + 2) % scale.length]], 1.4, 0.05);
    };
    chime();
    addTimer(setInterval(chime, 700));
  }

  function buildStar(ctx, bus, params) {
    const f = params && params.freq > 0 ? params.freq : 330;
    const tempK = params && params.tempK ? params.tempK : 6000;
    const amp = ctx.createGain();
    amp.gain.value = params && params.gain > 0 ? params.gain : 0.15;
    const lp = makeFilter(ctx, "lowpass", Math.min(9000, f * (2 + tempK / 4000)), 0.8);
    lp.connect(amp);
    amp.connect(bus);
    state.physicsNodes.push(amp, lp);
    spawnOsc(ctx, lp, "sine", f, 0.5);
    spawnOsc(ctx, lp, "triangle", f * 2, 0.16);
    spawnOsc(ctx, lp, "sine", f * 3, 0.06);
    attachLfo(ctx, amp.gain, 5.2, amp.gain.value * 0.15);
  }

  // a soft fifth that swells once per ~6 s, like a body coming round its orbit
  function buildPlanet(ctx, bus, params) {
    const f = params && params.freq > 0 ? params.freq : 330;
    const amp = ctx.createGain();
    amp.gain.value = 0.16;
    const lp = makeFilter(ctx, "lowpass", Math.min(6000, f * 4), 0.7);
    lp.connect(amp);
    amp.connect(bus);
    state.physicsNodes.push(amp, lp);
    spawnOsc(ctx, lp, "sine", f, 0.45);
    spawnOsc(ctx, lp, "sine", f * 1.5, 0.14);
    spawnOsc(ctx, lp, "triangle", f / 2, 0.12);
    attachLfo(ctx, amp.gain, 1 / 6, 0.07);
  }

  function buildNebulaMode(ctx, bus, mode) {
    if (mode === "pillars_m16") {
      const lp = makeFilter(ctx, "lowpass", 680, 1.5);
      lp.connect(bus);
      state.physicsNodes.push(lp);
      [130.81, 196.0, 293.66, 392.0].forEach((f, i) => spawnOsc(ctx, lp, i % 2 ? "triangle" : "sine", f, 0.15 / (i * 0.5 + 1)));
      attachLfo(ctx, lp.frequency, 0.11, 220);
      createNoiseLoop(ctx, bus, "bandpass", 420, 2.5, 0.09);
      let k = 0;
      const notes = [[783.99, 1174.66], [880, 1318.5], [1046.5, 1567.98]];
      const ping = () => {
        if (state.physicsMode !== "pillars_m16" || !state.ctx || !state.physicsGain) return;
        triggerBellChime(ctx, bus, notes[k++ % notes.length], 1.8, 0.08);
      };
      ping();
      addTimer(setInterval(ping, 2200));
    } else if (mode === "orion_m42") {
      const lp = makeFilter(ctx, "lowpass", 520, 1.6);
      lp.connect(bus);
      state.physicsNodes.push(lp);
      [110.0, 164.81, 246.94, 329.63].forEach((f, i) => spawnOsc(ctx, lp, i % 2 ? "sine" : "triangle", f, 0.18 / (i * 0.45 + 1)));
      attachLfo(ctx, lp.frequency, 0.08, 180);
      const mist = createNoiseLoop(ctx, bus, "bandpass", 640, 3.0, 0.09);
      if (mist && mist.flt) attachLfo(ctx, mist.flt.frequency, 0.12, 180);
    } else {
      // ring_m57: eerie hollow glass torus beating
      const bp = makeFilter(ctx, "bandpass", 580, 4.2);
      bp.connect(bus);
      state.physicsNodes.push(bp);
      spawnOsc(ctx, bus, "sine", 98.0, 0.22);
      spawnOsc(ctx, bp, "triangle", 196.0, 0.15);
      spawnOsc(ctx, bp, "triangle", 198.2, 0.14);
      spawnOsc(ctx, bus, "sine", 987.77, 0.035);
      attachLfo(ctx, bp.frequency, 0.13, 190);
      createNoiseLoop(ctx, bus, "bandpass", 440, 5.0, 0.08);
    }
  }

  function playPhysicsMode(modeRaw, params, key) {
    const mode = SOUND_BY_ID[modeRaw] ? modeRaw : "off";
    state.physicsMode = mode;
    state.physicsKey = mode === "off" ? "" : (key || mode);
    clearTimers();
    stopNodes(state.physicsNodes);
    if (mode === "off") return "off";

    const ctx = ensureContext();
    if (!ctx) return mode;

    const bus = ctx.createGain();
    bus.gain.value = 0.36;
    bus.connect(state.masterGain);
    state.physicsGain = bus;
    state.physicsNodes.push(bus);

    if (mode === "crab") {
      const carrier = ctx.createOscillator();
      carrier.type = "triangle";
      carrier.frequency.value = 240;
      const pulse = ctx.createOscillator();
      pulse.type = "square";
      pulse.frequency.value = 30.2;
      const pulseScale = ctx.createGain();
      pulseScale.gain.value = 0.25;
      const amp = ctx.createGain();
      amp.gain.value = 0.25;
      pulse.connect(pulseScale);
      pulseScale.connect(amp.gain);
      carrier.connect(amp);
      amp.connect(bus);
      carrier.start();
      pulse.start();
      state.physicsNodes.push(carrier, pulse, pulseScale, amp);
    } else if (mode === "msp") {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = 716;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 4.2;
      const lfoG = ctx.createGain();
      lfoG.gain.value = 0.08;
      const g = ctx.createGain();
      g.gain.value = 0.22;
      lfo.connect(lfoG);
      lfoG.connect(g.gain);
      osc.connect(g);
      g.connect(bus);
      osc.start();
      lfo.start();
      state.physicsNodes.push(osc, lfo, lfoG, g);
    } else if (mode === "gw") {
      triggerGwChirp(ctx, bus);
      addTimer(setInterval(() => {
        if (state.physicsMode === "gw" && state.ctx && state.physicsGain) {
          triggerGwChirp(state.ctx, state.physicsGain);
        }
      }, 3200));
    } else if (mode === "ngc7293") {
      buildNgc7293Helix(ctx, bus);
    } else if (mode === "perseus_bh") {
      buildPerseusBh(ctx, bus);
    } else if (mode === "saturn") {
      buildSaturnSkr(ctx, bus);
    } else if (mode === "jupiter") {
      buildJupiterWaves(ctx, bus);
    } else if (mode === "mars") {
      buildMarsWind(ctx, bus);
    } else if (mode === "neptune") {
      buildNeptuneStorm(ctx, bus);
    } else if (mode === "sun") {
      buildSunSeismo(ctx, bus);
    } else if (mode === "earth_chorus") {
      buildEarthChorus(ctx, bus);
    } else if (mode === "snr") {
      buildSnr(ctx, bus);
    } else if (mode === "galaxy") {
      buildGalaxy(ctx, bus);
    } else if (mode === "cluster") {
      buildCluster(ctx, bus);
    } else if (mode === "star") {
      buildStar(ctx, bus, params);
    } else if (mode === "planet") {
      buildPlanet(ctx, bus, params);
    } else {
      buildNebulaMode(ctx, bus, mode);
    }
    return mode;
  }

  // key tells two sounds of the same family apart (one star from another); it defaults to the id
  function toggleMode(id, params, key) {
    if (!id || id === "off") return playPhysicsMode("off");
    const k = key || id;
    return state.physicsKey === k ? playPhysicsMode("off") : playPhysicsMode(id, params, k);
  }

  // the Lab's library lists the named sounds; family sounds belong to an object's card
  function getCatalog() {
    return SOUND_CATALOG.filter((s) => !s.family);
  }

  function getSoundMeta(id) {
    return SOUND_BY_ID[id] || null;
  }

  const NAMED_SOUND = {
    NGC7293: "ngc7293", C63: "ngc7293", M16: "pillars_m16", M42: "orion_m42", M57: "ring_m57", M1: "crab",
    SgrA: "perseus_bh", M87: "perseus_bh", M87BH: "perseus_bh", CygX1: "perseus_bh", TON618: "perseus_bh",
    GaiaBH1: "perseus_bh", GaiaBH3: "perseus_bh", V404Cyg: "perseus_bh", "U:Perseus": "perseus_bh",
    Sun: "sun", Saturn: "saturn", Jupiter: "jupiter", Mars: "mars", Neptune: "neptune", Earth: "earth_chorus",
  };
  /* sidereal orbital periods in days (NASA planetary fact sheets); the Moon's is its month around Earth */
  const PERIOD_DAYS = {
    Mercury: 87.97, Venus: 224.7, Earth: 365.256, Moon: 27.32, Mars: 686.98, Jupiter: 4332.6, Saturn: 10759.2,
    Uranus: 30685, Neptune: 60190, Pluto: 90560, Ceres: 1681.6, Eris: 203830, Haumea: 103410, Makemake: 112897,
  };
  const PLANET_TYPES = new Set(["planet", "moon", "dwarf", "exoplanet"]);
  function periodOf(obj) {
    if (Number(obj.periodDays) > 0) return Number(obj.periodDays);
    if (PERIOD_DAYS[obj.id]) return PERIOD_DAYS[obj.id];
    const m = /([\d.]+)\s*(day|hour|year)s?/i.exec(String(obj.dayOrbitEn || obj.periodEn || ""));
    if (!m || !(Number(m[1]) > 0)) return null;
    const n = Number(m[1]), u = m[2].toLowerCase();
    return u === "hour" ? n / 24 : u === "year" ? n * 365.25 : n;
  }
  /* Mercury's 88 days → 660 Hz; every 16× longer year halves the pitch (f ∝ P^-1/4), kept within 60–880 Hz; unknown → 330 Hz */
  function planetParams(obj) {
    const P = periodOf(obj);
    const freq = P == null ? 330 : Math.min(880, Math.max(60, 660 * Math.pow(87.97 / P, 0.25)));
    return { periodDays: P == null ? null : Math.round(P * 100) / 100, freq: Math.round(freq * 10) / 10 };
  }
  const GALAXY_TYPES = new Set(["galaxy", "lvgalaxy", "galaxygroup", "galaxycluster", "supercluster"]);

  /* Ballesteros (2012), EPL 97, 34008: T = 4600 K · (1/(0.92·(B−V)+1.7) + 1/(0.92·(B−V)+0.62)). */
  function tempFromBv(bv) {
    const x = typeof bv === "number" ? bv : (typeof bv === "string" && bv.trim() !== "" ? Number(bv) : NaN);
    if (!Number.isFinite(x)) return null;
    const c = Math.min(2.5, Math.max(-0.4, x));
    return Math.round(4600 * (1 / (0.92 * c + 1.7) + 1 / (0.92 * c + 0.62)));
  }

  /* Temperature 2,500 K → 110 Hz, 40,000 K → 880 Hz (three octaves, log scale); unknown → 330 Hz. */
  function starParams(obj) {
    const tempK = tempFromBv(obj.bv);
    const t = tempK == null ? null : Math.min(40000, Math.max(2500, tempK));
    const freq = t == null ? 330 : 110 * Math.pow(2, 3 * Math.log(t / 2500) / Math.log(40000 / 2500));
    const mag = Number(obj.mag);
    const gain = Number.isFinite(mag) ? Math.min(0.3, Math.max(0.06, 0.24 - 0.025 * mag)) : 0.15;
    return { tempK, bv: tempK == null ? null : Number(obj.bv), freq: Math.round(freq * 10) / 10, gain: Math.round(gain * 1000) / 1000 };
  }

  /* obj → { id, key, params, meta } or null. Named objects keep their own sound; otherwise the family decides. */
  function soundForObject(obj) {
    if (!obj || typeof obj !== "object") return null;
    const id = String(obj.id || "").trim(), catId = String(obj.catId || "").trim(), type = obj.type || obj.kind || "";
    let mode = NAMED_SOUND[id] || NAMED_SOUND[catId] || null;
    let params = null, key = "";
    if (!mode) {
      if (type === "blackhole") mode = "perseus_bh";
      else if (type === "nebula") mode = obj.sub === "pn" ? "ring_m57" : obj.sub === "snr" ? "snr" : "orion_m42";
      else if (GALAXY_TYPES.has(type)) mode = "galaxy";
      else if (type === "cluster") mode = "cluster";
      else if (type === "star") { mode = "star"; params = starParams(obj); key = "star:" + id; }
      else if (PLANET_TYPES.has(type)) { mode = "planet"; params = planetParams(obj); key = "planet:" + id; }
    }
    if (!mode || !SOUND_BY_ID[mode]) return null;
    return { id: mode, key: key || mode, params, meta: SOUND_BY_ID[mode] };
  }

  const fmtInt = (n, lang) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, lang === "en" ? "," : ".");
  function methodFor(sound, lang) {
    if (!sound || !sound.meta) return "";
    const en = lang === "en";
    if (sound.id === "planet") {
      const P = (sound.params || {}).periodDays;
      if (P == null) {
        return en
          ? "Illustrative synthesized audio (Web Audio): no orbital period for this body yet, so it plays a neutral note"
          : "Âm thanh tổng hợp minh hoạ (Web Audio): thiên thể này chưa có chu kỳ quỹ đạo nên phát một nốt trung tính";
      }
      const pt = P >= 730 ? (en ? `${(P / 365.25).toFixed(1)} years` : `${(P / 365.25).toFixed(1).replace(".", ",")} năm`) : (en ? `${P} days` : `${String(P).replace(".", ",")} ngày`);
      return en
        ? `Illustrative synthesized audio (Web Audio): pitch follows the orbital period of ${pt}; a shorter year sounds higher`
        : `Âm thanh tổng hợp minh hoạ (Web Audio): cao độ theo chu kỳ quỹ đạo ${pt}; năm càng ngắn nghe càng cao`;
    }
    if (sound.id !== "star") return en ? sound.meta.methodEn : sound.meta.methodVi;
    const p = sound.params || {};
    if (p.tempK == null) {
      return en
        ? "Illustrative synthesized audio (Web Audio): no colour index for this star yet, so it plays a neutral note; loudness follows brightness"
        : "Âm thanh tổng hợp minh hoạ (Web Audio): ngôi sao này chưa có chỉ số màu nên phát một nốt trung tính; âm lượng theo độ sáng";
    }
    return en
      ? `Illustrative synthesized audio (Web Audio): pitch follows the surface temperature, about ${fmtInt(p.tempK, "en")} K (from colour index B−V), and loudness follows brightness`
      : `Âm thanh tổng hợp minh hoạ (Web Audio): cao độ theo nhiệt độ bề mặt khoảng ${fmtInt(p.tempK, "vi")} K (tính từ chỉ số màu B−V), âm lượng theo độ sáng`;
  }

  function getSoundForObject(obj) {
    const s = soundForObject(obj);
    return s ? s.meta : null;
  }

  function fadeOutSleep(seconds) {
    const s = Math.max(0.5, seconds || 2);
    if (state.ctx && state.masterGain && state.masterGain.gain && state.masterGain.gain.setTargetAtTime) {
      try {
        state.masterGain.gain.setTargetAtTime(0.0001, state.ctx.currentTime || 0, s * 0.35);
      } catch (_) {}
    }
    setTimeout(() => {
      setAmbient(false);
      playPhysicsMode("off");
      if (state.ctx && state.masterGain) state.masterGain.gain.value = 0.85;
    }, Math.round(s * 1000));
  }

  function hapticTick(ms) {
    try {
      if (global && global.navigator && typeof global.navigator.vibrate === "function") {
        global.navigator.vibrate(ms || 12);
      }
    } catch (_) {}
  }

  function getState() {
    return {
      unlocked: !!(state.ctx && state.ctx.state === "running"),
      ambientOn: state.ambientOn,
      physicsMode: state.physicsMode,
      physicsKey: state.physicsKey,
    };
  }

  const api = {
    SOUND_CATALOG,
    setAmbient,
    playPhysicsMode,
    toggleMode,
    getCatalog,
    getSoundMeta,
    getSoundForObject,
    soundForObject,
    tempFromBv,
    methodFor,
    fadeOutSleep,
    hapticTick,
    getState,
  };
  if (global) global.SkyPhysicsAudio = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
