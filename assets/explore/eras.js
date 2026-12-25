/* SKY-165: Earth through time. Land, mountains and seas come from the PALEOMAP reconstructions (Scotese & Wright 2018, tools/build-explore-earth.mjs).
   The colours are an ILLUSTRATION: a small climate model decides where it was wet, dry or icy, and the era decides whether anything grew there. */
(function () {
  "use strict";
  const L = (vi, en) => ({ vi, en }), W = 1440, H = 720;
  /* heat: yearly mean at the equator and its fall to the pole (°C); wet: rain; veg: how much of the land plants could cover */
  const ALL = { id: "earth", name: L("Trái Đất", "Earth"), R: 6371000, g: 9.81, ridgy: 1, rough: 1.05, dusty: 0.5, tint: [1, 1, 1], air: 1, sea: 1, sunCol: [1, .955, .87], sunSize: .00465, stars: 0,
    zen: [.06, .18, .50], hor: [.50, .67, .87], glow: [[1, .97, .9], [1, .60, .28]], haze: 1.0e-5, hazeH: 8000, cloud: .5, bounce: [.22, .25, .17], heat: [27, 45], wet: 1, polar: 0.42, mild: 0, veg: 1,
    sand: [198, 164, 118], dry: [152, 134, 88], green: [80, 92, 54], lush: [48, 64, 36], cold: [122, 114, 92] };
  const era = (age, o) => Object.assign({}, ALL, { age, grid: "earth" + age, when: age ? L(age + " triệu năm trước", age + " million years ago") : L("Ngày nay", "Today") }, o);
  /* SKY-169: today's places. A view starts some km from the landmark and looks at it; then a loop around it */
  const G = { vn: L("Việt Nam", "Vietnam"), as: L("Châu Á", "Asia"), eu: L("Châu Âu", "Europe"), af: L("Châu Phi", "Africa"), am: L("Châu Mỹ", "Americas"), oc: L("Châu Đại Dương", "Oceania") }, D = Math.PI / 180;
  const place = (g, vi, en, dvi, den, la, lo, km, az, up, clear, r, look, dry) => { const k = 1 / Math.cos(la * D), at = (a, q) => [+(la + Math.cos(a * D) * q / 111.2).toFixed(4), +(lo + Math.sin(a * D) * q / 111.2 * k).toFixed(4)]; return { g: G[g], n: L(vi, en), d: L(dvi, den), view: [...at(az, km), up, la, lo], look: look || undefined, dry, path: [at(az + 180, r * 0.12), at(az + 215, r), at(az + 275, r), at(az + 335, r), at(az + 25, r), at(az + 85, r), at(az + 140, r)], clear, sunAz: 120, sunEl: 25 }; };
  const TODAY = [
    place("vn", "Vịnh Hạ Long", "Ha Long Bay", "Khoảng 1.900 đảo đá vôi, Di sản Thế giới. Nhiều đảo nhỏ hơn độ nét của dữ liệu nên chưa hiện.", "About 1,900 limestone islands, a World Heritage Site. Many are smaller than the data can show.", 20.88, 107.12, 24, 160, 1500, 700, 26),
    place("vn", "Fansipan và Sa Pa", "Fansipan and Sa Pa", "Đỉnh cao nhất Đông Dương, khoảng 3.147 m.", "The highest peak of Indochina, about 3,147 m.", 22.303, 103.775, 26, 70, 2300, 900, 30),
    place("vn", "Phong Nha, Sơn Đoòng", "Phong Nha, Son Doong", "Vùng núi đá vôi có Sơn Đoòng, hang lớn nhất thế giới được biết đến.", "Limestone mountains that hold Son Doong, the largest known cave.", 17.46, 106.28, 24, 60, 1500, 700, 30),
    place("vn", "Đà Lạt và biển Nha Trang", "Da Lat and the Nha Trang coast", "Cao nguyên khoảng 1.500 m dốc xuống biển Nam Trung Bộ.", "A plateau at about 1,500 m that falls to the south-central coast.", 12.15, 108.75, 36, 85, 2600, 900, 40),
    place("as", "Everest và Himalaya", "Everest and Himalaya", "Đỉnh cao nhất thế giới, 8.849 m. Dãy núi vẫn cao thêm vài milimét mỗi năm.", "The highest summit on Earth, 8,849 m. The range still grows by a few millimetres a year.", 27.988, 86.925, 24, 215, 3000, 1300, 34, null, 15),
    place("as", "Núi Phú Sĩ", "Mount Fuji", "Núi lửa cao 3.776 m, phun trào lần cuối năm 1707.", "A 3,776 m volcano that last erupted in 1707.", 35.3606, 138.7274, 26, 150, 2000, 900, 30),
    place("as", "Quế Lâm", "Guilin", "Rừng núi đá vôi bên sông Li. Nhiều ngọn nhỏ hơn độ nét của dữ liệu nên chưa hiện.", "Limestone peaks along the Li River. Many are smaller than the data can show.", 24.88, 110.45, 26, 200, 1300, 600, 34),
    place("as", "Núi lửa Bromo và Semeru", "Bromo and Semeru volcanoes", "Semeru cao 3.676 m, đỉnh cao nhất đảo Java.", "Semeru, 3,676 m, is the highest peak of Java.", -8.03, 112.93, 28, 330, 2400, 1000, 30),
    place("eu", "Dãy Alps và Matterhorn", "The Alps and the Matterhorn", "Matterhorn cao 4.478 m, nằm giữa Thụy Sĩ và Ý.", "The Matterhorn, 4,478 m, stands between Switzerland and Italy.", 45.9766, 7.6586, 24, 40, 2600, 1100, 34),
    place("eu", "Sông băng Iceland", "Iceland's glaciers", "Băng và núi lửa ở nơi hai mảng kiến tạo tách nhau.", "Ice and volcanoes where two tectonic plates part.", 63.95, -18.7, 40, 170, 3000, 1000, 40),
    place("eu", "Vịnh hẹp Na Uy", "Norwegian fjords", "Thung lũng do sông băng khoét sâu, nay ngập nước biển.", "Valleys carved by glaciers and flooded by the sea.", 62.0, 7.0, 34, 260, 2400, 1000, 36),
    place("af", "Kilimanjaro", "Kilimanjaro", "Đỉnh cao nhất châu Phi, 5.895 m.", "The highest summit in Africa, 5,895 m.", -3.0674, 37.3556, 42, 200, 3000, 1300, 40),
    place("af", "Mắt Sahara", "Eye of the Sahara", "Cấu trúc Richat, các vòng đá rộng khoảng 40 km.", "The Richat Structure, rings of rock about 40 km wide.", 21.124, -11.396, 42, 210, 14000, 1100, 26, -0.3),
    place("af", "Sông Nile và Giza", "The Nile and Giza", "Dải xanh giữa sa mạc. Kim tự tháp nhỏ hơn độ nét của dữ liệu nên chưa hiện.", "A green ribbon in the desert. The pyramids are smaller than the data can show.", 29.85, 31.2, 40, 250, 5000, 800, 40),
    place("am", "Grand Canyon", "Grand Canyon", "Dài 446 km, sâu tới khoảng 1,8 km, do sông Colorado bào mòn.", "446 km long and up to about 1.8 km deep, cut by the Colorado River.", 36.16, -112.22, 24, 300, 900, 600, 30, -0.26, 10),
    place("am", "Yosemite", "Yosemite", "Thung lũng băng hà với các vách đá granite cao hơn 900 m.", "A glacial valley with granite walls more than 900 m high.", 37.74, -119.56, 20, 255, 1700, 900, 30),
    place("am", "Núi lửa Hawaii", "Hawaii's volcanoes", "Mauna Kea cao 4.207 m trên mực nước biển.", "Mauna Kea stands 4,207 m above the sea.", 19.75, -155.5, 52, 40, 4000, 1200, 46),
    place("am", "Sa mạc Atacama", "Atacama Desert", "Một trong những nơi khô nhất thế giới, bên các núi lửa cao hơn 5.900 m.", "One of the driest places on Earth, beside volcanoes above 5,900 m.", -22.83, -67.88, 40, 260, 2600, 1100, 44, null, 14),
    place("am", "Torres del Paine", "Torres del Paine", "Tháp đá granite và sông băng ở Patagonia.", "Granite towers and glaciers in Patagonia.", -50.95, -73.0, 28, 130, 2000, 1100, 34),
    place("oc", "Uluru", "Uluru", "Khối sa thạch nhô cao 348 m giữa sa mạc Úc.", "A sandstone block that rises 348 m from the Australian desert.", -25.345, 131.036, 9, 240, 700, 420, 20),
    place("oc", "Aoraki/Mount Cook", "Aoraki / Mount Cook", "Đỉnh cao nhất New Zealand, 3.724 m.", "The highest peak of New Zealand, 3,724 m.", -43.595, 170.142, 26, 140, 2600, 1100, 32),
  ];
  const LIST = [
    era(0, { photo: "./assets/planets/earth_day_2k.webp", sites: TODAY }),
    era(50, { heat: [33, 25], wet: 1.4, polar: 1, mild: .45, haze: 1.35e-5, hor: [.56, .71, .84], cloud: .6, sites: [
      { n: L("Ấn Độ húc vào châu Á", "India runs into Asia"), d: L("Eo biển giữa hai lục địa sắp khép lại. Himalaya chưa có.", "The strait between the two continents is about to close. There is no Himalaya yet."), path: [[11.3, 77.3], [12.6, 78], [12.2, 81], [10, 84.5], [12.5, 87], [14.5, 86], [14, 82], [12.3, 78.2]], clear: 1200, speed: 1200, sunAz: 240, sunEl: 26 },
      { n: L("Rừng ấm ở Bắc Cực", "Warm Arctic forest"), d: L("Hóa thạch ở đảo Ellesmere cho thấy cá sấu và heo vòi từng sống gần cực Bắc.", "Fossils on Ellesmere Island show that alligators and tapirs lived near the North Pole."), path: [[77, -60], [78.3, -63], [79.3, -66], [78.2, -71], [76.5, -67]], clear: 1000, speed: 900, sunAz: 200, sunEl: 13 } ] }),
    era(66, { heat: [30, 33], wet: 1.3, polar: .8, mild: .4, haze: 1.2e-5, spots: [[-20.5, 58, 7, [70, 62, 56], .8]], sites: [
      { n: L("Vùng biển Chicxulub", "The sea at Chicxulub"), d: L("Tiểu hành tinh rộng khoảng 10 km sẽ rơi xuống vùng biển nông này và kết thúc thời khủng long.", "An asteroid about 10 km wide is about to hit this shallow sea and end the age of dinosaurs."), path: [[26.3, -72.6], [25.5, -72.2], [24.7, -71.4], [23.8, -71.7], [22.9, -73.4], [23.1, -75], [24.4, -74.3], [25.6, -73.7]], clear: 1000, speed: 1000, sunAz: 100, sunEl: 24 },
      { n: L("Đất của T. rex, miền tây Bắc Mỹ", "T. rex country, western North America"), d: L("Đồng bằng ven dãy Rocky non trẻ, nơi có hóa thạch T. rex và Triceratops.", "Plains beside the young Rockies, where T. rex and Triceratops fossils are found."), path: [[48, -89.3], [48.7, -91.5], [50, -92.5], [51, -91], [50, -89]], clear: 1000, speed: 1000, sunAz: 250, sunEl: 21 },
      { n: L("Dung nham Deccan, Ấn Độ", "Deccan lavas, India"), d: L("Các đợt phun trào phủ bazan lên miền tây Ấn Độ, lúc đó còn là một hòn đảo.", "Eruptions covered western India in basalt while it was still an island."), path: [[-20.3, 55.95], [-20.6, 56.5], [-22, 56.9], [-23.5, 57.2], [-24.5, 58], [-22.5, 58.6], [-20.6, 57.6]], clear: 1000, speed: 950, sunAz: 285, sunEl: 16 } ] }),
    era(100, { heat: [33, 27], wet: 1.3, polar: .85, mild: .33, haze: 1.25e-5, sites: [
      { n: L("Biển chia đôi Bắc Mỹ", "The sea that split North America"), d: L("Biển nông tràn vào giữa lục địa, nối dần Bắc Băng Dương với vịnh Mexico.", "A shallow sea floods the continent's middle, joining the Arctic to the Gulf of Mexico."), path: [[47.6, -61.6], [47.2, -63], [46.6, -66], [48.6, -66], [49.5, -63.9], [48.6, -62.6]], clear: 1000, speed: 1000, sunAz: 235, sunEl: 25 },
      { n: L("Đại Tây Dương mới mở", "The Atlantic opens"), d: L("Nam Mỹ và châu Phi vừa tách nhau, giữa hai bên là một eo biển hẹp.", "South America and Africa have just parted, with a narrow strait between them."), path: [[-8.9, -0.3], [-9.2, 1], [-10, 2.6], [-11.2, 3], [-12.3, 1], [-11, 0.2], [-9.8, -0.3]], clear: 1000, speed: 1000, sunAz: 80, sunEl: 27 } ] }),
    era(150, { heat: [32, 29], wet: 1.12, polar: .75, mild: .28, haze: 1.2e-5, green: [78, 92, 48], sites: [
      { n: L("Quần đảo châu Âu", "The islands of Europe"), d: L("Châu Âu là những đảo giữa biển ấm. Chim cổ Archaeopteryx sống ở vùng này.", "Europe is a set of islands in a warm sea, home of the early bird Archaeopteryx."), path: [[44.8, 3.2], [46, 3.6], [47.3, 3.6], [48.6, 2.5], [49.5, 0.5], [48.5, 0.2], [47.2, -1.8], [45.9, 0], [45, 1.5]], clear: 1000, speed: 1000, sunAz: 120, sunEl: 27 },
      { n: L("Đồng bằng khủng long Morrison", "The Morrison dinosaur plains"), d: L("Đồng bằng sông khô nóng ở miền tây Bắc Mỹ, đất của Stegosaurus và Brachiosaurus.", "Hot, dry river plains in western North America, home of Stegosaurus and Brachiosaurus."), path: [[38, -69.2], [38.2, -67.4], [37.4, -65.2], [36.5, -63], [35.3, -64.5], [36, -67.5]], clear: 1100, speed: 1000, sunAz: 260, sunEl: 20 } ] }),
    era(250, { heat: [37, 29], wet: .62, veg: .55, haze: 1.6e-5, zen: [.11, .22, .46], hor: [.66, .68, .70], cloud: .28, bounce: [.40, .24, .15], sand: [182, 106, 68], dry: [160, 112, 74], green: [98, 98, 56], lush: [70, 82, 44], cold: [140, 112, 84], sites: [
      { n: L("Giữa siêu lục địa Pangaea", "The heart of Pangaea"), d: L("Mọi lục địa dính liền. Vùng giữa quá xa biển nên nóng và khô.", "All continents are joined. The middle lies so far from the sea that it is hot and dry."), path: [[-4.9, -22.6], [-4.3, -21.6], [-2.8, -19.2], [-1, -17], [0.3, -15.8], [-0.8, -14], [-3, -17], [-5, -20.5]], clear: 1100, speed: 1000, sunAz: 265, sunEl: 17 },
      { n: L("Bờ biển Tethys", "The Tethys coast"), d: L("Không lâu sau cuộc tuyệt chủng lớn nhất, khi phần lớn loài sinh vật biển biến mất.", "Shortly after the greatest extinction, when most sea species vanished."), path: [[10.2, 21.7], [11.2, 20.9], [12.2, 20.3], [13.8, 19.3], [13, 17.8], [10.8, 19.5], [9.2, 21.1]], clear: 1000, speed: 1000, sunAz: 95, sunEl: 22 } ] }),
    era(300, { heat: [26, 56], wet: 1.15, veg: .95, haze: 1.3e-5, cloud: .6, sand: [178, 128, 88], green: [70, 86, 48], lush: [42, 60, 32], sites: [
      { n: L("Rừng than đá và dãy núi giữa Pangaea", "Coal forests and the Pangaean mountains"), d: L("Đầm lầy nhiệt đới này về sau thành than đá. Chuồn chuồn cổ có sải cánh khoảng 65 cm.", "These tropical swamps later became coal. Dragonfly relatives had wings about 65 cm across."), path: [[-5.7, -19.3], [-6.2, -19.9], [-7.2, -21], [-8.6, -21.4], [-8.4, -18.5], [-6.4, -17.6], [-4.6, -17.6]], clear: 1100, speed: 1000, sunAz: 110, sunEl: 25 },
      { n: L("Băng phủ phương nam", "The southern ice"), d: L("Các chỏm băng lớn phủ phần phía nam của siêu lục địa Gondwana.", "Great ice caps cover the south of the supercontinent Gondwana."), path: [[-57.5, 1], [-59.5, 2.5], [-62, 3.2], [-64.6, 2.6], [-66, 5], [-63, 7], [-59, 5]], clear: 1000, speed: 1100, sunAz: 330, sunEl: 13 } ] }),
    era(540, { heat: [31, 34], wet: .9, veg: 0, haze: 1.2e-5, hor: [.55, .68, .82], bounce: [.34, .27, .21], sand: [176, 134, 100], dry: [146, 116, 92], cold: [128, 116, 106], sites: [
      { n: L("Núi trọc Gondwana", "The bare mountains of Gondwana"), d: L("Trên đất chưa có cây hay thú, chỉ có đá, cát và vi sinh vật.", "No plants or animals on land yet, only rock, sand and microbes."), path: [[-24.6, 133.4], [-24.2, 135], [-23.4, 137], [-23.3, 139.5], [-25, 140], [-26.5, 137], [-26, 134.2]], clear: 1200, speed: 1100, sunAz: 60, sunEl: 21 },
      { n: L("Biển nông kỷ Cambri", "Shallow Cambrian seas"), d: L("Sự sống còn ở dưới nước. Các nhóm động vật lớn sắp xuất hiện hàng loạt.", "Life is still under water. The main animal groups are about to appear."), path: [[-26.1, -98.3], [-26.8, -98.6], [-28, -99], [-30.5, -98.8], [-30.6, -100.6], [-28, -101.2], [-25.6, -101.8]], clear: 900, speed: 1000, sunAz: 40, sunEl: 26 } ] }),
  ];

  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, bell = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));
  const w4 = W / 4, h4 = H / 4;
  /* box blur on the quarter grid, r in degrees; it widens towards the poles so that it covers the same distance */
  function blur(a, r) {
    const b = new Float32Array(a.length), c = new Float32Array(a.length);
    for (let y = 0; y < h4; y++) { const q = Math.min(80, Math.round(r / Math.max(0.12, Math.cos((y + 0.5 - 90) * Math.PI / 180)))), o = y * w4; let s = 0; for (let x = -q; x <= q; x++) s += a[o + (x + w4) % w4]; for (let x = 0; x < w4; x++) { b[o + x] = s / (2 * q + 1); s += a[o + (x + q + 1) % w4] - a[o + (x - q + w4) % w4]; } }
    for (let x = 0; x < w4; x++) for (let y = 0, s = 0; y < h4; y++) { if (!y) for (let k = -r; k <= r; k++) s += b[Math.max(0, k) * w4 + x]; c[y * w4 + x] = s / (2 * r + 1); s += b[Math.min(h4 - 1, y + r + 1) * w4 + x] - b[Math.max(0, y - r) * w4 + x]; }
    return c;
  }
  const quarter = (f) => { const o = new Float32Array(w4 * h4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) o[(y >> 2) * w4 + (x >> 2)] += f(y * W + x) / 16; return o; };
  const pick = (a, x, y) => { const u = (x + 0.5) / 4 - 0.5, v = Math.min(h4 - 1.001, Math.max(0, (y + 0.5) / 4 - 0.5)), i = Math.floor(u), j = v | 0, p = u - i, q = v - j, m = (i + w4) % w4, n = (i + 1) % w4, k = j * w4; return (a[k + m] * (1 - p) + a[k + n] * p) * (1 - q) + (a[k + w4 + m] * (1 - p) + a[k + w4 + n] * p) * q; };
  /* how wet each place was, 0 to about 1 */
  function rain(h, e) {
    const sea = quarter((i) => (h[i] < 0 ? 1 : 0)), top = quarter((i) => Math.max(0, h[i])), near = blur(sea, 4), far = blur(sea, 13), o = new Float32Array(w4 * h4);
    for (let y = 0; y < h4; y++) { const lat = 90 - (y + 0.5), a = Math.abs(lat), belt = Math.max(e.mild, bell(a, 0, 16), 0.74 * bell(a, 52, 21), e.polar * bell(a, 78, 18)), up = a < 30 ? 1 : -1;
      for (let x = 0; x < w4; x++) { const at = (g, k) => g[y * w4 + (x + k + w4) % w4], me = top[y * w4 + x]; let wall = 0; for (let k = 1; k < 7; k++) wall = Math.max(wall, at(top, up * k));
        o[y * w4 + x] = (belt * (0.38 + 0.95 * (0.35 * at(near, 0) + 0.65 * at(far, 0))) + 0.24 * bell(a, 26, 12) * (at(near, 5) - at(near, -5))) * e.wet - 0.34 * ss(600, 2400, wall - me); } }
    return o;
  }
  /* -> RGBA, north first: colour of the land (also under the sea, so shores have no blue edge), alpha = plant cover */
  function* steps(h, e, photo) {
    const px = new Uint8Array(W * H * 4); let seed = 7 + e.age; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    if (photo) {                                                       // today: a real satellite picture, with land colour spread over the water
      const wet = (i) => h[i] < 0 || photo[i * 4 + 2] > photo[i * 4] + 6, ch = [0, 1, 2].map((k) => quarter((i) => (wet(i) ? 0 : photo[i * 4 + k]))), n = quarter((i) => (wet(i) ? 0 : 1)), A = [...ch, n].map((a) => blur(a, 1)), B = [...ch, n].map((a) => blur(a, 8));
      yield;
      for (let y = 0, i = 0; y < H; y++) { if (y % 24 === 0) yield; for (let x = 0; x < W; x++, i++) { let c = [photo[i * 4], photo[i * 4 + 1], photo[i * 4 + 2]]; if (wet(i)) { const q = pick(A[3], x, y) > 0.04 ? A : B, m = pick(q[3], x, y); c = m > 0.002 ? [0, 1, 2].map((k) => pick(q[k], x, y) / m) : [150, 140, 110]; } px.set(c, i * 4); px[i * 4 + 3] = 255 * ss(-0.03, 0.16, (c[1] - c[0]) / (c[1] + 1)) * (1 - ss(120, 190, c[0])); } }
      return px;
    }
    const wet = rain(h, e); yield; const N = [8, 23, 61].map((P) => { const g = new Float32Array(P * 2 * (P + 1)); for (let i = 0; i < g.length; i++) g[i] = rnd() - 0.5; return [P, g]; });
    const noise = ([P, g], x, y) => { const u = x * P * 2 / W, v = y * P / H, i = u | 0, j = v | 0, a = ss(0, 1, u - i), b = ss(0, 1, v - j), n = P * 2, k = j * n; return (g[k + i] * (1 - a) + g[k + (i + 1) % n] * a) * (1 - b) + (g[k + n + i] * (1 - a) + g[k + n + (i + 1) % n] * a) * b; };
    for (let y = 0, i = 0; y < H; y++) { if (y % 16 === 0) yield; const la = 90 - (y + 0.5) / 4, s2 = Math.sin(la * Math.PI / 180) ** 2;
      for (let x = 0; x < W; x++, i++) {
        const v = Math.max(0, h[i]), n1 = noise(N[0], x, y), n2 = noise(N[1], x, y), n3 = noise(N[2], x, y), T = e.heat[0] - e.heat[1] * s2 - v * 0.006 + n2 * 3, m = pick(wet, x, y) + n1 * 0.16 + n2 * 0.14 + n3 * 0.12;
        const g1 = ss(0.12, 0.34, m), g2 = ss(0.26, 0.5, m), g3 = ss(0.5, 0.8, m), grow = ss(-7, 5, T) * e.veg, cold = 1 - ss(-6, 4, T), white = 1 - ss(-15, -11, T);
        for (let k = 0; k < 3; k++) { let c = e.sand[k] + (e.dry[k] - e.sand[k]) * g1; c += ((e.green[k] + (e.lush[k] - e.green[k]) * g3) - c) * g2 * grow; c += (e.cold[k] - c) * cold * 0.8; c *= 1 + n3 * 0.22 + n2 * 0.14; px[i * 4 + k] = Math.min(255, c + ([232, 239, 247][k] - c) * white); }
        px[i * 4 + 3] = 255 * g2 * grow * (1 - white);
      } }
    for (const [la, lo, r, c, k] of e.spots || []) for (let y = 0, i = 0; y < H; y++) { const a = 90 - (y + 0.5) / 4 - la; if (Math.abs(a) > r) { i += W; continue; } for (let x = 0; x < W; x++, i++) { const b = ((x + 0.5) / 4 - 180 - lo) * Math.cos(la * Math.PI / 180), f = k * (1 - ss(0.5, 1, Math.hypot(a, b) / r + noise(N[2], x, y) * 0.5)); if (f > 0) { for (let q = 0; q < 3; q++) px[i * 4 + q] += (c[q] - px[i * 4 + q]) * f; px[i * 4 + 3] *= 1 - f * 0.7; } } }
    return px;
  }
  const paint = (h, e, photo) => { const s = steps(h, e, photo); for (;;) { const r = s.next(); if (r.done) return r.value; } };
  /* the same work in small slices, so that the jump tunnel keeps moving */
  async function paintSoft(h, e, photo) { const s = steps(h, e, photo); for (;;) { const t = performance.now(); let r; do r = s.next(); while (!r.done && performance.now() - t < 7); if (r.done) return r.value; await new Promise((f) => setTimeout(f, 6)); } }
  /* the same picture with the sea on top, for the map display */
  function chart(h, px) { const o = new Uint8ClampedArray(px); for (let i = 0; i < h.length; i++) { o[i * 4 + 3] = 255; if (h[i] < 0) { const k = ss(0, 1, Math.min(1, -h[i] / 900)); o[i * 4] = 74 - 58 * k; o[i * 4 + 1] = 140 - 92 * k; o[i * 4 + 2] = 158 - 70 * k; } } return o; }
  window.ExploreEras = { list: LIST, get: (age) => LIST.find((e) => e.age === +age) || LIST[0], paint, paintSoft, chart, rain };
})();
