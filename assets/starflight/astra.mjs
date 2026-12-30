import { description } from "./survey.mjs";
import { measure, span } from "./map.mjs";
const normalize=text=>text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]/g,"");

export function answer(question,ship,lang,last=null){
  const t=(vi,en)=>lang==="vi"?vi:en;
  const q=normalize(question);
  const aliases={earth:["trai dat","ve nha","home"],"Proxima Centauri":["proxima","can tinh"],Sirius:["thien lang"],
    M42:["orion","lap ho"],NGC7293:["helix","xoan oc"],M16:["eagle","dai bang"],M1:["crab","con cua"],
    M20:["trifid","ba thuy"],NGC3372:["carina","thuyen de"]};
  const target=ship.list.flatMap(b=>[b.id,...(aliases[b.id]||[])].map(key=>({b,key:normalize(key)})))
    .filter(({key})=>key.length>=2&&q.includes(key))
    .sort((a,b)=>b.key.length-a.key.length)[0]?.b;
  const nearest=ship.closest();
  const range=b=>measure(ship.position.distanceTo(b.pos),lang);
  const course=ship.course;
  if(!target && course && /baolau|khinao|bangio|howlong|when|arriv/.test(q)){
    return {body:course.target,text:t("Còn "+span(course.seconds-course.t,lang)+" nữa tới ",span(course.seconds-course.t,lang)+" to go to ")+course.target.name[lang]+"."};
  }
  if(!target && /odau|whereami|vitr[i]|nearest|gannhat/.test(q)){
    return {body:nearest,text:t("Mốc gần nhất là ","Nearest landmark: ")+nearest.name[lang]+" · "+range(nearest)+"."};
  }
  if(!target && /huongdan|cachlai|howtofly|controls/.test(q)){
    return {text:t("Dùng hai cần để đẩy và xoay. Phanh để dừng. Tự lái ngắt được chuyến đi nén ngắn. Chuyến đi thật hoặc dài chỉ dừng khi bạn bấm Phanh và xác nhận.",
      "Use the sticks to thrust and steer. Brake to stop. Steering ends a short compressed trip. A real or long voyage stops only when you press Brake and confirm.")};
  }
  const subject=target||last||ship.target;
  if(/baoxa|khoangcach|howfar|distance/.test(q)){
    return {body:subject,text:t("Từ tàu đến ","From the ship to ")+subject.name[lang]+" · "+range(subject)+"."};
  }
  if(target||/noithem|keve|lagi|tellme|thisobject|giday/.test(q)){
    return {body:subject,text:subject.name[lang]+". "+description(subject,lang)};
  }
  return {text:t("Tôi tra được vị trí, khoảng cách và thông tin danh mục. Thử “M42 cách bao xa?” hoặc “Tàu ở đâu?”.",
    "I can check position, distance and catalogue facts. Try “How far is M42?” or “Where am I?”")};
}

// One deliberate request at a time. No transcript storage or automatic navigation.
export function consolePanel(ship,lang,openMap,speak,silence){
  const $=id=>document.getElementById(id);
  const t=(vi,en)=>lang==="vi"?vi:en;
  const mic=window.SkyVoiceInput.create({stopSpeech:silence});
  let subject=null;
  $("askTitle").textContent=t("Hỏi ASTRA","Ask ASTRA");
  $("question").placeholder=t("M42 cách bao xa?","How far is M42?");
  $("question").setAttribute("aria-label",$("askTitle").textContent);
  $("submit").textContent=t("Hỏi","Ask");
  $("askMap").textContent=t("Xem trên bản đồ","Show on chart");
  $("privacy").textContent=t("Nhấn Nói để bật mic cho một câu. Trình duyệt hoặc điện thoại có thể gửi âm thanh tới dịch vụ nhận dạng của nhà cung cấp. SkywardX không lưu bản ghi.",
    "Tap Speak for one phrase. Your browser or phone may send audio to its speech service. SkywardX does not store the recording.");
  $("mic").hidden=$("privacy").hidden=!mic.available();
  function idle(){$("mic").textContent=t("Nói","Speak");$("mic").setAttribute("aria-pressed","false")}
  function reply(text){
    if(!text.trim())return;
    const result=answer(text,ship,lang,subject);
    subject=result.body||null;
    $("response").textContent=result.text;
    $("askMap").hidden=!subject;
    $("question").value="";
    speak(result.text);
  }
  $("askForm").onsubmit=e=>{e.preventDefault();mic.abort();idle();reply($("question").value)};
  $("mic").onclick=()=>{
    if(mic.listening()){mic.stop();return}
    $("askMap").hidden=true;
    $("response").textContent=t("Đang nghe…","Listening…");
    $("mic").textContent=t("Dừng","Stop");
    $("mic").setAttribute("aria-pressed","true");
    mic.start({lang});
  };
  $("askMap").onclick=()=>{$("settings").close();openMap(subject)};
  mic.on("final",({text})=>reply(text));
  mic.on("error",({code})=>{$("response").textContent=SkyVoiceInput.message(code,lang)});
  mic.on("end",idle);
  function end(){
    mic.abort();idle();silence();
    $("question").value="";$("response").textContent="";$("askMap").hidden=true;subject=null;
  }
  $("settings").addEventListener("close",end);
  $("askPanel").addEventListener("toggle",()=>{if(!$("askPanel").open)end()});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)end()});
  window.addEventListener("pagehide",end);
  idle();
}
