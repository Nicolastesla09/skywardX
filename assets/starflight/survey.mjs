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
      Saturn:t("Hành tinh khí có hệ vành băng rộng và mảnh dựa trên dữ liệu quang phổ Cassini UVIS.","A gas giant encircled by wide, thin icy rings mapped from Cassini UVIS profiles.")
    };
    return info[body.id]||t("Thiên thể thuộc Hệ Mặt Trời.","Solar System world.");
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
