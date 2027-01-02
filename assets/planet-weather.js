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
    Uranus: {
      icon: "🧊",
      simType: "ice_blizzard",
      titleVi: "Hành Tinh Nghiêng Ngang & Mũ Mây Cực",
      titleEn: "Sideways Ice Giant & Polar Haze Cap",
      windVi: "Gió tới ~900 km/h",
      windEn: "Winds up to ~900 km/h",
      precipVi: "Mây băng mêtan, sương mù mêtan quanh cực",
      precipEn: "Methane-ice clouds and polar methane haze",
      tempShort: "~-195°C (tầng mây)",
      tags: ["ice_blizzard", "super_storm"],
      summaryVi: "Trục nghiêng 97,8° khiến mỗi cực lần lượt hướng thẳng về Mặt Trời hàng chục năm; mũ mây sáng xuất hiện ở cực được chiếu sáng.",
      summaryEn: "A 97.8° axial tilt points each pole at the Sun for decades in turn; a bright haze cap forms over the sunlit pole.",
      keywords: "sao thien vuong uranus bang lanh nghieng ngang mu may",
    },
    Neptune: {
      icon: "🌑",
      simType: "super_storm",
      titleVi: "Gió Nhanh Nhất & Vết Tối Lớn",
      titleEn: "Fastest Winds & Great Dark Spot",
      windVi: "Gió tới ~2.100 km/h",
      windEn: "Winds up to ~2,100 km/h",
      precipVi: "Mây băng mêtan sáng trên nền xanh thẫm",
      precipEn: "Bright methane-ice clouds on deep blue",
      tempShort: "~-200°C (tầng mây)",
      tags: ["super_storm", "ice_blizzard"],
      summaryVi: "Voyager 2 chụp Vết Tối Lớn năm 1989; Sao Hải Vương có những cơn gió nhanh nhất Hệ Mặt Trời.",
      summaryEn: "Voyager 2 imaged the Great Dark Spot in 1989; Neptune has the fastest winds in the Solar System.",
      keywords: "sao hai vuong neptune vet toi lon gio manh methane",
    },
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
      precipVi: "Plasma nguội dần (vài chục nghìn K) rơi trở lại dọc đường sức từ",
      precipEn: "Cooled plasma (tens of thousands K) raining back along magnetic loops",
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
      summaryVi: "Nằm ở rìa ngoài vùng ôn hòa nên khí hậu mát lạnh quanh năm với mưa tuyết lấp lánh dưới sắc nắng đỏ dịu.",
      summaryEn: "Outer temperate-zone edge bathed in perpetual sunset amber casting drifting frost and cool rains.",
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
    return `${w.titleVi} ${w.titleEn} ${w.precipVi} ${w.precipEn} ${w.keywords} ${presetTerms} ${getBodyFxKeywords(bodyId)} thoi tiet weather`;
  }

  function getSimilarPlanets(bodyId, limit) {
    if (bodyId === "Sun") return []; // Star has no comparable planetary weather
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
     ORBITAL WEATHER FX CATALOGUE (rendered on the 3D globe seen from orbit)
     The renderer (sky-webgl.js) receives the FX id as a string; every id here
     has a matching entry in ORBIT_FX_TABLE inside the engine.
     ================================================================= */
  const FX_TIER_PRIO = { P0: 7, P1: 5 };

  const ORBITAL_FX = [
    // ---------------------------------------------------------------- Earth
    {
      id: "earth_hurricane", body: "Earth", preset: "super_storm", icon: "🌀", tier: "P0", prio: 10,
      vi: "Siêu bão nhiệt đới (bão xoáy)", en: "Hurricanes & Typhoons",
      terms: ["bao nhiet doi", "sieu bao", "bao xoay", "mat bao", "cuong phong", "xoay thuan", "hurricane", "typhoon", "cyclone", "tropical storm"],
      captionVi: "Bão xoáy quay ngược chiều kim đồng hồ ở Bắc bán cầu, cùng chiều ở Nam bán cầu. Đường kính thường 300–1.000 km (kỷ lục ~2.200 km, bão Tip 1979); mắt bão 20–60 km.",
      captionEn: "Spins counter-clockwise in the north, clockwise in the south. Typically 300–1,000 km across (record ~2,200 km, Typhoon Tip 1979); eye 20–60 km.",
      view: { lat: 20, lonMode: "day", ll: [20, -78], dist: 1.7 },
    },
    {
      id: "earth_lightning", body: "Earth", preset: "super_storm", icon: "⚡", tier: "P0", prio: 9,
      vi: "Sấm sét đêm (dông nhiệt đới)", en: "Night-side Lightning",
      terms: ["set", "sam set", "tia set", "dong", "giong", "lightning", "thunderstorm"],
      captionVi: "Khoảng 44 tia sét mỗi giây trên toàn cầu. Vệ tinh thấy rõ nhất ở mặt đêm, trên lục địa nhiệt đới như lưu vực Congo và hồ Maracaibo.",
      captionEn: "About 44 flashes per second worldwide. From orbit they show best on the night side over tropical land such as the Congo Basin and Lake Maracaibo.",
      view: { lat: 5, lonMode: "night", ll: [3, 22], dist: 2.0 },
    },
    {
      id: "earth_aurora", body: "Earth", preset: "aurora_flare", icon: "🌌", tier: "P0", prio: 10,
      vi: "Cực quang hai cực", en: "Polar Aurora (Northern & Southern Lights)",
      terms: ["cuc quang", "bac cuc quang", "nam cuc quang", "bao tu", "aurora", "northern lights", "southern lights", "aurora borealis", "aurora australis"],
      captionVi: "Vòng cực quang nằm quanh vĩ độ từ ~65–75°. Màu xanh lục 557,7 nm do oxy ở độ cao ~100–250 km; viền đỏ 630 nm ở cao hơn.",
      captionEn: "Auroral ovals sit near ~65–75° magnetic latitude. Green 557.7 nm light comes from oxygen at ~100–250 km; red 630 nm glows higher up.",
      view: { lat: 62, lonMode: "night", ll: [66, -90], dist: 2.3 },
    },
    {
      id: "earth_itcz", body: "Earth", preset: "water_rain", icon: "🌧", tier: "P1",
      vi: "Dải mây mưa nhiệt đới (ITCZ)", en: "Tropical Rain Belt (ITCZ)",
      terms: ["mua", "mua nhiet doi", "may mua", "dai hoi tu", "gio mua", "itcz", "rain belt", "monsoon"],
      captionVi: "Dải hội tụ nhiệt đới (ITCZ): vành đai mây giông gần xích đạo, nơi gió mậu dịch hai bán cầu gặp nhau; dịch lên xuống theo mùa.",
      captionEn: "The Intertropical Convergence Zone: a belt of thunderstorms near the equator where the trade winds meet; it shifts north and south with the seasons.",
      view: { lat: 0, lonMode: "day", ll: [3, -30], dist: 2.4 },
    },
    {
      id: "earth_winter_storm", body: "Earth", preset: "ice_blizzard", icon: "❄️", tier: "P1",
      vi: "Bão tuyết ngoại nhiệt đới", en: "Winter Storm (Extratropical Cyclone)",
      terms: ["bao tuyet", "tuyet", "xoay thuan ngoai nhiet doi", "blizzard", "winter storm", "snowstorm", "noreaster"],
      captionVi: "Xoáy thuận ngoại nhiệt đới có dải mây hình dấu phẩy rộng hàng nghìn km, mang mưa tuyết và gió mạnh tới vùng vĩ độ trung bình.",
      captionEn: "Mid-latitude cyclones form comma-shaped cloud shields thousands of km long, bringing snow and gales to the mid-latitudes.",
      view: { lat: 45, lonMode: "day", ll: [45, -40], dist: 2.1 },
    },
    // ---------------------------------------------------------------- Mars
    {
      id: "mars_global_dust", body: "Mars", preset: "dust_storm", icon: "🌪", tier: "P0", prio: 10,
      vi: "Bão bụi toàn cầu (như năm 2018)", en: "Global Dust Storm (2018-style)",
      terms: ["bao bui", "bao cat", "bui", "bao bui toan cau", "dust storm", "global dust storm", "2018", "opportunity"],
      captionVi: "Năm 2018, một cơn bão bụi bắt đầu từ cuối tháng 5 đã bao phủ toàn bộ Sao Hỏa trong nhiều tháng và chấm dứt sứ mệnh của tàu Opportunity.",
      captionEn: "In 2018 a dust storm that began in late May wrapped all of Mars for months and ended NASA's Opportunity rover mission.",
      view: { lat: 10, lonMode: "day", dist: 2.4 },
    },
    {
      id: "mars_regional_dust", body: "Mars", preset: "dust_storm", icon: "🌫", tier: "P1", prio: 6,
      vi: "Bão bụi khu vực (Hellas)", en: "Regional Dust Storm",
      terms: ["bao bui khu vuc", "regional dust", "hellas", "loc bui"],
      captionVi: "Bão bụi khu vực xảy ra hằng năm, thường vào mùa xuân–hè phương Nam khi Sao Hỏa gần Mặt Trời nhất; lòng chảo Hellas là nơi khởi phát quen thuộc.",
      captionEn: "Regional dust storms occur every Mars year, mostly in southern spring and summer near perihelion; the Hellas basin is a common source.",
      view: { lat: -35, lonMode: "day", ll: [-38, 70], dist: 2.2 },
    },
    {
      id: "mars_polar_caps", body: "Mars", preset: "ice_blizzard", icon: "🧊", tier: "P0",
      vi: "Chỏm băng cực & băng khô CO₂", en: "Polar Ice Caps & CO₂ Frost",
      terms: ["chom bang", "bang cuc", "bang kho", "tuyet co2", "co2", "polar cap", "ice cap", "dry ice"],
      captionVi: "Chỏm băng cực Bắc rộng ~1.000 km, chủ yếu là băng nước. Mỗi mùa đông, khoảng 25–30% CO₂ trong khí quyển đóng băng thành lớp băng khô phủ thêm lên hai cực.",
      captionEn: "The north cap, ~1,000 km wide, is mostly water ice. Each winter about 25–30% of the atmosphere's CO₂ freezes onto the poles as dry-ice frost.",
      view: { lat: 65, lonMode: "day", dist: 2.2 },
    },
    {
      id: "mars_arsia_cloud", body: "Mars", preset: null, icon: "☁️", tier: "P1",
      vi: "Mây dài Arsia Mons", en: "Arsia Mons Elongated Cloud",
      terms: ["may", "may bang", "arsia mons", "nui lua", "elongated cloud", "water ice cloud"],
      captionVi: "Đám mây băng nước dài tới ~1.800 km hình thành mỗi sáng bên sườn núi lửa Arsia Mons vào khoảng hạ chí phương Nam (Mars Express quan sát năm 2018 và 2020).",
      captionEn: "A water-ice cloud up to ~1,800 km long forms each morning beside Arsia Mons around southern solstice (seen by Mars Express in 2018 and 2020).",
      view: { lat: -8, lonMode: "day", ll: [-8, -135], dist: 2.2 },
    },
    // ---------------------------------------------------------------- Venus
    {
      id: "venus_superrotation", body: "Venus", preset: "super_storm", icon: "💨", tier: "P0",
      vi: "Siêu xoay khí quyển 360 km/h", en: "Super-rotating Cloud Deck",
      terms: ["sieu xoay", "gio", "gio 360", "may xoay", "super rotation", "superrotation", "wind"],
      captionVi: "Tầng mây ở độ cao ~65–70 km chạy vòng quanh Sao Kim chỉ trong ~4 ngày (gió ~360 km/h), trong khi bản thân hành tinh tự quay một vòng mất 243 ngày.",
      captionEn: "The cloud tops at ~65–70 km circle Venus in about 4 days (~360 km/h winds), while the planet itself takes 243 days to turn once.",
      view: { lat: 5, lonMode: "day", dist: 2.2 },
    },
    {
      id: "venus_acid_clouds", body: "Venus", preset: "acid_rain", icon: "🧪", tier: "P0", prio: 10,
      vi: "Mây axit sunfuric (ảnh UV, chữ Y)", en: "Sulfuric Acid Clouds (UV Y-feature)",
      terms: ["mua axit", "axit", "sulfuric", "h2so4", "acid", "acid clouds", "uv", "chu y", "y feature"],
      captionVi: "Mây axit sunfuric dày từ ~45 đến 70 km. Trong ảnh tia cực tím, một 'chất hấp thụ UV' chưa rõ bản chất vẽ nên hình chữ Y khổng lồ (ảnh màu giả).",
      captionEn: "Sulfuric-acid clouds span ~45–70 km altitude. In ultraviolet, an unidentified 'UV absorber' paints a giant Y shape (false color).",
      view: { lat: 0, lonMode: "day", dist: 2.2 },
    },
    {
      id: "venus_polar_vortex", body: "Venus", preset: "super_storm", icon: "🌀", tier: "P1",
      vi: "Xoáy cực đôi", en: "Polar Vortex",
      terms: ["xoay cuc", "xoay doi", "polar vortex", "dipole"],
      captionVi: "Venus Express (2006) phát hiện xoáy cực có hai tâm ở cực Nam; hình dạng của nó biến đổi liên tục chỉ trong vài ngày (hiển thị ánh sáng hồng ngoại, màu giả).",
      captionEn: "Venus Express (2006) found a double-eyed vortex over the south pole whose shape changes within days (shown in infrared, false color).",
      view: { lat: -70, lonMode: "day", dist: 2.1 },
    },
    // -------------------------------------------------------------- Jupiter
    {
      id: "jupiter_grs", body: "Jupiter", preset: "super_storm", icon: "🔴", tier: "P0", prio: 10,
      vi: "Vết Đỏ Lớn", en: "Great Red Spot",
      terms: ["vet do", "vet do lon", "bao vet do", "xoay nghich", "great red spot", "grs", "red spot"],
      captionVi: "Xoáy nghịch lớn nhất Hệ Mặt Trời, rộng khoảng 1,3 lần đường kính Trái Đất và đang co dần; được quan sát liên tục từ năm 1831, gió ở rìa vượt 400 km/h.",
      captionEn: "The Solar System's largest anticyclone, about 1.3 Earth-diameters wide and slowly shrinking; observed continuously since 1831, with edge winds over 400 km/h.",
      view: { lat: -20, lonMode: "feature", uv: [0.3518, 0.6113], dist: 2.9 },
    },
    {
      id: "jupiter_lightning", body: "Jupiter", preset: "super_storm", icon: "⚡", tier: "P0",
      vi: "Sét trên Sao Mộc", en: "Jovian Lightning",
      terms: ["set", "sam set", "lightning", "set nong", "shallow lightning", "juno"],
      captionVi: "Tàu Juno ghi nhận sét chủ yếu ở vĩ độ cao, kể cả 'sét nông' trong mây amoniac–nước – điều không xảy ra trên Trái Đất.",
      captionEn: "NASA's Juno found Jovian lightning mostly at high latitudes, including 'shallow lightning' in ammonia-water clouds.",
      view: { lat: 45, lonMode: "night", dist: 2.2 },
    },
    {
      id: "jupiter_polar_cyclones", body: "Jupiter", preset: "super_storm", icon: "🌀", tier: "P1",
      vi: "Cụm xoáy cực (Juno)", en: "Polar Cyclone Clusters",
      terms: ["xoay cuc", "bat giac", "polar cyclones", "cyclone cluster", "octagon", "juno"],
      captionVi: "Juno phát hiện 8 xoáy thuận xếp quanh một xoáy trung tâm ở cực Bắc, và 5 xoáy quanh tâm ở cực Nam (thành 6 từ 2019).",
      captionEn: "Juno found 8 cyclones circling a central one at the north pole, and 5 around the south pole (6 since 2019).",
      view: { lat: 75, lonMode: "day", dist: 2.0 },
    },
    {
      id: "jupiter_aurora", body: "Jupiter", preset: "aurora_flare", icon: "🌌", tier: "P1",
      vi: "Cực quang Sao Mộc (UV)", en: "Jovian Aurora (UV)",
      terms: ["cuc quang", "aurora", "uv", "io"],
      captionVi: "Cực quang mạnh nhất Hệ Mặt Trời, phát sáng chủ yếu trong tia UV và tia X, được nuôi bởi vật chất từ núi lửa của vệ tinh Io (hiển thị màu giả).",
      captionEn: "The Solar System's most powerful aurorae, shining mainly in UV and X-rays and fed by material from Io's volcanoes (false color).",
      view: { lat: 62, lonMode: "night", dist: 2.1 },
    },
    // --------------------------------------------------------------- Saturn
    {
      id: "saturn_hexagon", body: "Saturn", preset: "super_storm", icon: "⬡", tier: "P0", prio: 10,
      vi: "Lục giác cực Bắc", en: "North Polar Hexagon",
      terms: ["luc giac", "hinh luc giac", "cuc bac", "xoay cuc", "hexagon", "polar hexagon"],
      captionVi: "Dòng xiết hình lục giác bao quanh cực Bắc ở ~78°B, mỗi cạnh ~14.500 km – dài hơn đường kính Trái Đất; gió ~320 km/h. Lần đầu thấy trong ảnh Voyager (1980–81).",
      captionEn: "A six-sided jet stream circles the north pole at ~78°N; each side is ~14,500 km, longer than Earth's diameter, with ~320 km/h winds. First seen in Voyager images (1980–81).",
      view: { lat: 66, lonMode: "feature", uv: [0.5, 0.985], dist: 2.2 },
    },
    {
      id: "saturn_white_spot", body: "Saturn", preset: "super_storm", icon: "⚪", tier: "P0",
      vi: "Đốm Trắng Lớn (siêu bão 2010–2011)", en: "Great White Spot (2010–11 storm)",
      terms: ["dom trang", "dom trang lon", "sieu bao 2010", "giong", "great white spot", "white spot", "storm"],
      captionVi: "Cuối năm 2010, tàu Cassini theo dõi một siêu bão bùng lên ở Bắc bán cầu rồi quấn kín quanh hành tinh, kéo dài khoảng 200 ngày. Các 'Đốm Trắng Lớn' xuất hiện khoảng 20–30 năm một lần.",
      captionEn: "In late 2010 Cassini watched a giant storm erupt in the north and wrap around the whole planet, lasting ~200 days. Great White Spots appear roughly every 20–30 years.",
      view: { lat: 35, lonMode: "day", ll: [35, 52], dist: 2.6 },
    },
    {
      id: "saturn_aurora", body: "Saturn", preset: "aurora_flare", icon: "🌌", tier: "P1",
      vi: "Cực quang Sao Thổ (UV)", en: "Saturn's Aurora (UV)",
      terms: ["cuc quang", "aurora", "uv"],
      captionVi: "Cực quang Sao Thổ phát sáng mạnh trong tia cực tím quanh hai cực, thay đổi theo gió Mặt Trời (hiển thị màu giả).",
      captionEn: "Saturn's aurorae glow brightly in ultraviolet around both poles and respond to the solar wind (false color).",
      view: { lat: 62, lonMode: "night", dist: 2.5 },
    },
    // ----------------------------------------------------- Uranus / Neptune
    {
      id: "neptune_dark_spot", body: "Neptune", preset: "super_storm", icon: "🌑", tier: "P1",
      vi: "Vết Tối Lớn", en: "Great Dark Spot",
      terms: ["vet toi", "vet toi lon", "bao sao hai vuong", "great dark spot", "dark spot", "voyager"],
      captionVi: "Vết Tối Lớn do Voyager 2 chụp năm 1989, rộng ~13.000×6.600 km, đã biến mất vào năm 1994; Sao Hải Vương có gió nhanh nhất Hệ Mặt Trời ~2.100 km/h.",
      captionEn: "The Great Dark Spot seen by Voyager 2 in 1989, ~13,000×6,600 km, had vanished by 1994; Neptune has the fastest winds in the Solar System, ~2,100 km/h.",
      view: { lat: -22, lonMode: "day", ll: [-22, 34], dist: 3.2 },
    },
    {
      id: "neptune_bright_clouds", body: "Neptune", preset: "ice_blizzard", icon: "☁️", tier: "P1",
      vi: "Mây băng mêtan sáng", en: "Bright Methane-ice Clouds",
      terms: ["may metan", "may bang", "scooter", "methane clouds", "methane ice", "bright clouds"],
      captionVi: "Những đám mây băng mêtan sáng, trong đó có 'Scooter' do Voyager 2 phát hiện, trôi nhanh quanh hành tinh và thay đổi chỉ trong vài ngày.",
      captionEn: "Bright methane-ice clouds, including the 'Scooter' found by Voyager 2, race around the planet and change within days.",
      view: { lat: -30, lonMode: "day", dist: 3.2 },
    },
    {
      id: "uranus_polar_cap", body: "Uranus", preset: "ice_blizzard", icon: "🧊", tier: "P1",
      vi: "Mũ mây cực & trục nghiêng 97,8°", en: "Polar Haze Cap & 97.8° Tilt",
      terms: ["mu may cuc", "truc nghieng", "polar cap", "polar haze", "axial tilt", "sideways"],
      captionVi: "Trục nghiêng 97,8°, gió tới ~900 km/h. Khi một cực hướng về Mặt Trời, mũ mây sáng ở cực đó thể hiện rõ nhất (mô phỏng).",
      captionEn: "97.8° axial tilt, winds up to ~900 km/h. When a pole faces the Sun, its bright haze cap shows most clearly (simulation).",
      view: { lat: 60, lonMode: "feature", uv: [0.5, 0.93], dist: 3.0 },
    },
    // ------------------------------------------------------------ Moon etc.
    {
      id: "moon_impact_flashes", body: "Moon", preset: null, icon: "☄️", tier: "P0",
      vi: "Chớp sáng va chạm thiên thạch", en: "Meteoroid Impact Flashes",
      terms: ["va cham", "thien thach", "chop sang", "chan khong", "impact flash", "meteoroid", "no weather"],
      captionVi: "Mặt Trăng không có khí quyển nên không có thời tiết. Thiên thạch nhỏ lao vào với tốc độ 20–70 km/s tạo chớp sáng chỉ vài phần trăm giây ở nửa tối – hàng trăm vụ đã được ghi lại từ Trái Đất.",
      captionEn: "With no air, the Moon has no weather. Meteoroids hitting at 20–70 km/s make flashes lasting fractions of a second on the night side; hundreds have been recorded from Earth.",
      view: { lat: 0, lonMode: "terminator", dist: 2.4 },
    },
    {
      id: "mercury_sodium_tail", body: "Mercury", preset: "aurora_flare", icon: "🟠", tier: "P1",
      vi: "Đuôi natri (gió Mặt Trời)", en: "Sodium Tail (Solar Wind)",
      terms: ["duoi natri", "natri", "gio mat troi", "ngoai quyen", "sodium", "sodium tail", "solar wind", "exosphere"],
      captionVi: "Gió và ánh sáng Mặt Trời bứt nguyên tử natri khỏi bề mặt, đẩy thành một chiếc đuôi dài hàng triệu km phía sau hành tinh (màu giả, phóng đại).",
      captionEn: "Sunlight and the solar wind knock sodium atoms off the surface and push them into a tail millions of km long (false color, exaggerated).",
      view: { lat: 10, lonMode: "terminator", dist: 8.5 },
    },
    {
      id: "sun_sunspots", body: "Sun", preset: null, icon: "⚫", tier: "P1",
      vi: "Vết đen & hạt Mặt Trời", en: "Sunspots & Granulation",
      terms: ["vet den", "vet den mat troi", "hat", "hat sang", "sunspot", "sunspots", "granulation"],
      captionVi: "Vết đen Mặt Trời nguội hơn (~3.500–4.500 K) so với bề mặt 5.772 K. Các hạt sáng (granule) rộng ~1.000–1.500 km là đỉnh các cột đối lưu.",
      captionEn: "Sunspots are cooler (~3,500–4,500 K) than the 5,772 K surface. Bright granules ~1,000–1,500 km wide are the tops of convection cells.",
      view: { lat: 5, lonMode: "day", dist: 3.0 },
    },
    {
      id: "sun_flare", body: "Sun", preset: "aurora_flare", icon: "💥", tier: "P0",
      vi: "Bùng nổ & tai lửa Mặt Trời", en: "Solar Flare & Prominence",
      terms: ["bung no mat troi", "tai lua", "phun trao", "flare", "solar flare", "prominence", "cme"],
      captionVi: "Tai lửa là những vòng plasma treo theo đường sức từ; khi từ trường đứt gãy và nối lại, năng lượng giải phóng thành bùng nổ Mặt Trời và có thể phóng CME.",
      captionEn: "Prominences are plasma loops held up by magnetic fields; when fields snap and reconnect the energy bursts out as a flare and can launch a CME.",
      view: { lat: 5, lonMode: "day", dist: 3.6 },
    },
    {
      id: "sun_coronal_rain", body: "Sun", preset: "iron_rain", icon: "🌧", tier: "P1",
      vi: "Mưa plasma vành nhật hoa", en: "Coronal Rain",
      terms: ["mua plasma", "mua vanh nhat hoa", "coronal rain", "plasma rain"],
      captionVi: "Plasma nguội đi trên cao ngưng tụ thành 'giọt' và rơi trở lại bề mặt dọc các vòng từ trường – gọi là mưa vành nhật hoa.",
      captionEn: "Plasma that cools high in the corona condenses into blobs that fall back along magnetic loops: coronal rain.",
      view: { lat: 5, lonMode: "day", dist: 3.6 },
    },
    // ----------------------------------------------------------- Exoplanets
    {
      id: "hd189733b_glass_winds", body: "HD_189733_b", preset: "glass_rain", icon: "🔷", tier: "P1",
      vi: "Gió siêu thanh & mưa thủy tinh", en: "Supersonic Winds & Glass Rain",
      terms: ["mua thuy tinh", "thuy tinh", "sieu thanh", "glass rain", "supersonic"],
      captionVi: "Gió đo được ~8.700 km/h thổi từ mặt ngày sang mặt đêm; mô hình cho rằng hạt silicat có thể ngưng tụ thành 'mưa thủy tinh' bay ngang (mô phỏng).",
      captionEn: "Measured winds of ~8,700 km/h blow from day to night side; models suggest silicate particles could fall as sideways 'glass rain' (simulation).",
      view: { lat: 10, lonMode: "day", dist: 2.3 },
    },
    {
      id: "wasp76b_iron_rain", body: "WASP_76_b", preset: "iron_rain", icon: "🔥", tier: "P1",
      vi: "Mưa sắt ở mặt đêm", en: "Iron Rain on the Night Side",
      terms: ["mua sat", "hoi sat", "iron rain", "iron", "wasp 76"],
      captionVi: "Mặt ngày nóng ~2.400°C làm sắt bốc hơi; gió mang hơi sắt sang mặt đêm mát hơn, nơi nó có thể ngưng tụ thành mưa sắt (công bố 2020, mô phỏng).",
      captionEn: "The ~2,400°C day side vaporizes iron; winds carry it to the cooler night side where it may condense as iron rain (reported 2020; simulation).",
      view: { lat: 5, lonMode: "terminator", dist: 2.3 },
    },
    {
      id: "cancri55e_lava", body: "55_Cancri_e", preset: "iron_rain", icon: "🌋", tier: "P1",
      vi: "Đại dương dung nham", en: "Lava Ocean",
      terms: ["dung nham", "nui lua", "lava", "lava ocean", "magma"],
      captionVi: "Siêu Trái Đất quay quanh sao chỉ trong ~18 giờ; mặt ngày nóng tới ~2.400°C có thể là đại dương dung nham (mô phỏng).",
      captionEn: "A super-Earth on an ~18-hour orbit whose ~2,400°C day side may be a lava ocean (simulation).",
      view: { lat: 10, lonMode: "day", dist: 2.2 },
    },
    {
      id: "gj436b_hydrogen_tail", body: "Gliese_436_b", preset: null, icon: "☄️", tier: "P1",
      vi: "Đuôi hydro thoát khí quyển", en: "Escaping Hydrogen Tail",
      terms: ["duoi hydro", "hydro", "hydrogen", "comet tail", "duoi sao choi", "thoat khi quyen"],
      captionVi: "Kính Hubble (2015) phát hiện một đám mây hydro khổng lồ bốc ra từ hành tinh, kéo thành đuôi như sao chổi (mô phỏng).",
      captionEn: "Hubble (2015) found a giant hydrogen cloud escaping the planet in a comet-like tail (simulation).",
      view: { lat: 10, lonMode: "terminator", dist: 8.5 },
    },
    {
      id: "proxima_aurora", body: "Proxima_b", preset: "aurora_flare", icon: "🌌", tier: "P1",
      vi: "Cực quang dưới bão sao lùn đỏ", en: "Flare-star Aurora",
      terms: ["cuc quang", "aurora", "bung no", "flare star", "proxima"],
      captionVi: "Sao Proxima Centauri thường xuyên bùng nổ; nếu Proxima b có từ trường, cực quang có thể sáng hơn Trái Đất nhiều lần (giả thuyết, mô phỏng).",
      captionEn: "Proxima Centauri flares often; if Proxima b has a magnetic field, its aurorae could be far brighter than Earth's (hypothetical simulation).",
      view: { lat: 62, lonMode: "night", dist: 2.2 },
    },
    {
      id: "trappist1e_storms", body: "TRAPPIST_1e", preset: "water_rain", icon: "🌧", tier: "P1",
      vi: "Xoáy bão & dải mưa", en: "Cyclones & Rain Bands",
      terms: ["bao", "xoay bao", "dai mua", "storm", "cyclone", "rain bands", "trappist"],
      captionVi: "Mô hình khí hậu cho thấy hành tinh này có thể có các xoáy bão và dải mây mưa (mô phỏng).",
      captionEn: "Climate models suggest this world could host cyclones and rain bands (simulation).",
      view: { lat: 20, lonMode: "day", dist: 2.2 },
    },
    {
      id: "kepler452b_storms", body: "Kepler_452b", preset: "super_storm", icon: "🌀", tier: "P1",
      vi: "Xoáy bão trên siêu Trái Đất", en: "Super-Earth Cyclones",
      terms: ["bao", "xoay bao", "sieu bao", "storm", "cyclone", "kepler"],
      captionVi: "Một thế giới giả định có đại dương và khí quyển dày; các xoáy bão lớn có thể hình thành (mô phỏng).",
      captionEn: "A hypothetical ocean world with a thick atmosphere where large cyclones could form (simulation).",
      view: { lat: 20, lonMode: "day", dist: 2.2 },
    },

    // ---------------------------------------------------------------- LIVE / real-time entries (no search terms; excluded from matchOrbitalFx)
    {
      id: "earth_live", body: "Earth", preset: null, live: true, icon: "🛰", tier: "LIVE", prio: 100,
      vi: "Thời tiết thực: mây & cực quang", en: "Live: clouds & aurora",
      terms: [],
      captionVi: "Mây lấy từ ảnh vệ tinh VIIRS (NASA GIBS) trong ngày; vành cực quang theo mô hình OVATION của NOAA SWPC khi có dữ liệu.",
      captionEn: "Clouds come from today's VIIRS satellite imagery (NASA GIBS); the auroral oval follows NOAA SWPC OVATION when available.",
      view: { lonMode: "live" },
    },
    {
      id: "sun_live", body: "Sun", preset: null, live: true, icon: "🛰", tier: "LIVE", prio: 100,
      vi: "Mặt Trời thực: vết đen & bùng phát", en: "Live Sun: spots & flares",
      terms: [],
      captionVi: "Vết đen theo các vùng hoạt động NOAA SWPC; mức bùng phát từ cường độ tia X GOES.",
      captionEn: "Sunspots follow NOAA SWPC active regions; flare level comes from GOES X-ray flux.",
      view: { lonMode: "live" },
    },
    {
      id: "mars_live", body: "Mars", preset: null, live: true, icon: "📐", tier: "LIVE", prio: 100,
      vi: "Mùa trên sao Hỏa (mô hình)", en: "Mars seasons (model)",
      terms: [],
      captionVi: "Chỏm băng cực và vành đai mây điểm viễn nhật theo kinh độ Mặt Trời Ls hiện tại (mô hình theo mùa, không phải ảnh thực).",
      captionEn: "Polar caps and aphelion cloud belt follow the current areocentric solar longitude Ls (seasonal model, not live imagery).",
      view: { lonMode: "live" },
    },
    {
      id: "moon_live", body: "Moon", preset: null, live: true, icon: "📐", tier: "LIVE", prio: 100,
      vi: "Pha & cung Mặt Trăng (mô hình)", en: "Moon phase & libration (model)",
      terms: [],
      captionVi: "Pha, độ sáng và dao động (libration) tính từ lịch thiên văn.",
      captionEn: "Phase, illumination and libration computed from the ephemeris.",
      view: { lonMode: "live" },
    },
    {
      id: "mercury_live", body: "Mercury", preset: null, live: true, icon: "📐", tier: "LIVE", prio: 100,
      vi: "Ánh sáng thực trên sao Thủy (mô hình)", en: "Mercury real lighting (model)",
      terms: [],
      captionVi: "Hướng Mặt Trời và góc quay tính từ lịch thiên văn; sao Thủy hầu như không có mùa.",
      captionEn: "Sun direction and spin from the ephemeris; Mercury has virtually no seasons.",
      view: { lonMode: "live" },
    },
    {
      id: "venus_live", body: "Venus", preset: null, live: true, icon: "📐", tier: "LIVE", prio: 100,
      vi: "Ánh sáng thực trên sao Kim (mô hình)", en: "Venus real lighting (model)",
      terms: [],
      captionVi: "Hướng Mặt Trời và pha tính từ lịch thiên văn; sao Kim hầu như không có mùa.",
      captionEn: "Sun direction and phase from the ephemeris; Venus has virtually no seasons.",
      view: { lonMode: "live" },
    },
    {
      id: "jupiter_live", body: "Jupiter", preset: null, live: true, icon: "📐", tier: "LIVE", prio: 100,
      vi: "Sao Mộc & 4 vệ tinh Galilê (mô hình)", en: "Jupiter & Galilean moons (model)",
      terms: [],
      captionVi: "Vị trí Io, Europa, Ganymede, Callisto theo lịch thiên văn; kinh độ chi tiết trên bề mặt chỉ là ước lượng.",
      captionEn: "Io, Europa, Ganymede and Callisto follow the ephemeris; longitudes of cloud features are approximate.",
      view: { lonMode: "live" },
    },
    {
      id: "saturn_live", body: "Saturn", preset: null, live: true, icon: "📐", tier: "LIVE", prio: 100,
      vi: "Sao Thổ: độ mở vành đai (mô hình)", en: "Saturn ring opening (model)",
      terms: [],
      captionVi: "Độ nghiêng vành đai thấy từ Trái Đất và mùa theo kinh độ Mặt Trời Ls.",
      captionEn: "Ring tilt as seen from Earth and the season from solar longitude Ls.",
      view: { lonMode: "live" },
    },
    {
      id: "uranus_live", body: "Uranus", preset: null, live: true, icon: "📐", tier: "LIVE", prio: 100,
      vi: "Sao Thiên Vương: mùa cực (mô hình)", en: "Uranus polar seasons (model)",
      terms: [],
      captionVi: "Trục nghiêng ~98°: mỗi cực có mùa hè/đông dài ~21 năm; hướng Mặt Trời tính từ lịch thiên văn.",
      captionEn: "~98° axial tilt: each pole has a ~21-year summer/winter; sun direction from the ephemeris.",
      view: { lonMode: "live" },
    },
    {
      id: "neptune_live", body: "Neptune", preset: null, live: true, icon: "📐", tier: "LIVE", prio: 100,
      vi: "Sao Hải Vương: mùa (mô hình)", en: "Neptune seasons (model)",
      terms: [],
      captionVi: "Mỗi mùa dài ~41 năm; hướng Mặt Trời tính từ lịch thiên văn.",
      captionEn: "Each season lasts ~41 years; sun direction from the ephemeris.",
      view: { lonMode: "live" },
    },
  ];
  ORBITAL_FX.forEach((fx) => {
    if (typeof fx.prio !== "number") fx.prio = FX_TIER_PRIO[fx.tier] || 5;
  });
  const FX_BY_ID = Object.fromEntries(ORBITAL_FX.map((f) => [f.id, f]));

  const BODY_ALIASES = {
    Earth: "trai dat dia cau earth",
    Mars: "sao hoa hoa tinh mars",
    Venus: "sao kim kim tinh venus",
    Jupiter: "sao moc moc tinh jupiter",
    Saturn: "sao tho tho tinh saturn",
    Uranus: "sao thien vuong thien vuong tinh uranus",
    Neptune: "sao hai vuong hai vuong tinh neptune",
    Moon: "mat trang moon",
    Mercury: "sao thuy thuy tinh mercury",
    Sun: "mat troi sun",
    HD_189733_b: "hd 189733 b",
    WASP_76_b: "wasp 76 b",
    "55_Cancri_e": "55 cancri e",
    Gliese_436_b: "gliese 436 b",
    Proxima_b: "proxima centauri b",
    TRAPPIST_1e: "trappist 1e",
    Kepler_452b: "kepler 452b",
  };

  function normTxt(s) {
    return String(s || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  const FX_STOP_WORDS = ["sao", "cua", "tren", "the", "of", "on", "planet", "hanh", "tinh"];
  const _fxHay = {};
  function fxHaystack(fx) {
    if (_fxHay[fx.id]) return _fxHay[fx.id];
    const h = normTxt(`${fx.vi} ${fx.en} ${fx.terms.join(" ")} ${BODY_ALIASES[fx.body] || ""} ${normTxt(fx.body.replace(/_/g, " "))}`);
    _fxHay[fx.id] = { text: h, words: h.split(" ") };
    return _fxHay[fx.id];
  }

  function getOrbitalFxList(opts) {
    return ORBITAL_FX.filter((f) => !f.live || (opts && opts.includeLive));
  }
  function getLiveFxId(bodyId) {
    const f = ORBITAL_FX.find((x) => x.live && x.body === bodyId);
    return f ? f.id : "";
  }
  function getOrbitalFx(bodyId) {
    return ORBITAL_FX.filter((f) => f.body === bodyId).sort((a, b) => b.prio - a.prio);
  }
  function getOrbitalFxById(id) {
    return FX_BY_ID[id] || null;
  }

  function matchOrbitalFx(normQuery, limit) {
    const q = normTxt(normQuery);
    if (!q || q.length < 2) return [];
    const toks = q.split(" ").filter((w) => w && !FX_STOP_WORDS.includes(w));
    if (!toks.length) return [];
    const out = [];
    ORBITAL_FX.forEach((fx) => {
      if (fx.live) return;
      const hay = fxHaystack(fx);
      const ok = toks.every((tk) => hay.words.some((w) => w === tk || (tk.length >= 3 && w.startsWith(tk))));
      if (!ok) return;
      let score = 10;
      if (hay.text.includes(q)) score += 5;
      if (normTxt(fx.vi).includes(q) || normTxt(fx.en).includes(q)) score += 5;
      score += fx.prio * 0.1;
      out.push({ fx, score });
    });
    out.sort((a, b) => b.score - a.score);
    return out.slice(0, limit || 8).map((o) => o.fx);
  }

  function getBodyFxKeywords(bodyId) {
    return getOrbitalFx(bodyId).map((f) => `${f.vi} ${f.en} ${f.terms.join(" ")}`).join(" ");
  }



  global.SkyPlanetWeather = {
    WEATHER_PRESETS,
    PLANET_WEATHER_DB,
    ORBITAL_FX,
    getWeather,
    getSearchKeywords,
    getSimilarPlanets,
    matchWeatherQuery,
    getOrbitalFxList,
    getLiveFxId,
    getOrbitalFx,
    getOrbitalFxById,
    matchOrbitalFx,
    getAllWorldIds: () => Object.keys(PLANET_WEATHER_DB),
  };
})(window);
