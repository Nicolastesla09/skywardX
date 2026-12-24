/* Notable surface (or cloud-top) features of Solar System bodies, with sizes from published surveys.
   Heights on Mars are above the MOLA datum (Smith et al. 2001, JGR 106); Everest is the 2020 China–Nepal survey;
   Challenger Deep is the 2021 multibeam estimate (Greenaway et al., Geosciences 11); the rest follow NASA/USGS
   planetary nomenclature and mission summaries. Values are rounded and say "~" where the source gives a range.
   Pure: module.exports under node, window.SkySurfaceLandmarks in the browser. */
(function (global) {
  "use strict";

  const L = (vi, en, valueVi, valueEn, noteVi, noteEn) => ({ vi, en, valueVi, valueEn, noteVi, noteEn });

  const DATA = {
    Mars: [
      L("Núi lửa Olympus Mons", "Olympus Mons",
        "cao ~21,9 km • rộng ~600 km", "~21.9 km high • ~600 km wide",
        "Núi cao nhất trên một hành tinh trong Hệ Mặt Trời, gần gấp 2,5 lần Everest. Là núi lửa hình khiên: sườn thoải đến mức người đứng trên đó không thấy đỉnh. Đỉnh trung tâm hố Rheasilvia trên tiểu hành tinh Vesta cao tương đương (~20–25 km).",
        "The tallest mountain on any planet in the Solar System, about 2.5 times Everest. A shield volcano so gently sloped that someone on it could not see the summit. The central peak of Rheasilvia crater on the asteroid Vesta is of similar height (~20–25 km)."),
      L("Hẻm vực Valles Marineris", "Valles Marineris",
        "dài ~4.000 km • sâu tới ~7 km", "~4,000 km long • up to ~7 km deep",
        "Hệ hẻm vực lớn nhất Hệ Mặt Trời, dài gần bằng nước Mỹ và sâu gấp ~4 lần Grand Canyon. Là vết nứt vỏ hành tinh, không do sông đào.",
        "The largest canyon system in the Solar System, nearly as long as the United States and ~4 times deeper than the Grand Canyon. A crack in the crust, not cut by a river."),
      L("Lòng chảo Hellas", "Hellas Planitia",
        "rộng ~2.300 km • đáy ~−7,2 km", "~2,300 km across • floor ~−7.2 km",
        "Hố va chạm khổng lồ và là điểm thấp nhất Sao Hoả. Áp suất ở đáy cao gấp đôi mức trung bình, đủ để nước tinh khiết có thể ở thể lỏng trong thời gian ngắn.",
        "A giant impact basin and the lowest point on Mars. The pressure at the floor is about twice the average, enough for pure water to stay liquid briefly."),
    ],
    Earth: [
      L("Đỉnh Everest", "Mount Everest",
        "8.849 m trên mực nước biển", "8,849 m above sea level",
        "Điểm cao nhất tính từ mực nước biển (đo năm 2020). Tính từ chân dưới đáy biển thì Mauna Kea (Hawaii) cao hơn, ~10,2 km.",
        "The highest point above sea level (2020 survey). Measured from its base on the sea floor, Mauna Kea in Hawaii is taller, ~10.2 km."),
      L("Vực Challenger (rãnh Mariana)", "Challenger Deep (Mariana Trench)",
        "~10.935 m dưới mực nước biển", "~10,935 m below sea level",
        "Điểm sâu nhất đã biết của đại dương; áp suất ở đáy hơn 1.000 lần mặt biển.",
        "The deepest known point of the ocean; the pressure at the bottom is over 1,000 times that at the surface."),
    ],
    Moon: [
      L("Lòng chảo Nam Cực – Aitken", "South Pole–Aitken basin",
        "rộng ~2.500 km • sâu tới ~8 km", "~2,500 km across • up to ~8 km deep",
        "Một trong những hố va chạm lớn và cổ nhất Hệ Mặt Trời, ở mặt khuất của Mặt Trăng. Các hố tối vĩnh viễn gần cực có thể giữ băng nước.",
        "One of the largest and oldest impact basins in the Solar System, on the far side. Permanently shadowed craters near the pole may hold water ice."),
      L("Núi Huygens", "Mons Huygens",
        "cao ~5,5 km", "~5.5 km high",
        "Núi cao nhất Mặt Trăng, thuộc vành của biển Imbrium do một vụ va chạm lớn đẩy lên.",
        "The Moon's tallest mountain, part of the rim thrown up by the Imbrium impact."),
    ],
    Venus: [
      L("Dãy núi Maxwell Montes", "Maxwell Montes",
        "cao ~11 km", "~11 km high",
        "Điểm cao nhất Sao Kim, cao hơn Everest. Trên đỉnh có lớp 'tuyết kim loại' sáng, có thể là hợp chất chì và bismut ngưng tụ.",
        "Venus's highest point, taller than Everest. Its summit has a bright 'metal frost', possibly condensed lead and bismuth compounds."),
    ],
    Mercury: [
      L("Lòng chảo Caloris", "Caloris Planitia",
        "rộng ~1.550 km", "~1,550 km across",
        "Hố va chạm lớn nhất Sao Thuỷ. Cú va chạm mạnh đến mức làm nứt địa hình ở đúng phía bên kia hành tinh.",
        "Mercury's largest impact basin. The impact was strong enough to break up the terrain on the opposite side of the planet."),
    ],
    Jupiter: [
      L("Vết Đỏ Lớn", "Great Red Spot",
        "rộng ~16.000 km • gió ~430 km/h", "~16,000 km wide • winds ~430 km/h",
        "Cơn bão xoáy nghịch đã được quan sát hơn 150 năm, đủ lớn để chứa Trái Đất. Nó đang thu nhỏ dần.",
        "An anticyclone watched for over 150 years, big enough to hold Earth. It is slowly shrinking."),
    ],
    Saturn: [
      L("Cơn bão lục giác cực bắc", "North polar hexagon",
        "mỗi cạnh ~14.500 km", "each side ~14,500 km",
        "Một luồng phản lực sáu cạnh quanh cực bắc, mỗi cạnh dài hơn đường kính Trái Đất.",
        "A six-sided jet stream around the north pole; each side is longer than Earth is wide."),
    ],
    Pluto: [
      L("Đồng bằng Sputnik Planitia", "Sputnik Planitia",
        "rộng ~1.000 km", "~1,000 km across",
        "Vùng băng nitơ hình trái tim, bề mặt liên tục đổi mới do băng đối lưu chậm; gần như không có hố va chạm.",
        "The heart-shaped nitrogen-ice plain, constantly renewed by slowly convecting ice; it has almost no craters."),
    ],
  };

  /* Planetocentric latitude and east-positive longitude (−180..180), degrees. Only for bodies whose orbit-view
     texture is georeferenced (SkyOrbitRealtime.TEX_LON0 verified: Earth, Moon, Mars, Pluto); a pin elsewhere would miss.
     Mars: USGS Gazetteer of Planetary Nomenclature; Moon: same; Earth: survey coordinates. */
  const POS = {
    "Olympus Mons": [18.65, -133.8], "Valles Marineris": [-13.9, -59.2], "Hellas Planitia": [-42.4, 70.5],
    "Mount Everest": [27.988, 86.925], "Challenger Deep (Mariana Trench)": [11.373, 142.591],
    "South Pole–Aitken basin": [-53.0, -169.0], "Mons Huygens": [19.92, -2.86],
    "Sputnik Planitia": [25, 175],
  };
  const FLY = { Earth: 1, Moon: 1, Mars: 1, Pluto: 1 };
  Object.keys(FLY).forEach((id) => DATA[id].forEach((x) => {
    const c = POS[x.en];
    if (c) { x.lat = c[0]; x.lon = c[1]; }
  }));

  function landmarksFor(id) {
    return (id && DATA[id]) ? DATA[id].map((x) => Object.assign({}, x)) : [];
  }
  function canFly(id) {
    return !!FLY[id];
  }

  const api = { landmarksFor, canFly, BODIES: Object.keys(DATA) };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkySurfaceLandmarks = api;
})(typeof window !== "undefined" ? window : globalThis);
