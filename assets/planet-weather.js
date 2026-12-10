(function (global) {
  "use strict";

  const WEATHER_PRESETS = [
    {
      id: "diamond_rain",
      icon: "💎",
      vi: "Mưa kim cương",
      en: "Diamond Rain",
      terms: ["mua kim cuong", "kim cuong", "diamond", "carbon pressure", "ap suat cacbon"],
    },
    {
      id: "dust_storm",
      icon: "🌪",
      vi: "Bão bụi & Cát",
      en: "Dust Storms",
      terms: ["bao bui", "bao cat", "cat bui", "dust", "sandstorm", "bui sat"],
    },
    {
      id: "acid_rain",
      icon: "🧪",
      vi: "Mưa axit",
      en: "Acid Rain",
      terms: ["mua axit", "axit", "sulfuric", "acid", "virga", "nha kinh"],
    },
    {
      id: "glass_rain",
      icon: "🔷",
      vi: "Mưa thủy tinh",
      en: "Glass Rain",
      terms: ["mua thuy tinh", "thuy tinh", "silicate", "glass", "gio sieu thanh"],
    },
    {
      id: "iron_rain",
      icon: "🔥",
      vi: "Mưa sắt & Dung nham",
      en: "Iron Rain & Lava",
      terms: ["mua sat", "dung nham", "nham thach", "iron", "lava", "magma", "macma"],
    },
    {
      id: "super_storm",
      icon: "⛈",
      vi: "Siêu bão & Sét",
      en: "Super Storms & Lightning",
      terms: ["sieu bao", "sam set", "set", "vong xoay", "storm", "cyclone", "lightning", "hurricane"],
    },
    {
      id: "water_rain",
      icon: "🌧",
      vi: "Mưa nước lỏng",
      en: "Liquid Water Rain",
      terms: ["mua nuoc", "nuoc mua", "mua rao", "nuoc long", "water rain", "rainfall", "may nuoc", "nhiet doi"],
    },
    {
      id: "ice_blizzard",
      icon: "❄️",
      vi: "Bão tuyết & Băng",
      en: "Ice & Blizzard",
      terms: ["bao tuyet", "tuyet", "bang", "lanh", "snow", "ice", "blizzard", "hot ice"],
    },
    {
      id: "aurora_flare",
      icon: "🌌",
      vi: "Cực quang & Bão từ",
      en: "Aurora & Solar Flares",
      terms: ["cuc quang", "bao tu", "gio mat troi", "buc xa", "aurora", "flare", "solar wind"],
    },
  ];

  const PRESET_MAP = Object.fromEntries(WEATHER_PRESETS.map((p) => [p.id, p]));

  const PLANET_WEATHER_DB = {
    Saturn: {
      icon: "💎",
      simType: "diamond_rain",
      titleVi: "Mưa Kim Cương & Siêu Gió Lục Giác",
      titleEn: "Diamond Rain & Hexagonal Super-Winds",
      windVi: "Gió xích đạo 1.800 km/h",
      windEn: "Equatorial jet 1,800 km/h",
      precipVi: "Mưa tinh thể kim cương ở tầng sâu, mây amoniac",
      precipEn: "Deep hydrocarbon diamond hail & ammonia clouds",
      tempShort: "-139°C (tầng mây)",
      tags: ["diamond_rain", "super_storm", "aurora_flare"],
      summaryVi: "Sét khí quyển bẻ gãy khí metan thành muội carbon rơi xuống nén chặt thành mưa kim cương lỏng dưới tầng mây vàng.",
      summaryEn: "Mega-lightning cracks methane into falling soot compressed into glittering liquid-core diamond rain.",
      keywords: "mua kim cuong gio sieu thanh bao amoniac set hexagon saturn diamond rain",
    },
    Jupiter: {
      icon: "⛈",
      simType: "super_storm",
      titleVi: "Siêu Bão Vết Đỏ Lớn & Mưa Kim Cương Sâu",
      titleEn: "Great Red Spot Super-Storm & Deep Diamond Rain",
      windVi: "Gió xoáy 620 km/h",
      windEn: "Cyclonic shear 620 km/h",
      precipVi: "Mưa đá amoniac 'mushball', sét gấp 10× Trái Đất & mưa kim cương lõi",
      precipEn: "Ammonia mushballs, mega-lightning & deep diamond hail",
      tempShort: "-110°C (tầng mây)",
      tags: ["super_storm", "diamond_rain", "aurora_flare"],
      summaryVi: "Siêu bão Vết Đỏ Lớn kéo dài hàng thế kỷ với tia sét xanh khổng lồ và những trận mưa đá amoniac kèm kim cương bên dưới.",
      summaryEn: "Centuries-old anticyclonic vortices crackling with intense blue lightning over deep diamond precipitation.",
      keywords: "sieu bao vet do lon set amoniac mua kim cuong jupiter storm lightning",
    },
    Mars: {
      icon: "🌪",
      simType: "dust_storm",
      titleVi: "Bão Bụi Toàn Cầu & Lốc Xoáy Cát Đỏ",
      titleEn: "Planetary Dust Storms & Oxide Whirlwinds",
      windVi: "Gió mùa 95–160 km/h",
      windEn: "Dust gusts 95–160 km/h",
      precipVi: "Bụi oxit sắt mịn lơ lửng & sương giá CO₂ vùng cực",
      precipEn: "Suspended iron-oxide dust & polar dry-ice frost",
      tempShort: "-63°C trung bình",
      tags: ["dust_storm", "ice_blizzard"],
      summaryVi: "Các cơn bão bụi khổng lồ có thể bao trùm toàn bộ hành tinh hàng tuần liền cùng hàng nghìn vòi rồng cát xoáy.",
      summaryEn: "Planet-encircling rust dust storms blotting the sky for weeks alongside thousands of dust devils.",
      keywords: "bao bui bao cat bui do loc xoai kho lanh mars dust storm wind",
    },
    Venus: {
      icon: "🧪",
      simType: "acid_rain",
      titleVi: "Mưa Axit Sulfuric & Siêu Gió 360 km/h",
      titleEn: "Sulfuric Acid Virga & Super-Rotation Jets",
      windVi: "Tầng mây xoay 360 km/h",
      windEn: "Super-rotation 360 km/h",
      precipVi: "Mưa axit H₂SO₄ đậm đặc (bốc hơi trước khi chạm đất ở 464°C)",
      precipEn: "Concentrated H₂SO₄ acid rain evaporating mid-air",
      tempShort: "+464°C bề mặt",
      tags: ["acid_rain", "super_storm", "iron_rain"],
      summaryVi: "Những đám mây axit sulfuric dày đặc trút cơn mưa axit nóng rực rồi bốc hơi ngay lưng chừng không trung như địa ngục nhà kính.",
      summaryEn: "Thick yellow clouds unleash scorching sulfuric acid rain that flashes into vapor miles above 464°C plains.",
      keywords: "mua axit h2so4 hieu ung nha kinh nong chay bao may sao kim venus acid rain",
    },
    Earth: {
      icon: "🌧",
      simType: "water_rain",
      titleVi: "Tuần Hoàn Nước Lỏng, Bão Nhiệt Đới & Cực Quang",
      titleEn: "Liquid Water Rain, Cyclones & Polar Aurora",
      windVi: "Bão 120–300 km/h",
      windEn: "Jet & cyclones up to 300 km/h",
      precipVi: "Mưa nước lỏng H₂O, tuyết băng hai cực & sấm sét đối lưu",
      precipEn: "Liquid water rain, polar snow & convective lightning",
      tempShort: "+15°C trung bình",
      tags: ["water_rain", "aurora_flare", "super_storm", "ice_blizzard"],
      summaryVi: "Hành tinh duy nhất trong Hệ Mặt Trời duy trì chu trình mưa – bốc hơi nước lỏng ổn định và cực quang từ trường ôn hòa.",
      summaryEn: "Triple-point liquid water rain cycles paired with magnetosphere-shielded polar aurorae.",
      keywords: "mua nuoc long bao tuyet cuc quang sam set trai dat earth rain",
    },
    Moon: {
      icon: "✨",
      simType: "vacuum",
      titleVi: "Chân Không Tĩnh & Bụi Tĩnh Điện Vi Thiên Thạch",
      titleEn: "Exosphere Vacuum & Levitating Lunar Dust",
      windVi: "0 km/h (Không khí quyển)",
      windEn: "0 km/h (Airless exosphere)",
      precipVi: "Không có mưa; bụi mịn tĩnh điện bay lơ lửng lúc bình minh",
      precipEn: "No weather; sunlit electrostatic dust haze at terminator",
      tempShort: "-173°C đến +127°C",
      tags: ["dust_storm", "aurora_flare"],
      summaryVi: "Không có gió hay mây mưa; bức xạ Mặt Trời tích điện làm các hạt bụi đất đá mịn nhảy múa dọc đường ranh giới sáng tối.",
      summaryEn: "Zero wind or rain; solar UV charges fine regolith dust so it levitates briefly across lunar day-night borders.",
      keywords: "chan khong bui tinh dien vi thien thach mat trang moon vacuum dust",
    },
    Mercury: {
      icon: "☀️",
      simType: "solar_flare",
      titleVi: "Bão Gió Mặt Trời & Đuôi Natri Phát Sáng",
      titleEn: "Solar Wind Blast & Glowing Sodium Tail",
      windVi: "Gió plasma Mặt Trời 1,4 tr km/h",
      windEn: "Solar wind 400 km/s",
      precipVi: "Không mưa; mưa vi thiên thạch & cực quang bề mặt tia X",
      precipEn: "Micrometeorite sputter & X-ray surface aurora",
      tempShort: "-180°C đến +430°C",
      tags: ["aurora_flare", "iron_rain"],
      summaryVi: "Quá gần Mặt Trời nên các cơn bão hạt tích điện thổi bay nguyên tử Natri khỏi đá nóng, kéo theo chiếc đuôi sao chổi mờ ảo.",
      summaryEn: "Fierce solar-wind bombardment sputters sodium off scorching rock, forming a tenuous comet-like plasma tail.",
      keywords: "bao tu gio mat troi cuc quang tia x sao thuy mercury solar flare",
    },
    Sun: {
      icon: "☀️",
      simType: "solar_flare",
      titleVi: "Bão Plasma Quang Cầu & Mưa Vành Nhật Hoa",
      titleEn: "Coronal Plasma Rain & Solar Super-Flares",
      windVi: "Gió Mặt Trời 1,5–2,8 tr km/h",
      windEn: "Solar wind 450–800 km/s",
      precipVi: "Cơn mưa plasma hàng chục triệu độ rơi dọc đường sức từ",
      precipEn: "Magnetic loops raining glowing coronal plasma",
      tempShort: "5.772 K bề mặt",
      tags: ["aurora_flare", "iron_rain", "super_storm"],
      summaryVi: "Những cung từ trường khổng lồ phun trào tia lửa X và trút các thác mưa plasma nóng sáng ngược về bề mặt quang cầu.",
      summaryEn: "Twisted magnetic arcades erupt as CMEs and cascade blazing plasma rain along coronal loops.",
      keywords: "plasma bao mat troi cuc quang nhat hoa sun flare coronal rain",
    },
    HD_189733_b: {
      icon: "🔷",
      simType: "glass_rain",
      titleVi: "Mưa Thủy Tinh Ngang Tốc Độ Siêu Thanh",
      titleEn: "Supersonic Sideways Molten Glass Rain",
      windVi: "Siêu bão 8.700 km/h (Mach 7)",
      windEn: "8,700 km/h (Mach 7 supersonic)",
      precipVi: "Hạt silicat nóng chảy đông cứng thành mảnh thủy tinh bay ngang xé gió",
      precipEn: "Silicate haze condensing into razor glass shards blown sideways",
      tempShort: "1.200 K (+930°C)",
      tags: ["glass_rain", "super_storm", "diamond_rain"],
      summaryVi: "Hành tinh xanh thẫm tuyệt đẹp nhìn từ xa nhưng bên trong là cơn bão 8.700 km/h quất những mảnh thủy tinh nóng chảy bay ngang toàn cầu!",
      summaryEn: "Deceptively cobalt-blue giant racked by 8,700 km/h winds whipping condensed silicate glass horizontally.",
      keywords: "mua thuy tinh thuy tinh gio sieu thanh sieu bao silicat hd 189733 b glass rain",
    },
    WASP_76_b: {
      icon: "🔥",
      simType: "iron_rain",
      titleVi: "Mưa Sắt Nóng Chảy Trên Bầu Trời Đêm",
      titleEn: "Molten Liquid Iron Rain on the Nightside",
      windVi: "Gió nhiệt 18.000 km/h",
      windEn: "Day-night jets ~18,000 km/h",
      precipVi: "Sắt bay hơi ở nửa ngày 2.400°C rồi ngưng tụ thành cơn mưa SẮT LỎNG ban đêm",
      precipEn: "Vaporized iron carried across terminator raining as liquid metal",
      tempShort: "2.400°C ngày / 1.500°C đêm",
      tags: ["iron_rain", "super_storm", "acid_rain"],
      summaryVi: "Mặt ban ngày nóng tới mức sắt bốc hơi thành mây kim loại, bị gió siêu tốc thổi sang mặt tối ngưng tụ thành mưa sắt nung đỏ!",
      summaryEn: "Dayside starlight vaporizes iron into clouds that sweep nightward and condense into scorching iron rain.",
      keywords: "mua sat sat nong chay kim loai dung nham sieu bao wasp 76 b iron rain",
    },
    "55_Cancri_e": {
      icon: "🌋",
      simType: "lava_storm",
      titleVi: "Đại Dương Dung Nham, Mưa Đá Silicat & Lõi Kim Cương",
      titleEn: "Lava Ocean, Silicate Storm & Diamond Mantel",
      windVi: "Đối lưu macma & gió đá 2.500 km/h",
      windEn: "Silicate-vapor wind 2,500 km/h",
      precipVi: "Mây đá bốc hơi trút mưa dung nham trên lớp vỏ giàu kim cương carbon",
      precipEn: "Rock-vapor clouds & lava hail atop diamond-rich crust",
      tempShort: "+2.400°C bán cầu ngày",
      tags: ["iron_rain", "diamond_rain", "acid_rain"],
      summaryVi: "Siêu Trái Đất giàu carbon nơi nửa cầu ngày là đại dương dung nham sôi sục còn tầng sâu nén hàng tỷ tấn kim cương.",
      summaryEn: "Carbon-rich Super-Earth blanketed in surging magma oceans beneath molten rock rain and diamond layers.",
      keywords: "dung nham macma lua mua kim cuong mua sat da nong chay 55 cancri e lava diamond",
    },
    Gliese_436_b: {
      icon: "❄️",
      simType: "ice_blizzard",
      titleVi: "Bão Hơi Nước Áp Suất Cao & 'Băng Nóng Cháy' 439°C",
      titleEn: "Burning 'Hot Ice' Storm at 439°C",
      windVi: "Gió khí quyển Hydro 2.100 km/h",
      windEn: "Hydrogen-rich jets 2,100 km/h",
      precipVi: "Tinh thể băng Ice-VII bị nén cứng dưới áp suất cực đại dù nhiệt độ trên 400°C",
      precipEn: "Exotic Ice-VII kept solid by crushing gravity at 439°C",
      tempShort: "+439°C (băng nén áp suất)",
      tags: ["ice_blizzard", "super_storm", "diamond_rain"],
      summaryVi: "Nghịch lý kỳ lạ nhất vũ trụ: lớp băng bên dưới nóng rực +439°C nhưng vẫn đóng băng rắn chắc nhờ lực nén khổng lồ cùng gió Hydro cuồn cuộn.",
      summaryEn: "Bizarre Ice-VII Neptune where crushing pressure locks 439°C water solidly frozen under howling H₂ gales.",
      keywords: "bang nong tuyet ap suat cao hai vuong tinh nong gliese 436 b hot ice blizzard",
    },
    Proxima_b: {
      icon: "🌌",
      simType: "aurora_flare",
      titleVi: "Cực Quang Vĩnh Cửu & Gió Biển Vành Đai Chạng Vạng",
      titleEn: "Perpetual Aurorae & Terminator Trade Winds",
      windVi: "Gió đối lưu ôn hòa 55–110 km/h",
      windEn: "Terminator flow 55–110 km/h",
      precipVi: "Mưa nhẹ dọc vành đai bình minh & rèm cực quang xanh-tím liên tục",
      precipEn: "Terminator drizzle & blazing permanent magnetospheric aurora",
      tempShort: "-39°C cân bằng",
      tags: ["aurora_flare", "water_rain", "ice_blizzard"],
      summaryVi: "Khóa thủy triều khiến bầu trời ngập tràn cực quang lộng lẫy do tia X sao Proxima kích hoạt, kèm mưa ẩm êm dịu ở dải ranh giới ngày-đêm.",
      summaryEn: "Tidally locked dusk belt lit by dazzling X-ray flare aurora curtains and misty ocean breezes.",
      keywords: "cuc quang bao tu mua nuoc mua nhe vung o duoc proxima centauri b aurora",
    },
    Ross_128_b: {
      icon: "🌧",
      simType: "water_rain",
      titleVi: "Mưa Ôn Hòa & Khí Quyển Êm Ả",
      titleEn: "Calm Temperate Rainfall & Gentle Skies",
      windVi: "Gió ôn đới 30–65 km/h",
      windEn: "Temperate winds 30–65 km/h",
      precipVi: "Mưa nước lỏng êm dịu dưới ánh mặt trời cam đỏ hiền hòa",
      precipEn: "Gentle liquid water clouds & seasonal mist",
      tempShort: "-20 đến +21°C",
      tags: ["water_rain", "aurora_flare"],
      summaryVi: "Nhờ sao chủ Ross 128 rất ít bùng phát bão từ, khí hậu nơi đây có mây ẩm dịu nhẹ và mưa nước ngọt ổn định hơn nhiều hành tinh lùn đỏ khác.",
      summaryEn: "Sheltered by a magnetically calm host star, enabling gentle rain clouds and placid oceans.",
      keywords: "mua nuoc on hoa khi hau em a nuoc long ross 128 b rain",
    },
    TRAPPIST_1e: {
      icon: "🌧",
      simType: "water_rain",
      titleVi: "Mây Nước Dày & Dải Mưa Đại Dương Toàn Cầu",
      titleEn: "Global Ocean Rainbelt & Moist Trade Clouds",
      windVi: "Gió biển 45–95 km/h",
      windEn: "Marine winds 45–95 km/h",
      precipVi: "Mưa rào nước lỏng tuần hoàn đều quanh đường xích đạo và bờ biển ấm",
      precipEn: "Persistent tropical liquid rainfall over open ocean",
      tempShort: "-22°C cân bằng (+15°C khí quyển)",
      tags: ["water_rain", "aurora_flare", "ice_blizzard"],
      summaryVi: "Mô phỏng JWST cho thấy TRAPPIST-1e nhiều khả năng sở hữu đại dương lỏng ấm dưới dải mây đối lưu thường xuyên đổ mưa.",
      summaryEn: "Substellar warm sea feeding lush cloud belts, crisp rainfall, and ice-capped night hemispheres.",
      keywords: "mua nuoc dai duong may am trappist 1e liquid water rain ocean",
    },
    Kepler_442b: {
      icon: "🌧",
      simType: "water_rain",
      titleVi: "Mưa Rừng Mưa & Siêu Khí Quyển Dày Ổn Định",
      titleEn: "Thick Temperate Atmosphere & Steady Rain",
      windVi: "Gió tầng thấp 35–80 km/h",
      windEn: "Steady breezes 35–80 km/h",
      precipVi: "Mưa nước áp suất cao rơi chậm trong không khí dày màu mật ong",
      precipEn: "Dense-air gentle rain showers beneath orange dwarf sun",
      tempShort: "-40°C (-5..+25°C khi có CO₂)",
      tags: ["water_rain", "super_storm"],
      summaryVi: "Trọng lực 1.3g giữ khí quyển dày và bầu trời màu hổ phách dịu mát với lượng mưa dồi dào nuôi dưỡng tiềm năng sinh quyển.",
      summaryEn: "1.3g gravity sustains an amber-lit thick atmosphere with generous steady ocean precipitation.",
      keywords: "mua nuoc khi quyen day on dinh kepler 442b water rain",
    },
    Kepler_452b: {
      icon: "⛈",
      simType: "water_rain",
      titleVi: "Mưa Nhiệt Đới Ẩm & Mây Hơi Nước Dày",
      titleEn: "Warm Humid Monsoons & Thick Vapor Clouds",
      windVi: "Gió đối lưu mạnh 70–130 km/h",
      windEn: "Humid currents 70–130 km/h",
      precipVi: "Mưa rào nhiệt đới nặng hạt do sao chủ G2 sáng hơn Mặt Trời 20%",
      precipEn: "Heavy warm monsoon rain under elder Sun-twin light",
      tempShort: "-8°C cân bằng (+32°C nhà kính)",
      tags: ["water_rain", "super_storm", "acid_rain"],
      summaryVi: "Như hình ảnh Trái Đất tương lai: khí hậu ấm ẩm giàu hơi nước, mây giông trắng xóa và những trận mưa nhiệt đới rả rích.",
      summaryEn: "Sun-like star drives vigorous evaporation, towering thunderheads, and torrential tropical showers.",
      keywords: "mua nhiet doi bao am may hoi nuoc kepler 452b rain storm",
    },
    TOI_700_d: {
      icon: "🌧",
      simType: "water_rain",
      titleVi: "Mây Tản Nhiệt Dưới Sao & Mưa Biển Ấm",
      titleEn: "Reflective Cloud Shield & Oceanic Showers",
      windVi: "Gió hoàn lưu 50–100 km/h",
      windEn: "Circulation 50–100 km/h",
      precipVi: "Mưa nước lỏng đều đặn từ dải mây trắng che nắng vùng dưới sao",
      precipEn: "Substellar anvil clouds yielding steady ocean showers",
      tempShort: "-5°C cân bằng",
      tags: ["water_rain", "aurora_flare"],
      summaryVi: "Mô hình khí hậu 3D của NASA cho thấy một chiếc ô mây rộng lớn giúp giữ nhiệt độ dịu mát và tạo mưa nước ngọt liên tục.",
      summaryEn: "NASA 3D GCM models show bright protective cloud canopies sustaining calm temperate rain.",
      keywords: "mua nuoc may trang on doi toi 700 d rain water",
    },
    LHS_1140_b: {
      icon: "❄️",
      simType: "ice_blizzard",
      titleVi: "Đại Dương Mắt Bò & Bão Tuyết Vành Đai Băng",
      titleEn: "Bullseye Sea Mist & Surrounding Ice Blizzards",
      windVi: "Gió vùng băng 80–145 km/h",
      windEn: "Glacial gales 80–145 km/h",
      precipVi: "Mưa ấm tại 'hồ mắt bò' giữa biển, tuyết và băng trắng xóa quanh vành đai",
      precipEn: "Ice crystals & frost squalls encircling warm central sea",
      tempShort: "-47°C (+20°C tâm biển)",
      tags: ["ice_blizzard", "water_rain"],
      summaryVi: "Bức xạ yếu khiến 85% hành tinh phủ tuyết băng lộng gió, riêng tâm dưới mặt trời nở ra một đại dương mắt bò ấm 20°C.",
      summaryEn: "A dazzling 4,000 km open-ocean eye surrounded by howling snow squalls across global sea ice.",
      keywords: "bao tuyet bang dai duong mat bo lhs 1140 b snow ice water",
    },
    K2_18b: {
      icon: "⛈",
      simType: "super_storm",
      titleVi: "Siêu Bão Hydro & Mưa Hơi Nước Đại Dương Hycean",
      titleEn: "Hydrogen Super-Gales Over Global Hycean Sea",
      windVi: "Gió tầng trên 350–600 km/h",
      windEn: "H₂ jet streams 350–600 km/h",
      precipVi: "Mưa nước áp suất cao trút từ tầng mây hơi nước trong bầu trời Hydro",
      precipEn: "High-pressure water cloudbursts under deep H₂ sky",
      tempShort: "-18°C tầng mây",
      tags: ["super_storm", "water_rain", "diamond_rain"],
      summaryVi: "Dưới bầu khí quyển giàu Hydro-Metan, các dải bão trắng cuộn xoáy tạo nên những cơn mưa đại dương lớn gấp nhiều lần Trái Đất.",
      summaryEn: "Thick H₂-CH₄ skies churn giant marine squalls dropping rain straight into an endless global ocean.",
      keywords: "sieu bao mua nuoc dai duong hydro metan k2 18 b hycean storm",
    },
    TRAPPIST_1f: {
      icon: "❄️",
      simType: "ice_blizzard",
      titleVi: "Thế Giới Băng Hà & Tuyết Tinh Thể Mùa Đông",
      titleEn: "Glacial Ice World & Sparkling Frost Blizzards",
      windVi: "Gió lạnh 70–130 km/h",
      windEn: "Polar gales 70–130 km/h",
      precipVi: "Bão tuyết tinh thể băng khô & sương muối trên đại dương đóng băng",
      precipEn: "Shimmering ice-crystal snowstorms over frozen sea",
      tempShort: "-54°C cân bằng",
      tags: ["ice_blizzard", "aurora_flare"],
      summaryVi: "Lượng nước khổng lồ đóng băng thành lớp vỏ tuyết trắng sáng dưới những cơn gió lạnh và các vệt cực quang hồng tím.",
      summaryEn: "Crisp snowstorms whirl across a sunlit ice shell holding 200× more water than Earth.",
      keywords: "bao tuyet bang gia lanh gia trappist 1f snow ice blizzard",
    },
    Kepler_186f: {
      icon: "❄️",
      simType: "ice_blizzard",
      titleVi: "Chiều Hoàng Hôn Đỏ & Tuyết Nhẹ Ôn Đới",
      titleEn: "Crimson-Tinted Snowfall & Cool Twilight Winds",
      windVi: "Gió mùa 40–90 km/h",
      windEn: "Breezes 40–90 km/h",
      precipVi: "Tuyết mịn và mưa lạnh xen kẽ dưới ánh sao lùn đỏ ấm áp",
      precipEn: "Cool sleet & snow flurries under crimson starlight",
      tempShort: "-85°C (0°C nếu dày CO₂)",
      tags: ["ice_blizzard", "water_rain"],
      summaryVi: "Nằm ở rìa ngoài vùng ở được nên khí hậu mát lạnh quanh năm với mưa tuyết lấp lánh dưới sắc nắng đỏ dịu.",
      summaryEn: "Outer habitable edge bathed in perpetual sunset amber casting drifting frost and cool rains.",
      keywords: "tuyet bang lanh mua lanh hoang hon do kepler 186f snow",
    },
  };

  function getWeather(bodyId) {
    return PLANET_WEATHER_DB[bodyId] || null;
  }

  function getSearchKeywords(bodyId) {
    const w = PLANET_WEATHER_DB[bodyId];
    if (!w) return "";
    const presetTerms = w.tags.map((tid) => {
      const p = PRESET_MAP[tid];
      return p ? `${p.vi} ${p.en} ${p.terms.join(" ")}` : tid;
    }).join(" ");
    return `${w.titleVi} ${w.titleEn} ${w.precipVi} ${w.precipEn} ${w.keywords} ${presetTerms} thoi tiet weather`;
  }

  function getSimilarPlanets(bodyId, limit) {
    const src = PLANET_WEATHER_DB[bodyId];
    if (!src) return [];
    const maxItems = limit || 4;
    const results = [];
    Object.keys(PLANET_WEATHER_DB).forEach((id) => {
      if (id === bodyId) return;
      const cand = PLANET_WEATHER_DB[id];
      const sharedTags = src.tags.filter((t) => cand.tags.includes(t));
      if (!sharedTags.length && cand.simType !== src.simType) return;
      let raw = 0;
      if (cand.tags[0] === src.tags[0]) raw += 3.2;
      else if (cand.tags.includes(src.tags[0]) || src.tags.includes(cand.tags[0])) raw += 2.0;
      if (cand.simType === src.simType) raw += 2.2;
      raw += sharedTags.length * 1.45;
      const scorePct = Math.min(97, Math.max(54, Math.round(42 + raw * 7.2)));
      results.push({
        id,
        scorePct,
        weather: cand,
        sharedTags,
        sharedTagLabelsVi: sharedTags.map((t) => (PRESET_MAP[t] ? `${PRESET_MAP[t].icon} ${PRESET_MAP[t].vi}` : t)),
        sharedTagLabelsEn: sharedTags.map((t) => (PRESET_MAP[t] ? `${PRESET_MAP[t].icon} ${PRESET_MAP[t].en}` : t)),
      });
    });
    results.sort((a, b) => b.scorePct - a.scorePct);
    return results.slice(0, maxItems);
  }

  function matchWeatherQuery(normQuery) {
    const q = (normQuery || "").trim();
    if (!q || q.length < 2) return null;
    let matchedPresets = WEATHER_PRESETS.filter((p) =>
      p.terms.some((term) => q.includes(term) || (q.length >= 3 && term.includes(q)))
    );
    if (!matchedPresets.length) {
      if (q === "mua" || q === "rain") {
        matchedPresets = WEATHER_PRESETS.filter((p) => p.id === "water_rain");
      } else if (q === "gio" || q === "wind" || q === "bao" || q === "storm") {
        matchedPresets = WEATHER_PRESETS.filter((p) => p.id === "super_storm" || p.id === "dust_storm");
      }
    }
    if (!matchedPresets.length) return null;
    const presetIds = matchedPresets.map((p) => p.id);
    const ranked = [];
    Object.keys(PLANET_WEATHER_DB).forEach((id) => {
      const w = PLANET_WEATHER_DB[id];
      const hits = presetIds.filter((pid) => w.tags.includes(pid));
      if (hits.length) {
        const primaryHit = presetIds.includes(w.tags[0]) ? 4 : 0;
        ranked.push({ id, score: primaryHit + hits.length, weather: w });
      }
    });
    ranked.sort((a, b) => b.score - a.score);
    const labelVi = matchedPresets.map((p) => `${p.icon} ${p.vi}`).join(" • ");
    const labelEn = matchedPresets.map((p) => `${p.icon} ${p.en}`).join(" • ");
    return {
      matchedPresets,
      matchedIds: ranked.map((r) => r.id),
      similarNoteVi: `Hành tinh có hiện tượng tương tự (${labelVi})`,
      similarNoteEn: `Worlds sharing similar weather (${labelEn})`,
    };
  }

  /* =================================================================
     INSIDE-PLANET BIOMES & 360° ATMOSPHERIC / SURFACE SCENES (22 WORLDS)
     ================================================================= */
  const PLANET_BIOMES = {
    Saturn: {
      surfaceType: "gas_clouds",
      atmosphereThickness: 1.0,
      maxAltKm: 140,
      sky: ["#0B1024", "#322A1E", "#9C7B48"],
      ground: ["#6E5532", "#4B3A22", "#2D2113", "#120D08"],
      starColor: "#FFF2CE", starRadius: 9, starAz: 38, starAlt: 32, starGlow: "rgba(255, 224, 150, 0.45)",
      hasRings: true,
      hasAurora: true,
      envVi: "Trong tầng mây amoniac vàng & vành đai rực rỡ trên cao",
      envEn: "Inside golden ammonia cloud canyons beneath sweeping rings",
    },
    Jupiter: {
      surfaceType: "gas_clouds",
      atmosphereThickness: 1.0,
      maxAltKm: 150,
      sky: ["#101829", "#4B3429", "#AE6741"],
      ground: ["#7D442B", "#522A1C", "#2E170E", "#120906"],
      starColor: "#FFF0D0", starRadius: 11, starAz: 25, starAlt: 28, starGlow: "rgba(255, 210, 145, 0.42)",
      hasAurora: true,
      envVi: "Giữa cơn bão Vết Đỏ & tầng mây xoáy đa tầng",
      envEn: "Deep inside Great Red Spot vortex cloud walls",
    },
    Mars: {
      surfaceType: "rocky_canyon",
      atmosphereThickness: 0.44,
      maxAltKm: 36,
      sky: ["#191624", "#6B412C", "#C56B41"],
      ground: ["#8B4628", "#652F1A", "#461E11", "#200C07"],
      starColor: "#FFE8CF", starRadius: 14, starAz: 45, starAlt: 24, starGlow: "rgba(255, 185, 130, 0.55)",
      envVi: "Hẻm núi đá đỏ oxit sắt & gió bụi mù mịt",
      envEn: "Inside crimson iron-oxide canyons & rust dust gales",
    },
    Venus: {
      surfaceType: "rocky_canyon",
      atmosphereThickness: 1.0,
      maxAltKm: 68,
      sky: ["#2D260F", "#7E6723", "#C59E3A"],
      ground: ["#6C4A1E", "#4A3013", "#2F1C0A", "#190E05"],
      starColor: "#FFEBB0", starRadius: 24, starAz: 18, starAlt: 36, starGlow: "rgba(255, 226, 120, 0.42)",
      hasVirgaEvap: true,
      envVi: "Bầu trời axit H₂SO₄ đặc quánh & mặt đất bazan +464°C",
      envEn: "Inside dense yellow H₂SO₄ acid clouds over +464°C basalt plains",
    },
    Earth: {
      surfaceType: "ocean_coast",
      atmosphereThickness: 0.78,
      maxAltKm: 42,
      sky: ["#0B1E42", "#1B487B", "#5289B8"],
      ground: ["#1B3B5E", "#122943", "#0D2036", "#06111F"],
      starColor: "#FFF8E4", starRadius: 20, starAz: 40, starAlt: 26, starGlow: "rgba(255, 240, 195, 0.65)",
      hasAurora: true,
      envVi: "Bầu khí quyển giàu O₂, mưa đại dương & cực quang",
      envEn: "Inside nitrogen-oxygen sky above rolling oceans & polar aurora",
    },
    Moon: {
      surfaceType: "rocky_canyon",
      atmosphereThickness: 0.04,
      maxAltKm: 18,
      sky: ["#020307", "#05070E", "#141926"],
      ground: ["#565B68", "#3F434F", "#2D313B", "#161920"],
      starColor: "#FFFDF5", starRadius: 20, starAz: 58, starAlt: 30, starGlow: "rgba(255, 248, 224, 0.80)",
      hasEarthInSky: true,
      envVi: "Bề mặt hố va chạm tro xám tĩnh lặng dưới bầu trời đầy sao",
      envEn: "On the airless gray regolith crater floor under starry black sky",
    },
    Mercury: {
      surfaceType: "rocky_canyon",
      atmosphereThickness: 0.08,
      maxAltKm: 20,
      sky: ["#04050B", "#120F1C", "#2A2029"],
      ground: ["#60544F", "#473D39", "#2E2724", "#171210"],
      starColor: "#FFF6D8", starRadius: 36, starAz: 30, starAlt: 34, starGlow: "rgba(255, 210, 120, 0.85)",
      hasAurora: true,
      envVi: "Vách đá cháy nắng đối diện Mặt Trời khổng lồ & gió plasma",
      envEn: "Scorched crater cliffs facing the huge Sun & plasma gusts",
    },
    Sun: {
      surfaceType: "solar_corona",
      atmosphereThickness: 0.92,
      maxAltKm: 500,
      sky: ["#2D0802", "#8A2407", "#F26E1B"],
      ground: ["#FF8924", "#E6520B", "#B82A04", "#5E0E01"],
      starColor: "#FFF4C8", starRadius: 48, starAz: 0, starAlt: 18, starGlow: "rgba(255, 195, 75, 0.82)",
      hasAurora: true,
      envVi: "Trong vành nhật hoa cuồn cuộn thác mưa plasma hàng triệu độ",
      envEn: "Inside blazing magnetic coronal loops & cascading plasma rain",
    },
    HD_189733_b: {
      surfaceType: "gas_clouds",
      atmosphereThickness: 1.0,
      maxAltKm: 110,
      sky: ["#041236", "#0C3B88", "#2B7DE3"],
      ground: ["#1356B0", "#0C397A", "#061D47", "#030D24"],
      starColor: "#FFE2AD", starRadius: 28, starAz: -24, starAlt: 22, starGlow: "rgba(130, 200, 255, 0.55)",
      envVi: "Giữa tầng mây xanh coban siêu bão 8.700 km/h mưa thủy tinh ngang",
      envEn: "Inside cobalt silicate clouds lashed by 8,700 km/h glass rain",
    },
    WASP_76_b: {
      surfaceType: "lava_ocean",
      atmosphereThickness: 0.96,
      maxAltKm: 95,
      sky: ["#120408", "#4D1214", "#B83619"],
      ground: ["#4A140C", "#2A0A06", "#C93D0E", "#4A0B03"],
      starColor: "#FFF0C2", starRadius: 42, starAz: 14, starAlt: 20, starGlow: "rgba(255, 118, 46, 0.80)",
      envVi: "Ranh giới ngày-đêm trên biển dung nham ngập mưa sắt nóng chảy",
      envEn: "At the fiery terminator above molten magma & liquid iron rain",
    },
    "55_Cancri_e": {
      surfaceType: "lava_ocean",
      atmosphereThickness: 0.88,
      maxAltKm: 75,
      sky: ["#160706", "#5E190C", "#D6561D"],
      ground: ["#36140D", "#1E0B07", "#E65214", "#571204"],
      starColor: "#FFE49E", starRadius: 38, starAz: -18, starAlt: 25, starGlow: "rgba(255, 148, 52, 0.82)",
      envVi: "Bên trên đại dương dung nham rực lửa & lớp vỏ giàu kim cương",
      envEn: "Inside scorching silicate skies over churning magma seas",
    },
    Gliese_436_b: {
      surfaceType: "ice_glacier",
      atmosphereThickness: 0.92,
      maxAltKm: 85,
      sky: ["#0B1A33", "#1F446E", "#658BA8"],
      ground: ["#486F91", "#2A4763", "#1B334B", "#0D1A29"],
      starColor: "#FF844B", starRadius: 34, starAz: 28, starAlt: 22, starGlow: "rgba(255, 120, 68, 0.58)",
      hasHotIceGlow: true,
      envVi: "Giữa bão hydro trên mặt băng nén siêu nóng +439°C phát sáng",
      envEn: "Inside howling H₂ gales atop glowing +439°C pressurized Ice-VII",
    },
    Proxima_b: {
      surfaceType: "ocean_coast",
      atmosphereThickness: 0.68,
      maxAltKm: 44,
      sky: ["#0D0D20", "#2F1936", "#8B3942"],
      ground: ["#232234", "#171724", "#15253A", "#081220"],
      starColor: "#FF5E42", starRadius: 32, starAz: 0, starAlt: 15, starGlow: "rgba(255, 88, 66, 0.68)",
      hasAurora: true,
      envVi: "Vành đai hoàng hôn vĩnh cửu ngập cực quang dưới ánh lùn đỏ Proxima",
      envEn: "Inside the twilight sea belt ablaze with Proxima aurora curtains",
    },
    Ross_128_b: {
      surfaceType: "ocean_coast",
      atmosphereThickness: 0.72,
      maxAltKm: 40,
      sky: ["#161428", "#4A2A3B", "#A85950"],
      ground: ["#272738", "#1B2133", "#142D46", "#081626"],
      starColor: "#FF7852", starRadius: 27, starAz: 34, starAlt: 22, starGlow: "rgba(255, 130, 88, 0.58)",
      envVi: "Bờ biển ôn hòa dưới bầu trời hồng cam dịu êm & mưa nước ngọt",
      envEn: "Calm ocean shore beneath warm crimson-amber clouds & gentle rain",
    },
    TRAPPIST_1e: {
      surfaceType: "ocean_coast",
      atmosphereThickness: 0.76,
      maxAltKm: 42,
      sky: ["#171024", "#4A2036", "#A64B4A"],
      ground: ["#242638", "#182135", "#13304D", "#071526"],
      starColor: "#FF5238", starRadius: 36, starAz: 8, starAlt: 24, starGlow: "rgba(255, 92, 62, 0.65)",
      hasSiblingMoons: true,
      hasAurora: true,
      envVi: "Đại dương ấm áp & dải mây đối lưu cùng các hành tinh chị em trên cao",
      envEn: "Substellar ocean coast with sibling worlds visible in crimson sky",
    },
    Kepler_442b: {
      surfaceType: "ocean_coast",
      atmosphereThickness: 0.85,
      maxAltKm: 46,
      sky: ["#17182B", "#4B413C", "#BD8652"],
      ground: ["#383430", "#222936", "#16354C", "#0A1B2A"],
      starColor: "#FFB468", starRadius: 23, starAz: -32, starAlt: 28, starGlow: "rgba(255, 180, 102, 0.56)",
      envVi: "Bầu khí quyển dày màu hổ phách & cơn mưa dịu nuôi đại dương rộng",
      envEn: "Thick amber sky pouring gentle rain across broad deep oceans",
    },
    Kepler_452b: {
      surfaceType: "ocean_coast",
      atmosphereThickness: 0.86,
      maxAltKm: 48,
      sky: ["#0B2242", "#205482", "#6A9EC2"],
      ground: ["#21465C", "#16384F", "#102B42", "#071524"],
      starColor: "#FFF5D6", starRadius: 22, starAz: 42, starAlt: 29, starGlow: "rgba(255, 240, 190, 0.65)",
      envVi: "Khí hậu nhiệt đới ẩm với tầng mây giông trắng xóa & mưa rào ấm",
      envEn: "Humid tropical ocean under towering bright monsoon thunderheads",
    },
    TOI_700_d: {
      surfaceType: "ocean_coast",
      atmosphereThickness: 0.78,
      maxAltKm: 42,
      sky: ["#151326", "#44283D", "#9B5956"],
      ground: ["#2B2A3A", "#1C293B", "#143049", "#081726"],
      starColor: "#FF6B48", starRadius: 30, starAz: -12, starAlt: 26, starGlow: "rgba(255, 118, 82, 0.56)",
      envVi: "Dưới chiếc ô mây trắng tản nhiệt che nắng & làn mưa biển ôn hòa",
      envEn: "Beneath reflective sunlit anvil clouds feeding steady sea showers",
    },
    LHS_1140_b: {
      surfaceType: "ice_glacier",
      atmosphereThickness: 0.66,
      maxAltKm: 38,
      sky: ["#0D182C", "#2A364F", "#7E676E"],
      ground: ["#7B96B2", "#4E6A85", "#19354F", "#0A1B2C"],
      starColor: "#FF6848", starRadius: 28, starAz: 22, starAlt: 20, starGlow: "rgba(255, 118, 84, 0.54)",
      envVi: "Vành đai núi băng tuyết trắng vây quanh hồ đại dương mắt bò 20°C",
      envEn: "Glacial snow cliffs framing the warm open-ocean bullseye sea",
    },
    K2_18b: {
      surfaceType: "gas_clouds",
      atmosphereThickness: 0.96,
      maxAltKm: 105,
      sky: ["#08162C", "#163B63", "#4E82A8"],
      ground: ["#2C5A7D", "#1A3D59", "#0E283F", "#05121F"],
      starColor: "#FF7852", starRadius: 26, starAz: -38, starAlt: 24, starGlow: "rgba(152, 210, 255, 0.45)",
      envVi: "Trong khí quyển Hydro-Metan trên đại dương nước sâu toàn cầu",
      envEn: "Inside H₂ cloud decks churning above a global Hycean ocean",
    },
    TRAPPIST_1f: {
      surfaceType: "ice_glacier",
      atmosphereThickness: 0.58,
      maxAltKm: 36,
      sky: ["#0F0D22", "#311C3B", "#784452"],
      ground: ["#8DA9C4", "#5F7C9B", "#3C5775", "#1A2B3E"],
      starColor: "#FF4E36", starRadius: 31, starAz: -15, starAlt: 19, starGlow: "rgba(255, 86, 62, 0.58)",
      hasAurora: true,
      hasSiblingMoons: true,
      envVi: "Thế giới băng tuyết lấp lánh dưới dải cực quang & sao chị em",
      envEn: "Frozen crystalline snowfields lit by aurorae & sibling worlds",
    },
    Kepler_186f: {
      surfaceType: "ice_glacier",
      atmosphereThickness: 0.54,
      maxAltKm: 36,
      sky: ["#1A1021", "#542632", "#A44C42"],
      ground: ["#785B63", "#4F3F49", "#373545", "#1A1B28"],
      starColor: "#FF5C3E", starRadius: 24, starAz: 16, starAlt: 16, starGlow: "rgba(255, 102, 72, 0.62)",
      envVi: "Buổi chiều hoàng hôn đỏ vĩnh cửu cùng bông tuyết lất phất",
      envEn: "Perpetual crimson twilight casting cool frost across snowy hills",
    },
  };

  function getBiomeInfo(bodyId, altFrac, lang) {
    const b = PLANET_BIOMES[bodyId] || PLANET_BIOMES.Earth;
    const isEn = lang === "en";
    const frac = Math.max(0.02, Math.min(1.0, altFrac == null ? 0.42 : altFrac));
    const maxKm = b.maxAltKm || 45;
    const altKm = Math.max(0.2, +(frac * maxKm).toFixed(1));
    let layerVi = "Giữa bão khí quyển";
    let layerEn = "Mid Atmosphere";
    if (frac >= 0.72) {
      layerVi = "Tầng mây cao";
      layerEn = "Upper Cloud Deck";
    } else if (frac < 0.28) {
      if (b.surfaceType === "gas_clouds") {
        layerVi = "Tầng áp suất sâu";
        layerEn = "Deep Pressure Layer";
      } else if (b.surfaceType === "lava_ocean") {
        layerVi = "Sát mặt dung nham";
        layerEn = "Magma Surface";
      } else {
        layerVi = "Sát mặt đất";
        layerEn = "Ground Surface";
      }
    }
    return {
      biome: b,
      surfaceType: b.surfaceType,
      maxAltKm: maxKm,
      altKm,
      layerVi,
      layerEn,
      layerLabel: isEn ? layerEn : layerVi,
      envLabel: isEn ? b.envEn : b.envVi,
    };
  }

  /* =================================================================
     REAL-TIME PARTICLE & INSIDE-PLANET ATMOSPHERIC RENDERER (60 FPS SAFE)
     ================================================================= */
  const MAX_PARTICLES = 110;
  const _pool = [];
  const _splashes = [];
  let _lastSimKey = "";
  let _prevInsideYaw = null;

  function ensurePool(simType, cw, ch) {
    const key = `${simType}|${Math.round(cw / 20)}|${Math.round(ch / 20)}`;
    if (_pool.length === MAX_PARTICLES && _lastSimKey === key) return;
    _lastSimKey = key;
    if (_pool.length !== MAX_PARTICLES) {
      _pool.length = 0;
      for (let i = 0; i < MAX_PARTICLES; i++) {
        _pool.push({
          x: Math.random() * cw,
          y: Math.random() * ch,
          vx: 0,
          vy: 0,
          len: 10,
          sz: 2,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.6,
          depth: 0.5 + (i % 5) * 0.14,
        });
      }
    }
    _pool.forEach((p, i) => {
      p.x = ((i * 73 + Math.random() * 40) % Math.max(1, cw));
      p.y = ((i * 41 + Math.random() * 40) % Math.max(1, ch));
      p.phase = i * 0.61;
      p.depth = 0.45 + (i % 5) * 0.14;
      if (simType === "glass_rain") {
        p.vx = 560 + (i % 5) * 95;
        p.vy = 55 + (i % 4) * 18;
        p.len = 30 + (i % 5) * 12;
      } else if (simType === "iron_rain") {
        p.vx = -90 - (i % 4) * 32;
        p.vy = 320 + (i % 5) * 60;
        p.len = 20 + (i % 4) * 9;
      } else if (simType === "lava_storm") {
        p.vx = (Math.random() - 0.5) * 65;
        p.vy = -70 - (i % 5) * 30;
        p.sz = 1.7 + (i % 4) * 0.9;
      } else if (simType === "diamond_rain") {
        p.vx = -48 - (i % 4) * 18;
        p.vy = 135 + (i % 5) * 28;
        p.sz = 2.2 + (i % 4) * 0.9;
      } else if (simType === "acid_rain") {
        p.vx = -115 - (i % 4) * 28;
        p.vy = 250 + (i % 5) * 45;
        p.len = 16 + (i % 4) * 8;
      } else if (simType === "water_rain") {
        p.vx = -72 - (i % 4) * 20;
        p.vy = 310 + (i % 5) * 45;
        p.len = 18 + (i % 4) * 8;
      } else if (simType === "ice_blizzard") {
        p.vx = -140 - (i % 5) * 28;
        p.vy = 72 + (i % 4) * 24;
        p.sz = 1.5 + (i % 4) * 0.8;
      } else if (simType === "dust_storm") {
        p.vx = 270 + (i % 6) * 58;
        p.vy = -10 + (i % 3) * 14;
        p.len = 26 + (i % 5) * 16;
        p.sz = 1.6 + (i % 3) * 0.8;
      } else if (simType === "super_storm") {
        p.vx = 320 + (i % 5) * 70;
        p.vy = 34 + Math.sin(i) * 24;
        p.len = 28 + (i % 5) * 14;
      } else if (simType === "aurora_flare") {
        p.vx = -34 - (i % 4) * 14;
        p.vy = 140 + (i % 5) * 32;
        p.len = 11 + (i % 4) * 5;
        p.sz = 1.4 + (i % 3) * 0.7;
      } else if (simType === "solar_flare") {
        p.vx = 185 + (i % 5) * 42;
        p.vy = 95 + (i % 4) * 35;
        p.len = 20 + (i % 4) * 10;
      } else {
        p.vx = (i % 2 === 0 ? 1 : -1) * (12 + (i % 4) * 6);
        p.vy = -6 - (i % 3) * 4;
        p.sz = 1.1 + (i % 3) * 0.5;
      }
      p.alpha = 0.38 + (i % 5) * 0.12;
    });
  }

  function wrapAngle180(deg) {
    return ((((deg + 540) % 360) + 360) % 360) - 180;
  }

  function drawHorizonClouds(ctx, cw, horizonY, yawRad, timeSec, biome, simType, lightningAmp) {
    const cloudCol = simType === "acid_rain"
      ? "rgba(218, 184, 72, 0.34)"
      : simType === "glass_rain"
        ? "rgba(74, 152, 245, 0.36)"
        : simType === "dust_storm"
          ? "rgba(214, 118, 66, 0.36)"
          : (simType === "iron_rain" || simType === "lava_storm")
            ? "rgba(184, 72, 34, 0.32)"
            : "rgba(214, 232, 255, 0.24)";
    const thick = biome.atmosphereThickness || 0.7;
    if (thick < 0.2) return;

    const layers = [
      { yOff: -0.34, amp: 24, spd: 0.18, freq: 4, alpha: 0.48 * thick },
      { yOff: -0.20, amp: 18, spd: 0.32, freq: 6, alpha: 0.62 * thick },
    ];
    layers.forEach((L, li) => {
      const yBase = horizonY * (1 + L.yOff);
      ctx.save();
      ctx.globalAlpha = Math.min(0.95, L.alpha + lightningAmp * 0.25);
      ctx.fillStyle = cloudCol;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(cw, 0);
      for (let x = cw; x >= 0; x -= 18) {
        const ang = (x / Math.max(1, cw)) * 1.45 + yawRad + timeSec * L.spd * 0.25;
        const h = Math.sin(ang * L.freq) * L.amp + Math.cos(ang * (L.freq + 3) + li) * (L.amp * 0.55);
        ctx.lineTo(x, yBase + h);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  function drawSeamlessRidge(ctx, cw, ch, baseY, amp, yawRad, freq1, freq2, phase, fillStyle, strokeStyle) {
    ctx.save();
    ctx.fillStyle = fillStyle;
    ctx.beginPath();
    ctx.moveTo(0, ch);
    for (let x = 0; x <= cw; x += 12) {
      const a = (x / Math.max(1, cw)) * 1.45 + yawRad;
      const n = Math.sin(a * freq1 + phase) * 0.58 + Math.sin(a * freq2 - phase * 1.7) * 0.32 + Math.cos(a * (freq1 + freq2) + phase) * 0.16;
      ctx.lineTo(x, baseY - n * amp);
    }
    ctx.lineTo(cw, ch);
    ctx.closePath();
    ctx.fill();
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawInsidePlanetScene(ctx, cw, ch, bodyId, cam, timeSec, dt, lang) {
    if (!ctx) return;
    const w = PLANET_WEATHER_DB[bodyId] || PLANET_WEATHER_DB.Saturn;
    const biome = PLANET_BIOMES[bodyId] || PLANET_BIOMES.Saturn;
    const simType = w.simType || "vacuum";
    const yawDeg = (cam && Number.isFinite(cam.yawDeg)) ? cam.yawDeg : 0;
    const pitchDeg = (cam && Number.isFinite(cam.pitchDeg)) ? cam.pitchDeg : 6;
    const altFrac = Math.max(0.02, Math.min(1.0, (cam && Number.isFinite(cam.altFrac)) ? cam.altFrac : 0.42));
    const yawRad = yawDeg * (Math.PI / 180);

    const stepDt = Math.max(0.004, Math.min(0.05, dt || 0.016));
    let dYawPx = 0;
    if (_prevInsideYaw !== null) {
      const dYaw = wrapAngle180(yawDeg - _prevInsideYaw);
      dYawPx = -dYaw * (cw / 95);
    }
    _prevInsideYaw = yawDeg;

    const horizonY = Math.max(ch * 0.20, Math.min(ch * 0.84, ch * (0.55 + (pitchDeg / 58) * 0.32)));
    const stormDensity = Math.max(0.42, Math.min(1.15, 1.18 - altFrac * 0.65));

    // Lightning timing inside clouds
    let lightningAmp = 0;
    if (simType === "super_storm" || simType === "acid_rain" || simType === "water_rain" || simType === "iron_rain") {
      const pulse = Math.sin(timeSec * 3.9) * Math.sin(timeSec * 12.7);
      if (pulse > 0.88) lightningAmp = (pulse - 0.88) / 0.12;
    }

    ctx.save();

    // 1. Opaque Atmospheric Sky Dome
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 42);
    skyGrad.addColorStop(0, biome.sky[0]);
    skyGrad.addColorStop(0.55, biome.sky[1]);
    skyGrad.addColorStop(1, biome.sky[2]);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, cw, ch);

    if (lightningAmp > 0.05) {
      ctx.fillStyle = `rgba(215, 236, 255, ${(lightningAmp * 0.26).toFixed(3)})`;
      ctx.fillRect(0, 0, cw, horizonY + 30);
    }

    // 2. Crisp Upper Sky Stars on thin/airless worlds (Moon, Mercury, Mars upper sky)
    if (biome.atmosphereThickness < 0.48) {
      const starVis = (1 - biome.atmosphereThickness * 1.9) * (0.55 + altFrac * 0.45);
      for (let i = 0; i < 42; i++) {
        const sAz = (i * 83.7) % 360;
        const rel = wrapAngle180(sAz - yawDeg);
        if (Math.abs(rel) > 65) continue;
        const sx = cw * 0.5 + (rel / 95) * cw;
        const sy = Math.max(12, ((i * 37.3) % Math.max(40, horizonY - 24)));
        const tw = 0.6 + 0.4 * Math.sin(timeSec * 2.2 + i);
        ctx.fillStyle = `rgba(244, 240, 232, ${(Math.max(0.08, starVis) * tw).toFixed(3)})`;
        ctx.fillRect(sx, sy, (i % 5 === 0 ? 2 : 1.3), (i % 5 === 0 ? 2 : 1.3));
      }
    }

    // 3. Host Star (or Sun blazing corona) in sky
    const relStarAz = wrapAngle180((biome.starAz || 30) - yawDeg);
    if (Math.abs(relStarAz) < 88) {
      const sx = cw * 0.5 + (relStarAz / 95) * cw;
      const sy = horizonY - ((biome.starAlt || 24) / 60) * ch * 0.62;
      if (sy > -60 && sy < horizonY + 45) {
        const sr = biome.starRadius || 20;
        const halo = ctx.createRadialGradient(sx, sy, sr * 0.25, sx, sy, sr * 4.4);
        halo.addColorStop(0, biome.starGlow || "rgba(255,220,150,0.65)");
        halo.addColorStop(1, "rgba(255,180,100,0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(sx, sy, sr * 4.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = biome.starColor || "#FFF6DC";
        ctx.globalAlpha = biome.atmosphereThickness > 0.85 ? 0.55 : 0.94;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    // 4. Special Sky Landmarks (Saturn Overhead Rings, Earth from Moon, Sibling Moons, Aurorae)
    if (biome.hasRings) {
      ctx.save();
      const ringShift = wrapAngle180(-yawDeg) * 0.7;
      ctx.translate(cw * 0.5 + ringShift * 1.1, horizonY + ch * 0.16);
      ctx.rotate(-0.34);
      const rBands = [
        { rx: cw * 1.18, ry: ch * 0.44, lw: 16, col: "rgba(232, 206, 152, 0.30)" },
        { rx: cw * 1.07, ry: ch * 0.39, lw: 11, col: "rgba(218, 188, 134, 0.22)" },
        { rx: cw * 0.94, ry: ch * 0.34, lw: 18, col: "rgba(242, 218, 166, 0.28)" },
        { rx: cw * 0.81, ry: ch * 0.29, lw: 8,  col: "rgba(182, 162, 128, 0.16)" },
      ];
      rBands.forEach((rb) => {
        ctx.strokeStyle = rb.col;
        ctx.lineWidth = rb.lw;
        ctx.beginPath();
        ctx.ellipse(0, 0, rb.rx, rb.ry, 0, Math.PI * 1.02, Math.PI * 1.98);
        ctx.stroke();
      });
      ctx.restore();
    }

    if (biome.hasEarthInSky) {
      const relE = wrapAngle180(-38 - yawDeg);
      if (Math.abs(relE) < 70) {
        const ex = cw * 0.5 + (relE / 95) * cw;
        const ey = Math.max(48, horizonY * 0.38);
        const eg = ctx.createRadialGradient(ex, ey, 4, ex, ey, 34);
        eg.addColorStop(0, "rgba(110, 190, 255, 0.55)");
        eg.addColorStop(1, "rgba(70, 140, 255, 0)");
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(ex, ey, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#4DA6FF";
        ctx.beginPath();
        ctx.arc(ex, ey, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(245, 250, 255, 0.65)";
        ctx.beginPath();
        ctx.arc(ex - 3, ey - 2, 7, 0.2, 2.2);
        ctx.fill();
      }
    }

    if (biome.hasSiblingMoons) {
      [-48, 42].forEach((azOff, idx) => {
        const relM = wrapAngle180(azOff - yawDeg);
        if (Math.abs(relM) < 68) {
          const mx = cw * 0.5 + (relM / 95) * cw;
          const my = Math.max(44, horizonY * (0.28 + idx * 0.15));
          ctx.fillStyle = idx === 0 ? "rgba(235, 168, 146, 0.72)" : "rgba(176, 206, 232, 0.65)";
          ctx.beginPath();
          ctx.arc(mx, my, idx === 0 ? 7.5 : 5, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }

    if (biome.hasAurora) {
      for (let b = 0; b < 3; b++) {
        const yBase = Math.max(30, horizonY * (0.28 + b * 0.12));
        const grad = ctx.createLinearGradient(0, yBase - 36, 0, yBase + 46);
        grad.addColorStop(0, "rgba(74, 214, 158, 0)");
        grad.addColorStop(0.5, b === 1
          ? "rgba(164, 118, 255, 0.24)"
          : "rgba(74, 224, 166, 0.28)");
        grad.addColorStop(1, "rgba(74, 214, 158, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, yBase - 24);
        for (let x = 0; x <= cw; x += 20) {
          const ang = (x / Math.max(1, cw)) * 1.45 + yawRad;
          const wave = Math.sin(ang * 3.5 + timeSec * (0.85 + b * 0.22) + b * 1.4) * 18;
          ctx.lineTo(x, yBase + wave);
        }
        for (let x = cw; x >= 0; x -= 20) {
          const ang = (x / Math.max(1, cw)) * 1.45 + yawRad;
          const wave = Math.sin(ang * 3.5 + timeSec * (0.85 + b * 0.22) + b * 1.4) * 18;
          ctx.lineTo(x, yBase + wave + 38);
        }
        ctx.closePath();
        ctx.fill();
      }
    }

    // 5. Drifting Cloud Ceiling & Storm Lightning Bolts
    drawHorizonClouds(ctx, cw, horizonY, yawRad, timeSec, biome, simType, lightningAmp);
    if (lightningAmp > 0.35) {
      const bx = cw * (0.24 + ((Math.floor(timeSec * 3) * 37) % 52) / 100);
      ctx.save();
      ctx.strokeStyle = simType === "acid_rain" ? "rgba(255, 240, 150, 0.92)" : "rgba(218, 242, 255, 0.95)";
      ctx.lineWidth = 2.0;
      ctx.shadowColor = "#9CD6FF";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(bx, Math.max(16, horizonY * 0.14));
      ctx.lineTo(bx - 12, horizonY * 0.36);
      ctx.lineTo(bx + 10, horizonY * 0.50);
      ctx.lineTo(bx - 6, horizonY * 0.78);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Horizon Atmospheric Glow
    const hGlow = ctx.createLinearGradient(0, horizonY - 38, 0, horizonY + 42);
    hGlow.addColorStop(0, "rgba(0,0,0,0)");
    hGlow.addColorStop(0.5, biome.sky[2]);
    hGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save();
    ctx.globalAlpha = biome.atmosphereThickness < 0.2 ? 0.18 : 0.45;
    ctx.fillStyle = hGlow;
    ctx.fillRect(0, horizonY - 38, cw, 80);
    ctx.restore();

    // 7. Panoramic Ground / Ocean / Lava / Gas-Giant Cloud Canyons / Glacial Cliffs
    if (biome.surfaceType === "gas_clouds") {
      // Descending inside billowing multi-band cloud trenches (far -> mid -> foreground abyss)
      drawSeamlessRidge(ctx, cw, ch, horizonY + 8, 26, yawRad, 3, 5, 0.4, biome.ground[0]);
      drawSeamlessRidge(ctx, cw, ch, horizonY + 34, 34, yawRad * 1.15 + timeSec * 0.08, 4, 7, 1.7, biome.ground[1]);
      const gFloor = ctx.createLinearGradient(0, horizonY + 24, 0, ch);
      gFloor.addColorStop(0, biome.ground[2]);
      gFloor.addColorStop(1, biome.ground[3]);
      drawSeamlessRidge(ctx, cw, ch, horizonY + 72, 32, yawRad * 1.35 + timeSec * 0.14, 5, 8, 3.1, gFloor);
    } else if (biome.surfaceType === "ocean_coast") {
      // Distant alien coastline + reflective ocean surface
      drawSeamlessRidge(ctx, cw, ch, horizonY + 2, 22, yawRad, 3, 6, 0.8, biome.ground[0]);
      drawSeamlessRidge(ctx, cw, ch, horizonY + 12, 12, yawRad * 1.1, 4, 8, 2.2, biome.ground[1]);
      const seaG = ctx.createLinearGradient(0, horizonY + 10, 0, ch);
      seaG.addColorStop(0, biome.ground[2]);
      seaG.addColorStop(1, biome.ground[3]);
      ctx.fillStyle = seaG;
      ctx.fillRect(0, horizonY + 10, cw, ch - horizonY);
      // Animated ocean wave glints
      ctx.save();
      ctx.strokeStyle = "rgba(186, 226, 255, 0.22)";
      ctx.lineWidth = 1.1;
      for (let r = 0; r < 14; r++) {
        const yw = horizonY + 24 + ((r * r * 3.2) % Math.max(40, ch - horizonY - 30));
        const xw = ((r * 97 + Math.sin(timeSec + r) * 18 - yawDeg * 2.1) % cw + cw) % cw;
        const wl = 22 + (r % 4) * 14;
        ctx.beginPath();
        ctx.moveTo(xw, yw);
        ctx.lineTo(xw + wl, yw);
        ctx.stroke();
      }
      ctx.restore();
    } else if (biome.surfaceType === "lava_ocean") {
      // Basalt volcanic spires + pulsing incandescent magma sea
      drawSeamlessRidge(ctx, cw, ch, horizonY + 4, 30, yawRad, 4, 7, 1.1, biome.ground[0]);
      drawSeamlessRidge(ctx, cw, ch, horizonY + 16, 18, yawRad * 1.12, 5, 9, 2.4, biome.ground[1]);
      const magG = ctx.createLinearGradient(0, horizonY + 14, 0, ch);
      magG.addColorStop(0, biome.ground[2]);
      magG.addColorStop(1, biome.ground[3]);
      ctx.fillStyle = magG;
      ctx.fillRect(0, horizonY + 14, cw, ch - horizonY);
      // Magma crust cracks & glowing magma veins
      ctx.save();
      const glowPulse = 0.65 + 0.35 * Math.sin(timeSec * 2.5);
      ctx.strokeStyle = `rgba(255, 198, 92, ${(0.55 * glowPulse).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      for (let v = 0; v < 8; v++) {
        const y0 = horizonY + 28 + v * ((ch - horizonY - 32) / 8);
        ctx.beginPath();
        ctx.moveTo(0, y0);
        for (let x = 0; x <= cw; x += 28) {
          const a = (x / Math.max(1, cw)) * 1.45 + yawRad * 1.25;
          ctx.lineTo(x, y0 + Math.sin(a * 6 + v + timeSec * 0.9) * 5);
        }
        ctx.stroke();
      }
      ctx.restore();
    } else if (biome.surfaceType === "ice_glacier") {
      // Jagged crystalline ice cliffs & snowy valley
      drawSeamlessRidge(ctx, cw, ch, horizonY + 4, 34, yawRad, 4, 9, 0.5, biome.ground[0], "rgba(218, 244, 255, 0.25)");
      drawSeamlessRidge(ctx, cw, ch, horizonY + 24, 22, yawRad * 1.15, 5, 11, 1.9, biome.ground[1], "rgba(218, 244, 255, 0.32)");
      const iceG = ctx.createLinearGradient(0, horizonY + 22, 0, ch);
      iceG.addColorStop(0, biome.ground[2]);
      iceG.addColorStop(1, biome.ground[3]);
      ctx.fillStyle = iceG;
      ctx.fillRect(0, horizonY + 22, cw, ch - horizonY);
      if (biome.hasHotIceGlow) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 146, 78, ${(0.35 + 0.2 * Math.sin(timeSec * 3.1)).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 6; k++) {
          const yk = horizonY + 36 + k * ((ch - horizonY - 40) / 6);
          ctx.beginPath();
          ctx.moveTo(0, yk);
          for (let x = 0; x <= cw; x += 30) {
            ctx.lineTo(x, yk + Math.sin((x / cw) * 4 + yawRad + k) * 6);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    } else if (biome.surfaceType === "solar_corona") {
      // Boiling solar photosphere & arched magnetic prominence loops
      drawSeamlessRidge(ctx, cw, ch, horizonY + 4, 18, yawRad + timeSec * 0.2, 5, 9, 0.7, biome.ground[0]);
      const sG = ctx.createLinearGradient(0, horizonY + 6, 0, ch);
      sG.addColorStop(0, biome.ground[1]);
      sG.addColorStop(1, biome.ground[3]);
      ctx.fillStyle = sG;
      ctx.fillRect(0, horizonY + 6, cw, ch - horizonY);
      ctx.save();
      ctx.strokeStyle = "rgba(255, 226, 128, 0.48)";
      ctx.lineWidth = 3.2;
      ctx.shadowColor = "#FF8424";
      ctx.shadowBlur = 14;
      [-28, 36].forEach((azOff, li) => {
        const rel = wrapAngle180(azOff - yawDeg);
        if (Math.abs(rel) < 78) {
          const ax = cw * 0.5 + (rel / 95) * cw;
          ctx.beginPath();
          ctx.arc(ax, horizonY + 18, 65 + li * 26, Math.PI, 0);
          ctx.stroke();
        }
      });
      ctx.restore();
    } else {
      // Rocky canyon / crater terrain (Mars, Venus, Moon, Mercury)
      drawSeamlessRidge(ctx, cw, ch, horizonY + 4, 30, yawRad, 3, 7, 0.3, biome.ground[0]);
      drawSeamlessRidge(ctx, cw, ch, horizonY + 26, 20, yawRad * 1.15, 5, 9, 2.0, biome.ground[1]);
      const rG = ctx.createLinearGradient(0, horizonY + 24, 0, ch);
      rG.addColorStop(0, biome.ground[2]);
      rG.addColorStop(1, biome.ground[3]);
      ctx.fillStyle = rG;
      ctx.fillRect(0, horizonY + 24, cw, ch - horizonY);
      if (biome.hasVirgaEvap) {
        // Venus +464C super-heated ground vapor mist evaporating acid rain mid-air
        const vMist = ctx.createLinearGradient(0, horizonY - 22, 0, ch);
        vMist.addColorStop(0, "rgba(255, 198, 72, 0)");
        vMist.addColorStop(0.45, "rgba(232, 168, 52, 0.24)");
        vMist.addColorStop(1, "rgba(255, 132, 34, 0.38)");
        ctx.fillStyle = vMist;
        ctx.fillRect(0, horizonY - 22, cw, ch - horizonY + 22);
      }
    }

    // 8. Grounded In-Atmosphere 110-Particle Weather System
    ensurePool(simType, cw, ch);
    const activeCount = Math.max(36, Math.round(MAX_PARTICLES * stormDensity));
    const groundHitY = horizonY + 22;

    for (let i = 0; i < activeCount; i++) {
      const p = _pool[i];
      p.x += p.vx * stepDt * p.depth + dYawPx * p.depth;
      p.y += p.vy * stepDt * p.depth;
      if (p.x > cw + 40) p.x = -35;
      if (p.x < -40) p.x = cw + 35;
      if (p.y > ch + 35) p.y = -30;
      if (p.y < -35) p.y = ch + 30;

      // Spawn surface splashes or sparks when precipitation strikes ocean/magma/ground
      if ((simType === "water_rain" || simType === "iron_rain") && p.y > groundHitY && p.y < ch - 24 && (i % 7 === 0) && _splashes.length < 22) {
        _splashes.push({ x: p.x, y: p.y, life: 0.35, maxLife: 0.35, hot: simType === "iron_rain" });
      }

      const a = Math.min(0.95, p.alpha * stormDensity);

      if (simType === "diamond_rain") {
        const glint = 0.65 + 0.35 * Math.sin(timeSec * 6.5 + p.phase);
        const s = p.sz * 1.45;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(timeSec * 1.9 + p.phase);
        ctx.fillStyle = `rgba(222, 248, 255, ${(a * glint).toFixed(3)})`;
        ctx.strokeStyle = `rgba(255, 224, 152, ${(a * 0.88 * glint).toFixed(3)})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.4);
        ctx.lineTo(s, 0);
        ctx.lineTo(0, s * 1.4);
        ctx.lineTo(-s, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (simType === "glass_rain") {
        ctx.strokeStyle = i % 3 === 0
          ? `rgba(232, 246, 255, ${a.toFixed(3)})`
          : `rgba(96, 192, 255, ${a.toFixed(3)})`;
        ctx.lineWidth = i % 3 === 0 ? 1.85 : 1.15;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.len, p.y - p.len * 0.13);
        ctx.stroke();
      } else if (simType === "iron_rain") {
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(255, 206, 98, ${a.toFixed(3)})`
          : `rgba(255, 98, 38, ${a.toFixed(3)})`;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.len * 0.28, p.y - p.len);
        ctx.stroke();
      } else if (simType === "lava_storm") {
        const flicker = 0.55 + 0.45 * Math.sin(timeSec * 8 + p.phase);
        ctx.fillStyle = `rgba(255, ${114 + (i % 80)}, 38, ${(a * flicker).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.sz, 0, Math.PI * 2);
        ctx.fill();
      } else if (simType === "acid_rain") {
        // Virga: sulfuric drops evaporate cleanly before touching the +464°C Venus surface
        const evapFade = biome.hasVirgaEvap ? Math.max(0, Math.min(1, (horizonY + 46 - p.y) / 95)) : 1;
        if (evapFade <= 0.04) continue;
        ctx.strokeStyle = `rgba(232, 218, 86, ${(a * 0.85 * evapFade).toFixed(3)})`;
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.len * 0.34, p.y - p.len);
        ctx.stroke();
      } else if (simType === "water_rain") {
        ctx.strokeStyle = `rgba(182, 224, 255, ${(a * 0.78).toFixed(3)})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.len * 0.22, p.y - p.len);
        ctx.stroke();
      } else if (simType === "ice_blizzard") {
        const flutter = Math.sin(timeSec * 3.4 + p.phase) * 14;
        ctx.fillStyle = `rgba(236, 250, 255, ${(a * 0.92).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x + flutter, p.y, p.sz, 0, Math.PI * 2);
        ctx.fill();
      } else if (simType === "dust_storm") {
        ctx.strokeStyle = `rgba(238, 152, 92, ${(a * 0.68).toFixed(3)})`;
        ctx.lineWidth = p.sz;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.len, p.y + 4);
        ctx.stroke();
      } else if (simType === "super_storm") {
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(246, 216, 172, ${(a * 0.58).toFixed(3)})`
          : `rgba(148, 208, 255, ${(a * 0.50).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.len, p.y - 3);
        ctx.stroke();
      } else if (simType === "aurora_flare") {
        ctx.strokeStyle = `rgba(164, 228, 255, ${(a * 0.62).toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.len * 0.25, p.y - p.len);
        ctx.stroke();
      } else if (simType === "solar_flare") {
        ctx.strokeStyle = `rgba(255, 216, 122, ${(a * 0.74).toFixed(3)})`;
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.len * 0.65, p.y - p.len * 0.55);
        ctx.stroke();
      } else {
        // Moon exosphere electrostatic dust glinting near sunlit horizon
        if (p.y < horizonY - 25) continue;
        const spark = 0.5 + 0.5 * Math.sin(timeSec * 3.6 + p.phase);
        ctx.fillStyle = `rgba(232, 236, 245, ${(a * 0.65 * spark).toFixed(3)})`;
        ctx.fillRect(p.x, p.y, p.sz, p.sz);
      }
    }

    // 9. Surface Splashes & Sparks (Water ripples / Molten Iron sparks)
    for (let sIdx = _splashes.length - 1; sIdx >= 0; sIdx--) {
      const sp = _splashes[sIdx];
      sp.life -= stepDt;
      if (sp.life <= 0) {
        _splashes.splice(sIdx, 1);
        continue;
      }
      const k = 1 - sp.life / sp.maxLife;
      const alpha = (1 - k) * 0.75;
      if (sp.hot) {
        ctx.fillStyle = `rgba(255, 214, 118, ${alpha.toFixed(3)})`;
        ctx.fillRect(sp.x - k * 8, sp.y - Math.sin(k * Math.PI) * 10, 2, 2);
        ctx.fillRect(sp.x + k * 8, sp.y - Math.sin(k * Math.PI) * 9, 2, 2);
      } else {
        ctx.strokeStyle = `rgba(196, 232, 255, ${(alpha * 0.65).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, 4 + k * 10, 1.5 + k * 3.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 10. Helmet / Atmospheric Depth Vignette
    const vig = ctx.createRadialGradient(cw * 0.5, ch * 0.5, Math.min(cw, ch) * 0.34, cw * 0.5, ch * 0.5, Math.max(cw, ch) * 0.78);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(4, 7, 14, 0.42)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, cw, ch);

    ctx.restore();
  }

  // Backward-compatible wrapper (draws only subtle rain/atmosphere cues if explicitly invoked)
  function drawOverlay(ctx, cw, ch, bodyId, orbitDist, timeSec, dt, lang) {
    drawInsidePlanetScene(ctx, cw, ch, bodyId, { yawDeg: 0, pitchDeg: 6, altFrac: 0.42 }, timeSec, dt, lang);
  }

  global.SkyPlanetWeather = {
    WEATHER_PRESETS,
    PLANET_WEATHER_DB,
    PLANET_BIOMES,
    getWeather,
    getBiomeInfo,
    getSearchKeywords,
    getSimilarPlanets,
    matchWeatherQuery,
    drawInsidePlanetScene,
    drawOverlay,
    getAllWorldIds: () => Object.keys(PLANET_WEATHER_DB),
  };
})(window);
