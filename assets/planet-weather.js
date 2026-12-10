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
     REAL-TIME PARTICLE & ATMOSPHERIC WEATHER SIMULATOR (60 FPS SAFE)
     ================================================================= */
  const MAX_PARTICLES = 76;
  const _pool = [];
  let _lastSimKey = "";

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
          spin: 0,
        });
      }
    }
    _pool.forEach((p, i) => {
      p.x = ((i * 73 + Math.random() * 40) % Math.max(1, cw));
      p.y = ((i * 41 + Math.random() * 40) % Math.max(1, ch));
      p.phase = i * 0.61;
      if (simType === "glass_rain") {
        p.vx = 520 + (i % 5) * 85;
        p.vy = 65 + (i % 4) * 20;
        p.len = 28 + (i % 5) * 11;
      } else if (simType === "iron_rain") {
        p.vx = -95 - (i % 4) * 32;
        p.vy = 290 + (i % 5) * 55;
        p.len = 18 + (i % 4) * 8;
      } else if (simType === "lava_storm") {
        p.vx = (Math.random() - 0.5) * 55;
        p.vy = -55 - (i % 5) * 26;
        p.sz = 1.6 + (i % 4) * 0.9;
      } else if (simType === "diamond_rain") {
        p.vx = -42 - (i % 4) * 16;
        p.vy = 115 + (i % 5) * 24;
        p.sz = 2.0 + (i % 4) * 0.9;
      } else if (simType === "acid_rain") {
        p.vx = -110 - (i % 4) * 28;
        p.vy = 240 + (i % 5) * 45;
        p.len = 14 + (i % 4) * 7;
      } else if (simType === "water_rain") {
        p.vx = -65 - (i % 4) * 18;
        p.vy = 280 + (i % 5) * 40;
        p.len = 16 + (i % 4) * 7;
      } else if (simType === "ice_blizzard") {
        p.vx = -125 - (i % 5) * 26;
        p.vy = 65 + (i % 4) * 22;
        p.sz = 1.4 + (i % 4) * 0.8;
      } else if (simType === "dust_storm") {
        p.vx = 250 + (i % 6) * 55;
        p.vy = -12 + (i % 3) * 14;
        p.len = 24 + (i % 5) * 14;
        p.sz = 1.6 + (i % 3) * 0.7;
      } else if (simType === "super_storm") {
        p.vx = 300 + (i % 5) * 65;
        p.vy = 28 + Math.sin(i) * 24;
        p.len = 26 + (i % 5) * 12;
      } else if (simType === "aurora_flare") {
        p.vx = 28 + (i % 4) * 10;
        p.vy = -12 - (i % 3) * 6;
        p.sz = 1.4 + (i % 3) * 0.7;
      } else if (simType === "solar_flare") {
        p.vx = 180 + (i % 5) * 42;
        p.vy = (i % 2 === 0 ? 1 : -1) * (25 + (i % 4) * 15);
        p.len = 18 + (i % 4) * 10;
      } else {
        p.vx = (i % 2 === 0 ? 1 : -1) * (10 + (i % 4) * 6);
        p.vy = -8 - (i % 3) * 4;
        p.sz = 1.1 + (i % 3) * 0.6;
      }
      p.alpha = 0.35 + (i % 5) * 0.12;
    });
  }

  function drawOverlay(ctx, cw, ch, bodyId, orbitDist, timeSec, dt, lang) {
    if (!ctx) return;
    const w = PLANET_WEATHER_DB[bodyId];
    if (!w) return;
    const simType = w.simType || "vacuum";
    const stepDt = Math.max(0.004, Math.min(0.05, dt || 0.016));
    const altBoost = Math.max(0.28, Math.min(1.0, (2.65 - (orbitDist || 2.0)) / 1.48));
    ensurePool(simType, cw, ch);

    ctx.save();

    // Subtle atmospheric screen tint & phenomenon backdrops
    if (simType === "dust_storm") {
      const haze = ctx.createLinearGradient(0, ch * 0.25, 0, ch);
      haze.addColorStop(0, `rgba(218, 122, 62, 0)`);
      haze.addColorStop(1, `rgba(214, 114, 58, ${(0.22 * altBoost).toFixed(3)})`);
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, cw, ch);
    } else if (simType === "acid_rain") {
      const haze = ctx.createRadialGradient(cw * 0.5, ch * 0.45, 20, cw * 0.5, ch * 0.5, cw * 0.75);
      haze.addColorStop(0, "rgba(212, 184, 72, 0.02)");
      haze.addColorStop(1, `rgba(176, 148, 38, ${(0.18 * altBoost).toFixed(3)})`);
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, cw, ch);
    } else if (simType === "lava_storm") {
      const glow = ctx.createLinearGradient(0, ch * 0.55, 0, ch);
      glow.addColorStop(0, "rgba(255, 92, 34, 0)");
      glow.addColorStop(1, `rgba(255, 86, 28, ${(0.28 * altBoost).toFixed(3)})`);
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, cw, ch);
    } else if (simType === "aurora_flare") {
      for (let b = 0; b < 3; b++) {
        const yBase = ch * (0.19 + b * 0.06);
        const grad = ctx.createLinearGradient(0, yBase - 42, 0, yBase + 46);
        grad.addColorStop(0, "rgba(74, 194, 154, 0)");
        grad.addColorStop(0.5, b === 1
          ? `rgba(154, 108, 245, ${(0.17 * altBoost).toFixed(3)})`
          : `rgba(74, 214, 158, ${(0.22 * altBoost).toFixed(3)})`
        );
        grad.addColorStop(1, "rgba(74, 194, 154, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, yBase - 28);
        for (let x = 0; x <= cw; x += 24) {
          const wave = Math.sin(x * 0.014 + timeSec * (0.9 + b * 0.25) + b * 1.4) * 18;
          ctx.lineTo(x, yBase + wave);
        }
        for (let x = cw; x >= 0; x -= 24) {
          const wave = Math.sin(x * 0.014 + timeSec * (0.9 + b * 0.25) + b * 1.4) * 18;
          ctx.lineTo(x, yBase + wave + 38);
        }
        ctx.closePath();
        ctx.fill();
      }
    }

    // Lightning flash for stormy worlds
    if (simType === "super_storm" || simType === "acid_rain" || simType === "water_rain") {
      const pulse = Math.sin(timeSec * 3.7) * Math.sin(timeSec * 11.3);
      if (pulse > 0.90) {
        const fx = ((Math.floor(timeSec * 2) * 137) % Math.max(80, cw - 60)) + 30;
        const fy = ch * (0.28 + ((Math.floor(timeSec * 3) % 3) * 0.14));
        const flashCol = simType === "acid_rain" ? "rgba(255, 224, 120, 0.42)" : "rgba(170, 224, 255, 0.48)";
        const lg = ctx.createRadialGradient(fx, fy, 2, fx, fy, 64);
        lg.addColorStop(0, flashCol);
        lg.addColorStop(1, "rgba(170, 224, 255, 0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(fx, fy, 64, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Update & render active particles
    const activeCount = Math.max(24, Math.round(MAX_PARTICLES * altBoost));
    for (let i = 0; i < activeCount; i++) {
      const p = _pool[i];
      p.x += p.vx * stepDt;
      p.y += p.vy * stepDt;
      if (p.x > cw + 35) p.x = -30;
      if (p.x < -35) p.x = cw + 30;
      if (p.y > ch + 35) p.y = -30;
      if (p.y < -35) p.y = ch + 30;

      const a = Math.min(0.95, p.alpha * (0.45 + 0.65 * altBoost));

      if (simType === "diamond_rain") {
        // Rotating glinting faceted diamond crystal
        const glint = 0.65 + 0.35 * Math.sin(timeSec * 6.5 + p.phase);
        const s = p.sz * 1.4;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(timeSec * 1.8 + p.phase);
        ctx.fillStyle = `rgba(218, 246, 255, ${(a * glint).toFixed(3)})`;
        ctx.strokeStyle = `rgba(255, 226, 152, ${(a * 0.85 * glint).toFixed(3)})`;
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
          ? `rgba(230, 245, 255, ${a.toFixed(3)})`
          : `rgba(88, 182, 255, ${a.toFixed(3)})`;
        ctx.lineWidth = i % 3 === 0 ? 1.8 : 1.1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.len, p.y - p.len * 0.14);
        ctx.stroke();
      } else if (simType === "iron_rain") {
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(255, 198, 92, ${a.toFixed(3)})`
          : `rgba(255, 96, 36, ${a.toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.len * 0.28, p.y - p.len);
        ctx.stroke();
      } else if (simType === "lava_storm") {
        const flicker = 0.55 + 0.45 * Math.sin(timeSec * 8 + p.phase);
        ctx.fillStyle = `rgba(255, ${110 + (i % 80)}, 36, ${(a * flicker).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.sz, 0, Math.PI * 2);
        ctx.fill();
      } else if (simType === "acid_rain") {
        ctx.strokeStyle = `rgba(222, 214, 78, ${(a * 0.82).toFixed(3)})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.len * 0.36, p.y - p.len);
        ctx.stroke();
      } else if (simType === "water_rain") {
        ctx.strokeStyle = `rgba(176, 220, 255, ${(a * 0.78).toFixed(3)})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + p.len * 0.22, p.y - p.len);
        ctx.stroke();
      } else if (simType === "ice_blizzard") {
        const flutter = Math.sin(timeSec * 3.2 + p.phase) * 14;
        ctx.fillStyle = `rgba(232, 248, 255, ${(a * 0.92).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x + flutter, p.y, p.sz, 0, Math.PI * 2);
        ctx.fill();
      } else if (simType === "dust_storm") {
        ctx.strokeStyle = `rgba(236, 152, 92, ${(a * 0.65).toFixed(3)})`;
        ctx.lineWidth = p.sz;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.len, p.y + 4);
        ctx.stroke();
      } else if (simType === "super_storm") {
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(244, 212, 168, ${(a * 0.56).toFixed(3)})`
          : `rgba(148, 206, 255, ${(a * 0.48).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.len, p.y - 3);
        ctx.stroke();
      } else if (simType === "aurora_flare") {
        ctx.fillStyle = i % 2 === 0
          ? `rgba(92, 236, 184, ${(a * 0.7).toFixed(3)})`
          : `rgba(182, 146, 255, ${(a * 0.6).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.sz, 0, Math.PI * 2);
        ctx.fill();
      } else if (simType === "solar_flare") {
        ctx.strokeStyle = `rgba(255, 212, 118, ${(a * 0.72).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.len, p.y - 4);
        ctx.stroke();
      } else {
        const spark = 0.5 + 0.5 * Math.sin(timeSec * 4 + p.phase);
        ctx.fillStyle = `rgba(230, 234, 244, ${(a * 0.6 * spark).toFixed(3)})`;
        ctx.fillRect(p.x, p.y, p.sz, p.sz);
      }
    }

    ctx.restore();
  }

  global.SkyPlanetWeather = {
    WEATHER_PRESETS,
    PLANET_WEATHER_DB,
    getWeather,
    getSearchKeywords,
    getSimilarPlanets,
    matchWeatherQuery,
    drawOverlay,
    getAllWorldIds: () => Object.keys(PLANET_WEATHER_DB),
  };
})(window);
