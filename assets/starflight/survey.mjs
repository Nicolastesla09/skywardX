// Optional observations. All facts come from catalogue classes and the bundled
// nebula descriptions. A sighting is a game action, never a new measurement.
const pairs=[
  ["Proxima Centauri","Sirius"],
  ["M42","NGC7293"],
  ["M1","M16"]
];
export function surveyLog(list,storage) {
  const recorded=new Set(), key="skyward_starflight_observations_v1";
  const known=new Map(list.map(b=>[b.id,b]));
  try {
    const saved=JSON.parse(storage.getItem(key));
    if(Array.isArray(saved)) for(const id of saved) if(known.has(id))recorded.add(id);
  } catch {}
  let progress=0,tracking=null;
  function cancel(){progress=0;tracking=null}
  function update(body,seconds,aligned,inRange) {
    if (!aligned||!inRange||recorded.has(body.id)||!known.has(body.id)) {cancel();return}
    if (body!==tracking) {cancel();tracking=body}
    progress+=seconds;
    if(progress<2)return;
    cancel();recorded.add(body.id);
    try {storage.setItem(key,JSON.stringify([...recorded]))} catch {}
    return body;
  }
  function next(body) {
    const pair=pairs.find(row=>row.includes(body.id));
    if(!pair)return;
    const other=pair.find(id=>id!==body.id);
    if(!recorded.has(other))return known.get(other);
  }
  return { recorded, cancel, update, next, fraction:()=>progress/2,
    completed:()=>pairs.filter(row=>row.every(id=>recorded.has(id))).length };
}

export function description(body,lang) {
  const t=(vi,en)=>lang==="vi"?vi:en;
  if(body.cloud)return body.cloud.text[lang];
  if(body.type==="earth")return t("Khí quyển tán xạ ánh sáng xanh. Nhìn dọc đường chân trời, lớp khí mỏng ấy hiện thành một viền sáng.",
    "The atmosphere scatters blue light. Viewed along the horizon, this thin layer forms a luminous rim.");
  if(body.type==="planet"){
    const info={
      Moon:t("Vệ tinh tự nhiên của Trái Đất, bề mặt phủ hố va chạm và biển dung nham cổ.","Earth's natural satellite, covered in impact craters and ancient basaltic maria."),
      Mars:t("Hành tinh đá có khí quyển CO₂ mỏng, bề mặt giàu oxit sắt và chỏm băng theo mùa.","A rocky planet with a thin CO₂ atmosphere, iron-oxide dust and seasonal polar caps."),
      Jupiter:t("Hành tinh khí khổng lồ lớn nhất Hệ Mặt Trời, nổi bật với các dải mây song song và Vết Đỏ Lớn.","The largest gas giant in the Solar System, marked by zonal cloud bands and the Great Red Spot."),
      Saturn:t("Hành tinh khí có hệ vành băng rộng và mảnh dựa trên dữ liệu quang phổ Cassini UVIS.","A gas giant encircled by wide, thin icy rings mapped from Cassini UVIS profiles."),
      // NASA Science planet pages (science.nasa.gov); Pluto: New Horizons.
      Mercury:t("Hành tinh nhỏ nhất và gần Mặt Trời nhất, gần như không có khí quyển nên ngày rất nóng, đêm rất lạnh.","The smallest planet and the closest to the Sun. With almost no atmosphere it swings from scorching days to freezing nights."),
      Venus:t("Khí quyển CO₂ rất dày và mây axit sulfuric giữ nhiệt, khiến đây là hành tinh nóng nhất, khoảng 465 °C.","A thick CO₂ atmosphere under sulfuric acid clouds traps heat and makes it the hottest planet, about 465 °C."),
      Uranus:t("Hành tinh băng khổng lồ có trục quay nghiêng khoảng 98°, gần như nằm lăn trên quỹ đạo.","An ice giant whose axis is tilted by about 98°, so it rolls along its orbit on its side."),
      Neptune:t("Hành tinh xa Mặt Trời nhất, một hành tinh băng khổng lồ màu xanh với những cơn gió mạnh nhất Hệ Mặt Trời.","The farthest planet from the Sun, a blue ice giant with the strongest winds in the Solar System."),
      Pluto:t("Hành tinh lùn ở vành đai Kuiper. Tàu New Horizons bay qua năm 2015 và thấy những đồng bằng băng nitơ.","A dwarf planet of the Kuiper belt. New Horizons flew past in 2015 and found plains of nitrogen ice."),
      Io:t("Vệ tinh của Sao Mộc, nơi núi lửa hoạt động mạnh nhất Hệ Mặt Trời.","A moon of Jupiter, the most volcanic body in the Solar System."),
      Europa:t("Vệ tinh của Sao Mộc, vỏ băng nứt nẻ phủ trên một đại dương.","A moon of Jupiter: a cracked shell of ice over an ocean."),
      Ganymede:t("Vệ tinh của Sao Mộc, lớn nhất Hệ Mặt Trời, có từ trường riêng.","A moon of Jupiter, the largest in the Solar System, with a magnetic field of its own."),
      Callisto:t("Vệ tinh của Sao Mộc, mặt băng và đá cổ dày đặc hố va chạm.","A moon of Jupiter with an ancient, heavily cratered face of ice and rock."),
      Titan:t("Vệ tinh của Sao Thổ, khí quyển nitơ dày đặc sương mù, có hồ methane. Mặt đất chỉ thấy được qua tia hồng ngoại và radar.","A moon of Saturn with a thick hazy air of nitrogen and lakes of methane. Its ground shows only in infrared and radar."),
      Enceladus:t("Vệ tinh băng của Sao Thổ, phun hơi nước từ gần cực nam.","An icy moon of Saturn that vents water from near its south pole."),
      Triton:t("Vệ tinh lớn của Sao Hải Vương, quay ngược. Voyager 2 bay qua năm 1989 và chỉ thấy một phần.","Neptune's large moon, orbiting backwards. Voyager 2 passed in 1989 and saw only part of it."),
      Charon:t("Vệ tinh lớn nhất của Sao Diêm Vương, to bằng nửa nó.","Pluto's largest moon, half its size."),
      Ceres:t("Hành tinh lùn lớn nhất vành đai tiểu hành tinh. Tàu Dawn khảo sát năm 2015 đến 2018.","The largest body of the asteroid belt, a dwarf planet. The Dawn spacecraft surveyed it in 2015 to 2018.")
    };
    return info[body.id]||t("Thiên thể thuộc Hệ Mặt Trời.","Solar System world.");
  }
  if(body.type==="sun")return t("Ngôi sao loại G2V của chúng ta, chứa hơn 99% khối lượng cả Hệ Mặt Trời.",
    "Our own G2V star, holding more than 99% of the mass of the whole Solar System.");
  if(body.type==="hole")return t("Hố đen khoảng 4 triệu lần khối lượng Mặt Trời ở tâm Ngân Hà. Kính Event Horizon công bố ảnh bóng của nó năm 2022.",
    "A black hole of about 4 million solar masses at the centre of the Milky Way. The Event Horizon Telescope showed its shadow in 2022.");
  if(body.type==="galaxy"||body.type==="cluster"||body.type==="edge"){
    const mly=(body.pos.length()/1e6).toLocaleString(lang==="vi"?"vi-VN":"en-US",{maximumFractionDigits:2});
    if(body.type==="galaxy")return (body.kind?.[lang]||t("Thiên hà","Galaxy"))+t(", cách Mặt Trời khoảng ",", about ")+mly+
      t(" triệu năm ánh sáng."," million light-years from the Sun.");
    if(body.type==="cluster")return t("Một đám hàng trăm đến hàng nghìn thiên hà giữ nhau bằng hấp dẫn, cách khoảng ",
      "Hundreds to thousands of galaxies held together by gravity, about ")+mly+t(" triệu năm ánh sáng."," million light-years away.");
    return t("Giới hạn của phần vũ trụ quan sát được, khoảng 46,5 tỉ năm ánh sáng. Đó là giới hạn tầm nhìn, không phải một bức tường.",
      "The limit of the observable universe, about 46.5 billion light-years. It is as far as we can see, not a wall.");
  }
  const label=body.spectrum;
  if(!label)return t("HYG chưa có loại quang phổ của sao này.","No spectral class in this catalogue.");
  const intro=t("Loại quang phổ ","Spectral class ")+label+". ";
  if(label.startsWith("M"))return intro+t("Bề mặt sao loại M nguội hơn Mặt Trời nên ánh sáng ngả đỏ.",
    "M stars have cooler surfaces than the Sun, giving their light a red tint.");
  if(label.startsWith("A"))return intro+t("Sao loại A nóng hơn Mặt Trời. Vạch hấp thụ hiđrô rất rõ trong quang phổ.",
    "Hotter than the Sun, A stars show prominent hydrogen absorption lines.");
  if(label.startsWith("K"))return intro+t("Màu cam cho thấy bề mặt nguội hơn Mặt Trời.","The orange hue indicates a cooler surface than the Sun.");
  return intro+t("Ký hiệu này lấy từ danh mục HYG.","This classification comes from HYG.");
}

export function comparison(id,lang) {
  const i=pairs.findIndex(row=>row.includes(id));
  return [
    {vi:"Cùng nhìn từ Trái Đất, Sirius xa hơn nhưng sáng hơn Proxima rất nhiều. Khoảng cách chỉ là một phần của câu chuyện.",
     en:"From Earth, Sirius is farther away yet much brighter than Proxima. Distance only tells part of the story."},
    {vi:"Hai giai đoạn của đời sao. Ở M42, sao đang hình thành. Ở NGC 7293, một ngôi sao đã rũ bỏ lớp khí bên ngoài.",
     en:"Two stages of stellar life. Stars form in M42. In NGC 7293 a dying star has shed its outer layers."},
    {vi:"M1 là tàn dư của vụ nổ sao. Ở M16, những vùng khí và bụi dày đặc đang sinh ra sao mới.",
     en:"M1 is debris from a stellar explosion. In M16, dense gas and dust are forming new stars."}
  ][i]?.[lang];
}
