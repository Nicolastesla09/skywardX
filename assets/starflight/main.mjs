import { fleet, passage } from "./mission.mjs";
import { Flight } from "./navigation.mjs";
import { places, settle } from "./places.mjs";
import { open as openJourney, marks, dayMark, KEY } from "./journey.mjs";
import { at as roadAt, along } from "./voyage.mjs";
import { observatory } from "./watch.mjs";
import { logbook, cleanJourney } from "./logbook.mjs";
import { syncer, api, has, place, DEVICE_KEY } from "./sync.mjs";
import { universe } from "./universe.mjs";
import { chaseRotation, chaseCameraRig, exterior } from "./exterior.mjs";
import { createPassage, PASSAGE_KEY } from "./passage.mjs";
import { cockpit } from "./cabin.mjs";
import { Pace } from "./pace.mjs";
import { roadPlaces, secondsTo, hasPassed, nextMark, pictures } from "./trip.mjs";
import { paintScreens, lightOf } from "./screens.mjs";
import { Leap } from "./jump-view.mjs";
import { leapCard } from "./leap.mjs";
import { consolePanel } from "./astra.mjs";
import { surveyLog, description, comparison } from "./survey.mjs";
import { controls } from "./controls.mjs";
import { chart, measure, span, clock, speed, date } from "./map.mjs";
import { orbitLink, readOrbitLink, previewOrbit } from "./orbit-link.mjs";
import { lowOrbit } from "./flyover.mjs";
const $=id=>document.getElementById(id);
const store=(key,val)=>{
  try { if(val==null)return localStorage.getItem(key);localStorage.setItem(key,val); } catch {}
};
const params=new URLSearchParams(location.search);
const fullMode=params.get("full")==="1";
const lang=(params.get("lang")||store("skyward_lang_v1")||SkyComfort.pickLang(navigator.languages))==="vi"?"vi":"en";
const t=(vi,en)=>lang==="vi"?vi:en;
document.documentElement.lang=lang;
const set=(id,vi,en)=>{$(id).textContent=t(vi,en)};
// Back goes where the visitor came from.
const fromLab=params.get("from")==="lab";
$("back").ariaLabel=fromLab?t("Về phòng thí nghiệm","Back to the lab"):fullMode?t("Về Hành trình","Back to Journey"):t("Về Bầu Trời","Back to Sky");
$("back").href=(fromLab?"./lab.html":fullMode?"./journey.html":"./index.html")+"?lang="+lang;
$("map").querySelector("span").textContent=t("Bản đồ","Chart");
set("logButton","Nhật ký","Log");
for(const [button,icon] of [["pace","pace"],["leap","jump"]]){
  $(button).insertAdjacentHTML("afterbegin",window.SkySymbols.svg(icon));
}
$("leap").querySelector("span").textContent=t("Bước nhảy","Jump");
$("translation").lastElementChild.textContent=t("Lực đẩy","Thrust");
$("rotation").lastElementChild.textContent=t("Hướng","Steer");
set("brake","Phanh","Brake");
$("cameras").setAttribute("aria-label",t("Góc nhìn","Camera"));
const camIcons={
  cabin:'<svg class="sky-symbol" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="M4 17 6 7a3 3 0 0 1 3-2h6a3 3 0 0 1 3 2l2 10H4Z"/><path class="symbol-accent" d="M7 14h10M12 8v3m-1.5-1.5h3"/></svg>',
  external:'<svg class="sky-symbol" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="m12 4 4 8-4 2-4-2 4-8Zm-4 8-3 4 3 1m8-5 3 4-3 1"/><path class="symbol-accent" d="M10 15l2 5 2-5"/></svg>',
  clear:'<svg class="sky-symbol" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"><path d="M4 9V5h4m8 0h4v4m0 6v4h-4M8 19H4v-4"/><path class="symbol-accent" d="m12 8 1.2 2.8L16 12l-2.8 1.2L12 16l-1.2-2.8L8 12l2.8-1.2Z"/></svg>',
};
const camLabels={cabin:t("Khoang lái","Cockpit"),external:t("Ngoài tàu","Chase"),clear:t("Toàn kính","Clear")};
for(const id of ["cabin","external","clear"]){
  $(id).innerHTML=camIcons[id]+"<span></span>";
  $(id).querySelector("span").textContent=camLabels[id];
}
set("settingsTitle","Khoang lái","Cockpit");
set("surface","Xuống Vịnh Hạ Long ↗","Explore Ha Long Bay ↗");
$("surface").href+="&lang="+lang+"&from=starflight";
set("accept","Xem bản đồ","Show map");
set("decline","Để sau","Later");
set("lang","English","Tiếng Việt");
// SKY-239: what is downloaded for use without a network
set("offline","Tải về dùng ngoại tuyến","Offline downloads");
$("offline").onclick=()=>{$("settings").close();window.SkyPacksUI?.open({lang})};
set("help","Cần trái tiến, lùi và trượt ngang. Cần phải xoay, ngẩng và chúi. Kéo kính để nhìn quanh. WASD di chuyển, phím mũi tên lái, Q/E lăn, R/F lên xuống, Space phanh, J mở bản đồ, C đổi góc nhìn. Lái tay ngắt chuyến đi nén ngắn. Chuyến đi thật và chuyến từ 10 phút trở lên chỉ dừng khi bạn bấm Phanh rồi xác nhận, và vẫn đi tiếp khi bạn đóng trang.",
  "Left stick moves forward, backward and sideways. Right stick steers. Drag glass to look. WASD move, arrows steer, Q/E roll, R/F lift, Space brake, J chart, C camera. Steering ends a short compressed trip. A real voyage, or one of 10 minutes or more, stops only when you press Brake and confirm, and goes on while the page is closed.");
set("sources","Mặt Trời ở gốc tọa độ. Vị trí Mặt Trăng và hành tinh tính bằng Astronomy Engine cho lúc này; sao và thiên hà theo danh mục. Thời gian bay tính cả lúc tăng tốc và giảm tốc ở 1 g theo thuyết tương đối hẹp, bỏ qua giãn nở vũ trụ nên chuyến đi thật dừng ở 4 triệu năm ánh sáng. Động cơ làm được việc đó, các con tàu và bước nhảy là hư cấu. ★ là tàu nhỏ nhất đủ tầm để nhảy hoặc đi nén. Xa Mặt Trời, vị trí các sao là số đo của Gaia DR3 (ESA); Dải Ngân Hà và các sao ngoài tầm đo là mô hình. Như ảnh phơi sáng lâu, khoảng sáng tối giữa các sao được nén lại: sao sáng hơn vẫn luôn hiện sáng hơn. Ở góc nhìn Ngoài tàu, chế độ Điện ảnh thêm bụi, đá, sao chổi và hành tinh bay ngang minh họa để cảm nhận tốc độ (không đổi vị trí tàu hay bản lưu); chọn Thực tế để tắt mọi vật minh họa.",
  "The Sun is at the origin. The Moon and planets are placed for the present moment by Astronomy Engine; stars and galaxies follow their catalogues. Flight times include speeding up and braking at 1 g under special relativity and leave out the expansion of space, so the real voyage stops at 4 million light-years. The engine that could do this, the ships and the jump are fiction. ★ marks the smallest ship able to jump or compress that far. Far from the Sun the places of the stars are measurements by ESA's Gaia (DR3); the Milky Way and the stars beyond their reach are a model. As on a long exposure, the range of star brightness is compressed: a brighter star always looks brighter. In Chase view, Cinematic mode adds illustrative dust, rocks, comets, and passing planets to show motion (without changing ship state or save); pick Realistic to turn them off.");
for(const b of document.querySelectorAll(".close")){
  b.ariaLabel=t("Đóng","Close");b.onclick=()=>b.closest("dialog").close();
}
async function boot(){
  // SKY-198: load Akasha living-hull / inspection / Point Nemo extras only under ?full=1.
  const living = fullMode ? await import("./living.mjs") : null;
  const mantle = living ? living.mantle : () => ({ gap: 0, scar: 0, reserve: 1, memory: 0, trait: "none" });
  const heal = living ? living.heal : () => {};
  const transit = living ? living.transit : () => {};
  const condition = living ? living.condition : () => ({ phase: "whole", integrity: 100, reserve: 100 });
  const list=places({stars:SkyNearStarsHYG,clouds:NebulaList.LIST,map:SkyCosmicMap,galaxies:window.SkyGalaxyData,astronomy:Astronomy}), ship=new Flight(list);
  const storage={getItem:key=>store(key),setItem:(key,value)=>localStorage.setItem(key,value)};
  // How far the saved road had come when the page last wrote it, to say what happened since.
  function lastSeen(){
    try{
      const data=JSON.parse(store(KEY));
      if(!data.course)return null;
      const probe=new Flight(list);
      probe.unpack(data);probe.resume(data.updated);
      return probe.course?{when:data.updated,x:probe.course.state.x,course:probe.course}:null;
    }catch{return null}
  }
  const shared=readOrbitLink(params);
  settle(list,shared?.ms ?? Date.now());
  ship.craft=fleet[2];
  const prefs={gain:1, alternate:false, left:store("skyward_pilot_left")==="1"};
  let scanning=false, port=null;
  const low=matchMedia("(pointer:coarse)").matches||navigator.hardwareConcurrency<=4;
  const calm=matchMedia("(prefers-reduced-motion: reduce)");
  const view=await universe($("space"),ship,low,error=>{
    console.warn(error);if(!shared)say(t("Không tải được mây khí. Bạn vẫn có thể lái.","Cloud unavailable. Flight controls remain active."));
  });
  const {r,cam}=view.film;
  // SKY-240: low orbit over real ground. It touches neither the flight nor the save.
  const orbit=view.low=lowOrbit({view,ship,list,lang,t,store,calm,shared,warn:error=>console.warn(error)});
  if(params.get("debug")==="1")window.__orbit=orbit;
  if(shared)return previewOrbit({shared,view,orbit,ship,list,lang,t});
  const journey=openJourney(storage,list);
  const log=surveyLog(list,{getItem:key=>store(key),setItem:(key,value)=>store(key,value)});
  const shareBase=window.SkyShareLink?.siteBase(window);
  set("shareOrbit","Chia sẻ","Share");
  const orbitLook=new THREE.Quaternion();
  $("shareOrbit").onclick=async()=>{
    const p=orbit.pose;
    if(!orbit.down||!p||!shareBase)return;
    const url=orbitLink(shareBase,orbit.state.body,p.angle,orbitLook.toArray(),p.ms);
    if(navigator.share){
      try{await navigator.share({url});return}
      catch(error){if(error.name==="AbortError")return}
    }
    try{await navigator.clipboard.writeText(url);say(t("Đã chép liên kết.","Link copied."))}
    catch{window.prompt(t("Sao chép liên kết","Copy link"),url)}
  };
  const jump=new Leap(), cabin=cockpit(), look=new THREE.Quaternion();
  const scenery=createPassage({list,calm,seed:Number(params.get("seed"))||254});
  scenery.setMode(store(PASSAGE_KEY)==="realistic"?"realistic":"cinematic");
  if(params.get("debug")==="1")window.__passage=scenery.debug;
  function passageButton(){
    const cin=scenery.mode==="cinematic";
    set("passageMode",cin?"Ngoài tàu: Điện ảnh":"Ngoài tàu: Thực tế",cin?"Chase view: Cinematic":"Chase view: Realistic");
    $("passageMode").setAttribute("aria-pressed",String(cin));
    set("passageInfo",
      cin?"Bụi, đá, sao chổi và hành tinh bay ngang là minh họa theo hướng bay thật để cảm nhận tốc độ. Không ảnh hưởng hành trình hay bản lưu."
         :"Đã tắt mọi vật minh họa. Chỉ vẽ tàu và bầu trời theo dữ liệu.",
      cin?"Dust, rocks, comets, and passing planets illustrate true motion cues. They do not change the voyage or save."
         :"Illustrative passage objects are off. Showing only the ship and data-driven sky.");
  }
  $("passageMode").onclick=()=>{
    const next=scenery.mode==="cinematic"?"realistic":"cinematic";
    scenery.setMode(next);store(PASSAGE_KEY,next);passageButton();
  };
  passageButton();
  const voice=new ExploreCopilot.Voice(), sound=new ExploreSound();
  let time=0, closeAt=0, suggestion=null, nextOffer=1.5, spoken=false, folded=false;
  let pending=null, arrival=null;
  const chase=chaseRotation(), autoCam=chaseCameraRig(), autoQuat=new THREE.Quaternion(), autoEuler=new THREE.Euler(0,0,0,"YXZ");
  const views=["cabin","external","clear"];
  if(params.get("debug")==="1"){
    let lastAutoState={name:"tail",yaw:0,pitch:0,distMult:1,weight:1,cooldown:0};
    window.__passage.setCameraAngle=name=>autoCam.force(name);
    window.__passage.setDragging=flag=>autoCam.setDragging(flag);
    Object.defineProperty(window.__passage,"autoCam",{get:()=>({...lastAutoState}),enumerable:true});
    window.__passage.__setAutoState=s=>{lastAutoState=s};
  }
  let camDragging=false, camDragStart=null;
  r.domElement.addEventListener("pointerdown",e=>{camDragStart={x:e.clientX,y:e.clientY}});
  r.domElement.addEventListener("pointermove",e=>{
    if(camDragStart && !camDragging && Math.hypot(e.clientX-camDragStart.x,e.clientY-camDragStart.y)>5){
      camDragging=true;autoCam.setDragging(true);
    }
  });
  const endCamDrag=()=>{camDragStart=null;if(camDragging){camDragging=false;autoCam.setDragging(false)}};
  r.domElement.addEventListener("pointerup",endCamDrag);
  r.domElement.addEventListener("pointercancel",endCamDrag);
  r.domElement.addEventListener("lostpointercapture",endCamDrag);
  const models=new Map(),pendingModels=new Map();
  const shells=Object.fromEntries(fleet.map(v=>[v.id,mantle()]));
  const current=()=>shells[ship.craft.id];
  const inspector = fullMode ? (await import("./inspection.mjs")).inspection(ship,current,t) : { panel: { open: false }, show() {}, read() {} };
  if (!fullMode) {
    $("shellButton").hidden = true;
    $("relaunch").hidden = true;
    $("surface").hidden = true;
    $("nemo").hidden = true;
    $("tissue").hidden = true;
  }
  let pulse=0;
  const cat=globalThis.SkyFleetCatalog;
  let activeMatId=cat?cat.loadSavedMaterial("akasha"):"akasha";
  function getModel(id){
    if(models.has(id)){
      const mod=models.get(id);
      if(mod && mod.setMaterial)mod.setMaterial(activeMatId);
      return Promise.resolve(mod);
    }
    if(!pendingModels.has(id)){
      pendingModels.set(id,exterior(id,activeMatId).then(model=>{
        models.set(id,model);return model;
      }).finally(()=>pendingModels.delete(id)));
    }
    return pendingModels.get(id);
  }
  function renderShipAndMatPickers(){
    const fp=$("fleet-pick"), mp=$("mat-pick");
    if(fp){
      fp.replaceChildren(...fleet.map(v=>{
        const b=document.createElement("button");
        b.type="button"; b.style.flex="1"; b.style.padding="0 8px"; b.textContent=v.name;
        b.setAttribute("aria-pressed",String(ship.craft.id===v.id));
        b.onclick=()=>{
          ship.craft=v;
          if(viewpoint==="external")switchView("external");
          renderShipAndMatPickers(); options(); save();
        };
        return b;
      }));
    }
    if(mp && cat){
      mp.replaceChildren(...cat.MATERIALS.map(m=>{
        const b=document.createElement("button");
        b.type="button"; b.style.flex="1"; b.style.minWidth="64px"; b.style.padding="0 6px"; b.style.fontSize="12px";
        b.textContent=m.short[lang==="en"?"en":"vi"];
        b.setAttribute("aria-pressed",String(activeMatId===m.id));
        b.onclick=()=>{
          activeMatId=cat.saveMaterial(m.id);
          models.forEach(mod=>{if(mod && mod.setMaterial)mod.setMaterial(activeMatId);});
          renderShipAndMatPickers();
        };
        return b;
      }));
    }
  }
  renderShipAndMatPickers();
  const CAMERA_KEY="skyward_voyage_camera";
  const rawCam=store(CAMERA_KEY);
  const savedView=views.includes(rawCam)?rawCam:"cabin";
  const compactCamera=()=>matchMedia("(max-width: 639.98px), (max-height: 499.98px)").matches;
  const cameraMenuOpen=()=>$("cameras").classList.contains("open");
  function setCameraMenu(open,returnFocus=false){
    const isOpen=Boolean(open&&compactCamera());
    $("cameras").classList.toggle("open",isOpen);
    $("cameraPick").setAttribute("aria-expanded",String(isOpen));
    if(!isOpen&&returnFocus&&compactCamera())$("cameraPick").focus({preventScroll:true});
  }
  $("cameraPick").onclick=()=>setCameraMenu(!cameraMenuOpen());
  document.addEventListener("pointerdown",e=>{
    if(cameraMenuOpen()&&!$("cameras").contains(e.target))setCameraMenu(false);
  },{capture:true});
  addEventListener("keydown",e=>{
    if(e.code==="Escape"&&cameraMenuOpen()){
      e.preventDefault();e.stopImmediatePropagation();setCameraMenu(false,true);
    }
  },{capture:true});
  window.addEventListener("resize",()=>{if(!compactCamera()&&cameraMenuOpen())setCameraMenu(false)});
  let viewpoint="cabin", reveal=0;
  const cameraMode=()=>viewpoint==="external"&&!models.get(ship.craft.id)?.draw?"cabin":viewpoint;
  function switchView(next,{remember=true}={}){
    if(!views.includes(next))return;
    viewpoint=next;
    chase.reset();
    const id=ship.craft.id;
    if(next==="external"){
      reveal=calm.matches?0:4.2;
      if(models.get(id)?.draw){
        if(remember)store(CAMERA_KEY,"external");
      }else{
        getModel(id).then(()=>{
          if(remember&&viewpoint==="external"&&ship.craft.id===id)store(CAMERA_KEY,"external");
        }).catch(()=>{
          if(viewpoint==="external" && ship.craft.id===id){
            viewpoint="cabin";
            if(remember)store(CAMERA_KEY,"cabin");
            say(t("Không tải được mẫu tàu. Bạn vẫn có thể lái trong khoang.","Ship model unavailable. Cockpit controls remain active."));
          }
        }).finally(options);
      }
    }else if(remember){
      store(CAMERA_KEY,next);
    }
    options();
  }
  const modal=()=>$("atlas").open||$("settings").open||$("voyageLog").open||$("leave").open||$("leapCard").open||$("choose").open||inspector.panel.open;
  // Under way on the wall clock: a real voyage, or a compressed one of ten minutes or more.
  const long=()=>!!ship.course?.wall;
  function silence(){voice.stop();sound.duck(false);spoken=false}
  function dismiss(){
    silence();$("radio").hidden=true;suggestion=null;
  }
  function narrate(){
    if(!voice.on || !sound.on || $("radio").hidden || modal())return;
    spoken=voice.say($("words").textContent,lang,false,()=>sound.duck(false));
    if(spoken)sound.duck(true);
  }
  function say(text,choice=null){
    silence();$("words").textContent=text;$("radio").hidden=false;
    $("answers").hidden=!choice;suggestion=choice;
    closeAt=time+Math.max(choice?13:6,text.split(" ").length*.37);spoken=false;narrate();
  }
  function wake(){
    sound.wake();
    if(!spoken)narrate();
  }
  function announce(b) {
    nextOffer=time+21;
    if(!voice.on)return;
    if(intro&&b.id==="Moon"){
      say(t("Đã tới Mặt Trăng. Chọn Quỹ đạo thấp để xem miệng hố từ độ cao 100 km.",
        "At the Moon. Choose Low orbit to see a crater from 100 km up."));
      return;
    }
    const info=b.type==="earth"?t("Đã về nhà.","Welcome home."):description(b,lang);
    say(b.name[lang]+". "+info);
  }
  function stopScan() {
    scanning=false;
    log.cancel();
  }
  function survey(dt) {
    const b=ship.target, visited=log.recorded.has(b.id);
    const scan=$("scan");
    scan.hidden=!!ship.course||jump.on;
    if(scan.hidden){stopScan();return}
    if(scanning){
      const range=ship.position.distanceTo(b.pos)/b.unit;
      const aligned=aim.z<-.995;
      if(!aligned||range>6){
        stopScan();
        say(range>6?t("Hãy bay gần mốc hơn.","Move closer to the target."):t("Đưa mốc vào tâm kính rồi quét lại.","Centre the target and scan again."));
      } else if(log.update(b,dt,aligned,true)){
        stopScan();nextOffer=time+60;
        const next=log.next(b);
        const result=next?t("Đã ghi nhận. So sánh với ","Logged. Compare with ")+next.name[lang]+"?":
            comparison(b.id,lang)||description(b,lang);
        say(result,next);
      }
    }
    const text=scanning?Math.floor(100*log.fraction())+"%":visited?t("Đã quét","Logged"):t("Quét","Scan");
    if(scan.textContent!==text) scan.textContent=text;
    scan.setAttribute("aria-pressed",String(scanning));
  }
  $("scan").onclick=()=>{
    if(log.recorded.has(ship.target.id)){say(description(ship.target,lang));return}
    dismiss();
    if(scanning)stopScan();else scanning=true;
  };
  function journal(){
    $("logTitle").textContent=t("Quan sát","Observations")+" · "+log.recorded.size+t(" nơi · "," places · ")+log.completed()+t("/3 cặp","/3 pairs");
    const rows=list.filter(b=>log.recorded.has(b.id)).map(b=>{
      const row=document.createElement("p"),title=document.createElement("b");
      title.textContent=b.name[lang];
      row.append(title," · "+description(b,lang));
      const compare=log.next(b);
      if(compare){
        const btn=document.createElement("button");
        btn.textContent=t("So sánh với ","Compare with ")+compare.name[lang];
        btn.onclick=()=>{$("settings").close();openMap(compare)};
        row.append(btn);
      }else if(comparison(b.id,lang))row.append(" "+comparison(b.id,lang));
      return row;
    });
    $("records").replaceChildren(...rows);
    if(!rows.length)set("records","Đưa mốc vào tâm kính và bấm Quét. Thử Proxima và Sirius, M42 và NGC 7293, M1 và M16.",
      "Centre your target and scan. Try Proxima and Sirius, M42 and NGC 7293, M1 and M16.");
  }
  function companion(){
    if((time>closeAt||orbit.on&&suggestion)&&!$("radio").hidden)dismiss();
    if(scanning || !voice.on || time<nextOffer || jump.on || ship.course || orbit.on || watching() || !$("radio").hidden)return;
    const choices=["Proxima Centauri","M42","Sirius","NGC7293","M1","M16","M20","NGC3372"];
    const id=choices.find(key=>!ship.visited.has(key));
    const next=list.find(b=>b.id===id);
    nextOffer=time+75;
    if(!next)return;
    const proposal=next.cloud?t("Tôi có thể đánh dấu vùng khí của ","Shall I mark the gas around "):
      t("Bạn muốn xem đường tới ","Would you like a course to ");
    say(proposal+next.name[lang]+"?",next);
  }
  // One question before a long voyage is given up, whatever asks for it.
  let onLeave=null, asked=false;
  function confirm(words,then){
    $("leaveTitle").textContent=words.title;$("leaveText").textContent=words.text;
    $("leaveNo").textContent=words.keep;$("leaveYes").textContent=words.leave;
    onLeave=then;asked=!!words.voyage;
    input.reset();$("leave").showModal();$("leaveNo").focus();
  }
  $("leaveNo").onclick=()=>$("leave").close();
  $("leaveYes").onclick=()=>{const then=onLeave;$("leave").close();then?.()};
  $("leave").addEventListener("close",()=>{onLeave=null;asked=false});
  function leaving(then){
    if(!long())return then();
    const c=ship.course;
    confirm({voyage:true,title:t("Dừng chuyến đi?","Give up this voyage?"),
      text:t("Còn "+span(c.seconds-c.t,lang)+" nữa tới "+c.target.name.vi+". Dừng thì tàu đứng lại ở đây, muốn đi tiếp phải đặt đường mới.",
        span(c.seconds-c.t,lang)+" still to go to "+c.target.name.en+". If you stop, the ship stays here and needs a new course."),
      keep:t("Đi tiếp","Keep going"),leave:t("Dừng chuyến","Stop the voyage")},then);
  }
  function depart(target,mode,craft,seconds){
    if(watching())return;
    if((mode==="fly"||mode==="jump")&&!passage(ship.position.distanceTo(target.pos),craft).allowed)return;
    dismiss();input.reset();wake();
    nextOffer=time+25;
    if(mode==="track"){
      if(!long())ship.stop();
      ship.target=target;persist();return;
    }
    const run=()=>{
      $("away").hidden=true;
      orbit.end();
      if(ship.craft!==craft){
        ship.craft=craft;
        switchView(viewpoint);
      }
      if(mode==="sail"||mode==="fly"){
        try{ship.sail(target,{mode:mode==="sail"?"real":"cruise",seconds,now:Date.now()})}
        catch(e){
          if(!(e instanceof RangeError))throw e;
          say(t("Xa quá, không tính được chuyến đi thật.","Too far for a real voyage."));return;
        }
        folded=!ship.course.wall;
        persist();hud();return;
      }
      charge(target);
    };
    // A jump to where the voyage already goes only skips the rest of the road: nothing more to ask.
    if(mode==="jump"&&ship.course?.target===target)run();else leaving(run);
  }
  /* SKY-245: the jump. The ship turns to the goal while it charges and is moved only once the old sky is out of
     sight; until then it can be stopped, and everything is as it was. */
  const turning={q:new THREE.Quaternion(),base:new THREE.Quaternion(),w:0}, heading=new THREE.Vector3(), facing=new THREE.Matrix4(), none=new THREE.Vector3(), upward=new THREE.Vector3(0,1,0);
  let boosted=false;
  function charge(target){
    setCameraMenu(false);
    pending=target;toward=null;input.reset();observer.leave();pace.stop();
    ship.to(target,heading);
    turning.q.setFromRotationMatrix(facing.lookAt(none,heading,upward));turning.base.copy(ship.orientation);turning.w=0;
    // While it charges the engines' own note rises with it (and falls if it is stopped); the sweep is the jump.
    jump.start(calm.matches);sound.beep(180,240,.05,.2,"triangle");navigator.vibrate?.(30);
    document.body.classList.add("jumping");
    hud();$("brake").focus({preventScroll:true});
  }
  function jumpOver(){
    document.body.classList.remove("jumping");
    hud();$("leap").focus({preventScroll:true});
  }
  // The turn toward the goal, on top of whatever holds the ship.
  function turn(dt){
    if(jump.charging)turning.w=Math.min(1,turning.w+dt/1.4);
    else if(!jump.on&&turning.w>0)turning.w=Math.max(0,turning.w-dt/.9);
    else return;
    if(!ship.course)ship.orientation.copy(turning.base);
    ship.orientation.slerp(turning.q,turning.w*turning.w*(3-2*turning.w));
  }
  const leaps=leapCard(ship,lang,{jump:place=>depart(place,"jump",ship.craft),anywhere:place=>openMap(place)});
  function offerJump(){
    if(jump.on||modal()||watching()||port||document.body.classList.contains("launching")||document.querySelector("dialog[open]"))return;
    input.reset();stopScan();dismiss();wake();observer.leave();settle(list,Date.now());
    sound.click();leaps.show();
  }
  $("leap").onclick=offerJump;
  // With ?debug=1 the jump can be walked through a tenth of a second at a time (pictures and tests).
  let queued=null;
  if(params.get("debug")==="1")window.__deck=cabin;
  if(params.get("debug")==="1")window.__leap={
    hold(){queued=0},tick(seconds=.1){queued=(queued||0)+seconds},release(){queued=null},
    get at(){return {stage:jump.stage,t:jump.t,u:jump.u,queued}}
  };
  function jumpTime(elapsed){
    if(queued===null)return Math.min(.25,Math.max(0,elapsed));
    const step=Math.min(.1,queued);queued-=step;return step;
  }
  function jumped(target){
    // The place jumped to, not whatever happens to be nearest there (a moon beside its planet).
    book.add("jump",{id:target.id,vi:target.name.vi,en:target.name.en});
    announce(target);
  }
  const show=chart(ship,lang,depart,{pace:()=>factor});
  function openMap(choice){
    if(jump.on||modal()||watching())return;
    setCameraMenu(false);
    input.reset();stopScan();dismiss();settle(list,Date.now());show(choice);
  }
  $("accept").onclick=()=>openMap(suggestion);
  $("decline").onclick=()=>{dismiss();nextOffer=time+120};
  function brake(){
    input.reset();
    if(observer.on)return;
    if(jump.on){
      // While it charges the jump is called off; after that it can only be hurried.
      if(jump.charging){jump.stop();pending=null;sound.click();navigator.vibrate?.(0);say(t("Đã dừng nạp. Tàu không nhảy.","Charge stopped. The ship did not jump."));jumpOver()}
      else jump.skip();
      return;
    }
    if(watching())return;
    leaving(()=>{ship.stop();sound.click();persist();hud()});
  }
  $("brake").onclick=()=>{observer.leave();brake()};
  addEventListener("keydown",e=>{
    if(jump.on&&(e.code==="Escape"||(e.code==="Space"&&!e.target.matches("button")))){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)brake()}
  },{capture:true});
  $("map").onclick=()=>openMap();
  // A picture of what is outside is taken right after the next frame is drawn.
  let shoot=null;
  const snapshot=()=>new Promise((done,fail)=>{
    shoot={done,fail};
    setTimeout(()=>fail(Error("No frame")),15000);
  });
  const book=logbook({lang,list,journey,save:()=>persist(),snapshot,confirm,here:()=>ship.closest(),
    replace(write){
      window.removeEventListener("pagehide",save);
      write();location.reload();
    }});
  $("logButton").onclick=()=>{
    if(jump.on||modal())return;
    setCameraMenu(false);
    input.reset();stopScan();dismiss();$("away").hidden=true;book.show();
  };
  function settings(){
    if(jump.on||modal())return;
    setCameraMenu(false);
    input.reset();stopScan();dismiss();journal();
    // Both lie under us only near Earth; a long voyage can also be given up from here.
    const earth=list.find(p=>p.id==="earth"), near=ship.position.distanceTo(earth.pos)<=earth.unit*30;
    $("surface").hidden=!fullMode||!near;
    $("relaunch").hidden=!fullMode||!(near||long())||watching();
    $("settings").showModal();
  }
  $("options").onclick=settings;
  consolePanel(ship,lang,openMap,text=>{
    silence();
    if(voice.on && sound.on && voice.say(text,lang,false,()=>sound.duck(false)))sound.duck(true);
  },silence);
  function options(){
    document.body.classList.toggle("left-handed",prefs.left);
    set("hand",prefs.left?"Tay trái":"Tay phải",prefs.left?"Left hand":"Right hand");
    set("sensitivity","Độ nhạy ×"+prefs.gain,"Sensitivity ×"+prefs.gain);
    set("axes",prefs.alternate?"Nâng và lăn":"Tiến và trượt",prefs.alternate?"Lift and roll":"Thrust and slide");
    set("tilt",input.tilt.on?"Nghiêng bật":"Nghiêng tắt",input.tilt.on?"Tilt on":"Tilt off");
    $("translation").lastElementChild.textContent=prefs.alternate?t("Nâng · Lăn","Lift · Roll"):t("Lực đẩy","Thrust");
    for(const [key,on] of [["tilt",input.tilt.on],["hand",prefs.left],["axes",prefs.alternate]])$(key).setAttribute("aria-pressed",on);
    set("sound",sound.on?"Âm thanh bật":"Đã tắt tiếng",sound.on?"Audio on":"Muted");
    set("companion",voice.on?"ASTRA bật":"ASTRA tắt",voice.on?"ASTRA on":"ASTRA off");
    const shownView=cameraMode();
    const loadingExternal=viewpoint==="external"&&!models.get(ship.craft.id)?.draw&&pendingModels.has(ship.craft.id);
    for(const id of views)$(id).setAttribute("aria-pressed",String(shownView===id));
    $("external").setAttribute("aria-busy",String(pendingModels.has(ship.craft.id)));
    const pick=$("cameraPick");
    pick.setAttribute("aria-busy",String(loadingExternal));
    pick.setAttribute("aria-label",t("Góc nhìn: ","Camera: ")+camLabels[shownView]+(loadingExternal?t(" (đang tải Ngoài tàu)"," (loading Chase)"):""));
    pick.innerHTML=camIcons[shownView]+'<span></span><span class="cam-caret" aria-hidden="true">▾</span>';
    pick.querySelector("span").textContent=loadingExternal?t("Đang tải…","Loading…"):camLabels[shownView];
    $("space").dataset.view=shownView;
    document.body.dataset.view=shownView;
    for(const [key,on] of [["sound",sound.on],["companion",voice.on]])$(key).setAttribute("aria-pressed",on);
  }
  $("sound").onclick=()=>{silence();sound.set(!sound.on);options()};
  $("companion").onclick=()=>{silence();voice.set(!voice.on);nextOffer=time+.5;options()};
  for(const id of views)$(id).onclick=()=>{
    setCameraMenu(false,true);
    switchView(id);
  };
  $("shellButton").onclick=async()=>{
    const button=$("shellButton");
    button.disabled=true;
    button.setAttribute("aria-busy","true");
    const id=ship.craft.id;
    try{
      await getModel(id);
      if(!$("settings").open||ship.craft.id!==id)return;
      $("settings").close();dismiss();input.reset();
      inspector.show();
    }catch{
      if($("settings").open){
        $("settings").close();
        say(t("Không tải được vỏ tàu. Hãy thử lại.","Shell unavailable. Try again."));
      }
    }finally{button.disabled=false;button.removeAttribute("aria-busy")}
  };
  if (fullMode && inspector.panel.addEventListener) {
    inspector.panel.addEventListener("close",()=>{input.reset();save();$("options").focus({preventScroll:true})});
  }
  $("lang").onclick=()=>{
    const next=t("en","vi");
    store("skyward_lang_v1",next);
    params.set("lang",next);save();location.replace("?"+params);
  };
  const input=controls(()=>!document.body.classList.contains("launching")&&!modal()&&!jump.on&&!observer.on,wake,look,brake,()=>openMap(),settings,prefs,
    ()=>switchView(views[(views.indexOf(viewpoint)+1)%views.length]),shift,offerJump,e=>under(e),pressKey);
  $("hand").onclick=()=>{
    prefs.left=!prefs.left;store("skyward_pilot_left",prefs.left?"1":"0");options();
  };
  $("axes").onclick=()=>{prefs.alternate=!prefs.alternate;options()};
  $("sensitivity").onclick=()=>{prefs.gain=prefs.gain===1?1.5:prefs.gain===1.5 ? .55 : 1;options()};
  $("tilt").onclick=async()=>{
    if(input.tilt.on)input.tilt.stop();
    else if(!(await input.tilt.start())){
      input.tilt.stop();set("tilt","Không có cảm biến","Tilt unavailable");return;
    }
    options();
  };
  $("settings").addEventListener("close",input.reset);
  $("toCrater").onclick=()=>{
    if(!orbit.down||orbit.climbing||orbit.state.body!=="Moon")return;
    input.reset();toward=null;dismiss();
    orbit.toCrater(cam.fov);
  };
  options();
  document.addEventListener("pointerdown",wake,{capture:true});
  window.addEventListener("resize",view.resize);
  document.addEventListener("visibilitychange",()=>{
    sound.hush(document.hidden);if(document.hidden){silence();stopScan()}
  });
  // The turn of the head, in the ship's frame, that brings the goal (or the way back) to the middle of the glass.
  const sight=new THREE.Vector3(), unturn=new THREE.Quaternion(), head=new THREE.Euler(0,0,0,"YXZ"), turned=new THREE.Quaternion();
  function direction(kind,out){
    const c=ship.course;
    if(!c){out[0]=out[1]=0;return out}
    ship.to(kind==="goal"?c.target:c.origin,sight).normalize().applyQuaternion(unturn.copy(ship.orientation).invert());
    out[0]=Math.atan2(-sight.x,-sight.z);out[1]=Math.asin(Math.max(-1,Math.min(1,sight.y)));
    return out;
  }
  const angles=[0,0];
  // Fast enough, seen as the eye would, that the sky gathers at one end and the other is nearly black.
  const swift=()=>{const c=ship.course;return !!c&&c.mode==="real"&&view.view==="true"&&c.state.beta>.3};
  const observer=observatory({canvas:r.domElement,film:view.film,resize:view.resize,low,calm,t,store,
    idle:params.get("debug")==="1"&&+params.get("idle")||300,
    underWay:()=>!!ship.course||orbit.down,
    // Never over a dialog, the port, a jump, or a notice about who holds the voyage.
    busy:()=>!!port||jump.on||modal()||watching()||!$("stale").hidden||!$("away").hidden||!!document.querySelector("dialog[open]"),
    aim:(kind,out)=>orbit.on?orbit.aim(kind,out,cam.fov):direction(kind,out),swift,cameraMode:()=>cameraMode(),
    line(){
      if(orbit.on)return orbit.line();
      const c=ship.course;
      if(!c)return "";
      return c.target.name[lang]+" · "+t("còn ","")+span(Math.max(0,c.seconds-c.t),lang)+t(""," to go")+" · "+speed(c.state.beta,lang)+" · "+nextEvent(c);
    },
    changed(){setCameraMenu(false);toward=null;input.reset();dismiss();stopScan();if(ship.course){viewButtons();hudAt=-1}},
  });
  if(params.get("debug")==="1")window.__watch={
    get on(){return observer.on},get fps(){return observer.fps},
    // where the goal stands in the picture: -1 to 1 each way, null behind the camera
    goal(){
      const c=ship.course;
      if(!c)return null;
      ship.to(c.target,sight).normalize().applyQuaternion(unturn.copy(cam.quaternion).invert());
      const half=Math.tan(cam.fov*Math.PI/360);
      return sight.z<0?[sight.x/-sight.z/(half*cam.aspect),sight.y/-sight.z/half]:null;
    },
  };
  const SHELLS="skyward_voyage_shells";
  function save(){
    if(port)return;
    journey.save(ship);
    store(SHELLS,JSON.stringify(shells));
  }
  function persist(){
    save();stale();
    return !journey.stale;
  }
  function stale(){
    if(!journey.stale||!$("stale").hidden)return;
    set("staleText","Chuyến đi đang tiếp tục ở một thẻ khác. Thẻ này không ghi lại gì nữa.",
      "The journey goes on in another tab. This tab no longer saves anything.");
    set("staleReload","Tiếp tục ở đây","Continue here");
    $("stale").hidden=false;
  }
  $("staleReload").onclick=()=>{window.removeEventListener("pagehide",save);location.reload()};
  addEventListener("storage",e=>{if(e.key===KEY&&!port)persist()});
  const seen=lastSeen();
  let status="new";
  function restore(){
    status=journey.restore(ship);
    if(status==="new")return false;
    try{const kept=JSON.parse(store(SHELLS))||{};for(const v of fleet)shells[v.id]=mantle(kept[v.id])}catch{}
    return true;
  }
  const resume=restore();
  folded=!long();
  // What passed since the page last looked: on the card, not one announcement after another.
  function comeBack(before,events,arrived){
    const seconds=(Date.now()-before.when)/1000;
    if(seconds<120)return false;
    const c=before.course;
    dismiss();observer.leave();
    book.away({seconds,covered:(arrived?c.length:ship.course.state.x)-before.x,left:arrived?0:ship.course.state.left,
      events,arrived,target:c.target.name[lang]});
    return true;
  }
  if(resume){
    const events=journey.watch(ship);
    if(seen&&(status==="under way"||status==="arrived"))comeBack(seen,events,status==="arrived");
  }
  const intro=!resume&&!fullMode&&!params.has("target")&&!params.has("code")&&params.get("intro")==="moon";
  const requestedTarget=params.get("target");
  const requested=requestedTarget&&list.find(b=>b.id.toLowerCase()===requestedTarget.toLowerCase());
  $("exitPort").href=$("back").href;
  $("exitPort").ariaLabel=$("back").ariaLabel;
  set("relaunch","Phóng lại từ Point Nemo","Relaunch from Point Nemo");
  // The journey is kept: the ship is moored at Earth again, its log and clocks as they were.
  const AGAIN="skyward_relaunch";
  $("relaunch").onclick=()=>{
    $("settings").close();
    leaving(()=>{
      ship.stop();ship.arrive(list.find(p=>p.id==="earth"));persist();
      try{sessionStorage.setItem(AGAIN,"1")}catch{}
      location.reload();
    });
  };
  let relaunched=false;
  try{relaunched=sessionStorage.getItem(AGAIN)==="1";sessionStorage.removeItem(AGAIN)}catch{}
  if(fullMode && (!resume || relaunched)){
    // The flight controls stay out of sight until the launch has put the ship in orbit.
    document.body.classList.add("launching");
    try{
      const {launch}=await import("./launch.mjs");
      port=await launch({view,cabin,ship,sound,calm,lang,onOrbit(){
        port=null;if(savedView!=="cabin")switchView(savedView,{remember:false});options();input.reset();save();
        if(voice.on)say(t("Đã chuyển đến đài chỉ huy Pelagos. Bạn muốn thử một chuyến tới Proxima Centauri?",
          "Welcome aboard Pelagos. Shall I plot a course to Proxima Centauri?"),list.find(b=>b.id==="Proxima Centauri"));
        nextOffer=60;
        // Space must brake even if keyboard focus is still on the first flight control.
        $("brake").focus({preventScroll:true});
      }});
    }catch(err){
      console.warn("Nemo",err);
      say(t("Bệ phóng chưa tải được. Đang dùng chế độ quỹ đạo.","Launch unavailable. Orbital mode active."));
    }
  }
  if(!port){
    document.body.classList.remove("launching");
    if(savedView!=="cabin")switchView(savedView,{remember:false});
    persist();   // this tab now holds the journey
  }
  if(requested&&!resume)ship.target=requested;
  window.SkyBack={back(){
    if(window.SkyPacksUI?.close()) return true;
    const popup=document.querySelector("dialog[open]");
    if(popup) popup.close();
    else if(cameraMenuOpen()) setCameraMenu(false,true);
    else if(jump.on)brake();
    else $("back").click();
    return true;
  }};
  window.addEventListener("pagehide",save);
  window.addEventListener("pagehide",silence);
  // SKY-231: the same journey on another device. Local first; the server only hears of decisions.
  let device=store(DEVICE_KEY);
  if(!/^[\w-]{8,64}$/.test(device||"")){
    device=Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,10);
    store(DEVICE_KEY,device);
  }
  // Put a journey from elsewhere on screen. `backup`: the one it replaces, kept for the log to restore.
  function adopt(next,{backup}={}){
    const before=journey.data, move=place(before)!==place(next);
    if(backup&&has(backup))book.aside(backup);
    if(!journey.take(next,ship,move)){stale();return false}
    if(move){
      if($("leave").open)$("leave").close();
      $("away").hidden=true;pending=null;stopScan();folded=!long();renderShipAndMatPickers();options();
    }
    book.draw();hud();
    return true;
  }
  // One question with a few answers; closing it without one answers nothing.
  let answer=null;
  function ask(title,words,choices){
    for(const d of document.querySelectorAll("dialog[open]"))d.close();
    input.reset();dismiss();
    $("chooseTitle").textContent=title;$("chooseText").textContent=words;
    return new Promise(done=>{
      answer=done;
      $("choices").replaceChildren(...choices.map(([value,head,detail])=>{
        const b=document.createElement("button"),strong=document.createElement("b");
        b.type="button";b.dataset.value=value??"";strong.textContent=head;b.append(strong);
        if(detail){const small=document.createElement("small");small.textContent=detail;b.append(small)}
        b.onclick=()=>{answer=null;$("choose").close();done(value)};
        return b;
      }));
      $("choose").showModal();
    });
  }
  $("choose").addEventListener("close",()=>{if(!$("choose").open){answer?.(null);answer=null}});
  function describe(j){
    const c=j.course;
    if(c){
      const left=c.wall?c.seconds-(Date.now()-c.began)/1000-(c.skip||0):c.seconds-c.t;
      return left>0?t("Tới "+c.target.name.vi+", còn "+span(left,lang),"To "+c.target.name.en+", "+span(left,lang)+" to go"):
        t("Đã tới "+c.target.name.vi,"Arrived at "+c.target.name.en);
    }
    const at=list.find(p=>p.id===j.anchor);
    return t("Neo ở ","Moored at ")+(at?at.name[lang]:j.anchor);
  }
  const sync=syncer({
    request:api(),device,storage,clean:raw=>cleanJourney(raw,list),apply:adopt,keep:other=>book.aside(other),
    peek:()=>journey.data,
    prepare:()=>port||jump.on||!persist()?null:journey.data,
    choose:{
      journeys:(mine,theirs)=>ask(t("Giữ chuyến đi nào?","Which journey do you keep?"),
        t("Máy này và tài khoản của bạn có hai chuyến khác nhau. Chuyến không chọn được giữ lại, lấy lại được trong nhật ký.",
          "This device and your account hold two different journeys. The one not chosen is kept, and the log can restore it."),
        [["mine",describe(mine),t("Chuyến trên máy này","On this device")],["theirs",describe(theirs),t("Chuyến trong tài khoản","In your account")],
          [null,t("Để sau","Later")]]),
      account:async()=>!!await ask(t("Gửi vào tài khoản này?","Send to this account?"),
        t("Chuyến đi trên máy này đã đồng bộ với một tài khoản khác.","The journey on this device was synced with another account."),
        [["yes",t("Gửi vào tài khoản đang đăng nhập","Send it to the account signed in now")],[null,t("Không gửi","Do not send")]]),
    },
    onChange(state,watches){
      book.syncState();book.watching(watches);
      if(watches){input.reset();for(const id of ["atlas","settings","leave"])if($(id).open)$(id).close()}
      document.body.classList.toggle("watching",watches);
      $("helm").hidden=!watches;
    },
  });
  function watching(){return document.body.classList.contains("watching")}
  set("helmText","Máy khác đang cầm lái","Another device has the helm");
  set("takeHelm","Cầm lái ở đây","Take the helm here");
  $("takeHelm").onclick=async()=>{
    $("takeHelm").disabled=true;
    await sync.run({take:true});
    $("takeHelm").disabled=false;
    if(sync.state!=="ok")say(t("Chưa đồng bộ được, chưa cầm lái được.","Cannot sync right now, so the helm has not moved."));
  };
  book.connect(sync,{occupied:()=>has(journey.data),replace(next){
    const before=journey.data;
    return adopt(next,{backup:before});
  }});
  // Send five seconds after something changed.
  let sendTimer=null;
  function noticed(){
    // Hurrying, every second is a change: hurry() sends at its own pace instead.
    if(!sendTimer&&factor===1&&sync.changed())sendTimer=setTimeout(()=>{sendTimer=null;sync.run()},5000);
  }
  setInterval(noticed,1000);
  setInterval(()=>{if(!document.hidden)sync.run()},300000);
  addEventListener("online",()=>sync.run());
  document.addEventListener("visibilitychange",()=>{if(document.hidden)sync.leave();else sync.run()});
  addEventListener("pagehide",()=>sync.leave());
  // `toward`: where the head is turned, "back" (the way we came), "goal", or null for ahead.
  let hudAt=-1,last=performance.now(),slow=0,watchedAt=0,awake=false,toward=null,sought=0;
  const wakeLock=window.SkyComfort.createWakeLock(navigator,document);
  const relativity="view" in view;
  function viewButtons(){
    $("viewMode").hidden=!relativity;
    if(relativity){
      const plainView=view.view==="plain";
      set("viewMode",plainView?"Đang xem: không hiệu ứng":"Đang xem: như mắt thấy",plainView?"Showing: no effects":"Showing: as the eye sees");
      $("viewMode").setAttribute("aria-pressed",String(plainView));
    }
    const back=toward==="back", goal=toward==="goal";
    set("lookBack",back?"Nhìn về trước":"Nhìn lại phía sau",back?"Look ahead":"Look behind");
    $("lookBack").setAttribute("aria-pressed",String(back));
    // Braking, the ship flies tail first and the goal is behind the pilot.
    const c=ship.course;
    $("lookGoal").hidden=!(c?.mode==="real"&&c.state.phase==="fall");
    if($("lookGoal").hidden&&goal)toward=null;
    set("lookGoal",goal?"Nhìn về trước":"Nhìn về đích",goal?"Look ahead":"Look at the goal");
    $("lookGoal").setAttribute("aria-pressed",String(goal));
  }
  if(relativity&&store("skyward_voyage_view")==="plain")view.view="plain";
  $("viewMode").onclick=()=>{
    view.view=view.view==="plain"?"true":"plain";
    store("skyward_voyage_view",view.view);viewButtons();
  };
  $("lookBack").onclick=()=>{toward=toward==="back"?null:"back";viewButtons()};
  $("lookGoal").onclick=()=>{toward=toward==="goal"?null:"goal";viewButtons()};
  $("watchFold").onclick=()=>{folded=!folded;hud()};
  // The road ahead on a logarithmic line, so that the first hours and the last light-years are both visible.
  function drawRoad(c,passed){
    const canvas=$("road"),w=canvas.clientWidth,h=canvas.clientHeight,k=Math.min(devicePixelRatio,2);
    if(!w||!h)return;
    canvas.width=w*k;canvas.height=h*k;
    const g=canvas.getContext("2d");g.scale(k,k);
    const all=roadPlaces(c),first=Math.max(c.length*1e-7,all[0]?.x||c.length*1e-3);
    const u=x=>8+(w-16)*Math.min(1,Math.log1p(x/first)/Math.log1p(c.length/first));
    const y=13, gone=u(c.state.x);
    g.lineWidth=2;
    for(const [from,to,colour] of [[8,gone,"#a5f5ed"],[gone,w-8,"#54707f"]]){
      g.strokeStyle=colour;g.beginPath();g.moveTo(from,y);g.lineTo(to,y);g.stroke();
    }
    for(const m of all){
      const x=u(m.x),done=passed(m);
      g.fillStyle=done?"#a5f5ed":"#0b1622";g.strokeStyle=done?"#a5f5ed":"#9dbccb";
      g.beginPath();g.arc(x,y,3,0,Math.PI*2);g.fill();g.stroke();
    }
    g.fillStyle="#ffd493";g.beginPath();g.moveTo(gone,y-3);g.lineTo(gone-5,y-12);g.lineTo(gone+5,y-12);g.fill();
    g.font="11px 'Be Vietnam Pro',sans-serif";g.fillStyle="#c4d8e3";
    const room=(w-24)/2;
    g.fillText(c.origin.name[lang],8,h-4,room);
    g.textAlign="right";g.fillText(c.target.name[lang],w-8,h-4,room);
  }
  const rows=(box,cells)=>{
    while(box.children.length<cells.length){const d=document.createElement("div");d.append(document.createElement("small"),document.createElement("span"));box.append(d)}
    cells.forEach(([term,value,share],i)=>{
      const [a,b]=box.children[i].children;
      if(a.textContent!==term)a.textContent=term;
      if(b.textContent!==value)b.textContent=value;
      if(share!==undefined)box.children[i].style.setProperty("--share",share);
    });
  };
  function nextEvent(c){
    const {mark,in:wait}=nextMark(c,list);
    return t("Sắp tới: ","Next: ")+(mark?mark[lang]+", "+t("sau ","in ")+span(wait,lang):
      t("đến "+c.target.name.vi,"arrival at "+c.target.name.en));
  }
  /* SKY-245: the pace of time. `factor` is what runs now; pace.want what was asked. Hurrying, the voyage is kept on
     this device every five seconds and sent to the account every twenty (the server takes sixty in ten minutes). */
  const pace=new Pace();
  let factor=1, paced=null, keptAt=0, sentAt=0, barUntil=0, gear=1, seenCourse=null;
  const GEARS=[1,3,10];   // by hand: how hard the engine pushes
  const times=n=>"×"+Math.round(n).toLocaleString(lang==="vi"?"vi-VN":"en-US");
  function hurry(dt,elapsed){
    const c=ship.course;
    if(c!==paced||jump.on||watching()||elapsed>3||document.hidden){const was=pace.want;pace.stop();paced=c;if(was>1)paceView()}
    const was=factor;
    factor=c?pace.step(c,dt):1;
    if(factor>1){
      ship.hasten(factor,dt,Date.now());
      const now=performance.now();
      if(now-keptAt>5000){keptAt=now;persist()}
      if(now-sentAt>20000){sentAt=now;sync.run()}
    }else if(was>1&&pace.want===1){persist();sync.run()}
  }
  function shift(dir,to){
    if(watching()||jump.on||orbit.on||port||modal())return;
    wake();observer.leave();
    const c=ship.course;
    let level=0, count=1;
    if(c){
      paced=c;
      if(to!==undefined)pace.set(to,c);else if(dir>0)pace.up(c);else pace.down(c);
      const offered=pace.offered(c);
      level=offered.indexOf(pace.want);count=offered.length;
      if(count===1)say(t("Sắp tới nơi: còn quá ít để chạy nhanh.","Nearly there: too little is left to hurry."));
      barUntil=performance.now()+6000;
    }else{
      gear=GEARS[to!==undefined?Math.max(0,GEARS.indexOf(to)):(GEARS.indexOf(gear)+(dir>0?1:GEARS.length-1))%GEARS.length];
      ship.gear=gear;level=GEARS.indexOf(gear);count=GEARS.length;
    }
    // The lever answers at once: a note that climbs with the gear, and a tap in the hand.
    sound.beep(180+level*70,260+level*110,.06,.22,"triangle");
    navigator.vibrate?.(12);
    paceView();hud();
  }
  function paceView(){
    const c=ship.course, button=$("pace");
    const want=c?pace.want:gear;
    const label=c?t("Tốc độ ","Speed ")+times(factor>1||want>1?Math.max(1,factor):1):t("Số máy ","Gear ")+times(gear);
    if(button.textContent!==label)button.querySelector("span").textContent=label;
    button.setAttribute("aria-pressed",String(c?want>1:gear>1));
    button.setAttribute("aria-label",c?t("Tốc độ: thời gian chạy nhanh ","Speed: time running faster, ")+times(want)+t(". Bấm để nhanh hơn.",". Press for more."):
      t("Số máy ","Engine gear ")+times(gear)+t(". Bấm để đổi.",". Press to change."));
    const open=!!c&&(want>1||performance.now()<barUntil);
    $("paceBar").hidden=!open;
    if(!open)return;
    const offered=pace.offered(c), box=$("gears"), picking=performance.now()<barUntil||box.contains(document.activeElement);
    box.hidden=!picking;
    if(picking){
      if(box.dataset.gears!==offered.join()){
        box.dataset.gears=offered.join();
        box.replaceChildren(...offered.map(g=>{
          const b=document.createElement("button");
          b.type="button";b.dataset.gear=g;b.textContent=times(g);b.onclick=()=>shift(0,g);
          return b;
        }));
      }
      for(const b of box.children)b.setAttribute("aria-pressed",String(+b.dataset.gear===want));
    }
    // The honest label, with what is running now: it eases in, and gives way before the turn and the goal.
    const half=c.seconds/2, slowing=factor<want*.9&&pace.now>factor*1.1;
    const why=!slowing?"":c.mode==="real"&&c.t<half+60?t(" (chậm lại cho bạn nhìn tàu quay đuôi)"," (slowing so that you see the ship turn)"):
      t(" (chậm lại trước khi tới)"," (slowing before arrival)");
    const note=want>1||factor>1?t("Thời gian chạy nhanh ","Time running ")+times(Math.max(1,factor))+t(", vật lý không đổi"," faster, same physics")+why:
      t("Chọn thời gian chạy nhanh bao nhiêu lần","Choose how fast time runs");
    if($("paceNote").textContent!==note)$("paceNote").textContent=note;
  }
  $("pace").onclick=()=>shift(1);
  // The footer's height, so that the panels above it keep clear of its rows.
  new ResizeObserver(()=>document.documentElement.style.setProperty("--dock",$("brake").parentElement.offsetHeight+"px")).observe($("brake").parentElement);

  /* SKY-244: the cockpit's three displays and the light that falls into it. */
  const images=pictures(ship,()=>{painted=0});
  let painted=0, light=null, lit=0;
  function screens(rate,b,lowOrbitFacts){
    const shown=Boolean(cabin.screens?.centre)&&cameraMode()==="cabin"&&!port;
    // The deck's screens draw the road themselves: the thin bar under the view would only cross them.
    document.body.classList.toggle("screens",shown);
    if(!shown)return;
    const c=ship.course, now=performance.now();
    cabin.controls?.({speed:c?pace.offered(c).indexOf(pace.want)/Math.max(1,pace.offered(c).length-1):GEARS.indexOf(gear)/(GEARS.length-1)});
    if(now-painted<240)return;
    painted=now;
    paintScreens(cabin.screens,ship,Date.now(),{target:b,lowOrbitFacts,rate:c?undefined:rate,beta:0,pace:factor,warp:jump.on,lang,images});
  }
  // The keys of the deck answer to a finger and to the mouse.
  let press=null;
  const under=e=>{
    if(!cabin.hit||cameraMode()!=="cabin"||toward||observer.on||orbit.on||jump.on||watching())return null;
    const box=r.domElement.getBoundingClientRect();
    return cabin.hit((e.clientX-box.left)/box.width*2-1,1-(e.clientY-box.top)/box.height*2);
  };
  r.domElement.addEventListener("pointerdown",e=>{press={x:e.clientX,y:e.clientY}});
  r.domElement.addEventListener("pointerup",e=>{
    const from=press;press=null;
    // A press that did not travel is a click, however long it took (a drag is a look around).
    if(!from||Math.hypot(e.clientX-from.x,e.clientY-from.y)>8)return;
    pressKey(under(e));
  });
  function pressKey(key){
    if(key==="speed")shift(1);
    else if(key==="jump")offerJump();
    else if(key==="map")openMap();
    else if(key==="log")$("logButton").click();
  }
  r.domElement.addEventListener("pointermove",e=>{
    if(e.pointerType!=="mouse"||!cabin.hit)return;
    const key=e.buttons?null:under(e);
    cabin.hover?.(key);r.domElement.style.cursor=key?"pointer":"";
  });
  function watchPanel(){
    const c=ship.course;
    // With the same figures on the deck's screens, a wide window starts with the card folded.
    if(c!==seenCourse){
      seenCourse=c;
      if(c&&cabin.screens?.centre&&cameraMode()==="cabin"&&matchMedia("(min-width:900px) and (min-height:560px)").matches)folded=true;
    }
    document.body.classList.toggle("under-way",!!c);
    document.body.classList.toggle("voyaging",long());
    document.body.classList.toggle("folded",!!c&&folded);
    $("watch").hidden=!c;
    if(!c){toward=null;return}
    const real=c.mode==="real", left=Math.max(0,c.seconds-c.t), s=c.state;
    set("watchMode",real?"Chuyến đi thật":"Đi nén, nhanh gấp "+measureTimes(c.road.ship/c.seconds),
      real?"Real voyage":"Compressed, "+measureTimes(c.road.ship/c.seconds)+" times faster");
    $("watchTitle").textContent=t("Còn "+span(left,lang)+" tới "+c.target.name.vi,span(left,lang)+" to "+c.target.name.en);
    set("watchFold",folded?"Mở bảng":"Thu gọn",folded?"Open":"Fold");
    $("watchFold").setAttribute("aria-expanded",String(!folded));
    if(folded)return;
    const all=roadPlaces(c), passed=m=>hasPassed(c,m);
    $("watchNext").textContent=nextEvent(c)+".";
    drawRoad(c,passed);
    $("road").setAttribute("aria-label",t("Đường đi từ ","The road from ")+c.origin.name[lang]+t(" tới "," to ")+c.target.name[lang]);
    const most=Math.max(s.ship,s.earth,1e-9);
    rows($("clocks"),[[t("Đồng hồ trên tàu","Clock aboard"),clock(s.ship,lang),s.ship/most],
      [t("Đồng hồ Trái Đất","Clock on Earth"),clock(s.earth,lang),s.earth/most]]);
    rows($("watchFacts"),[[t("Còn lại","Distance left"),measure(s.left,lang)],[t("Đang bay","Speed"),speed(s.beta,lang)],
      [t("Tới nơi","Arrival"),date(real?c.began+(c.seconds-c.skip)*1000:Date.now()+left*1000,lang)]]);
    viewButtons();
  }
  const measureTimes=n=>n.toLocaleString(lang==="vi"?"vi-VN":"en-US",{maximumSignificantDigits:2,notation:"compact",compactDisplay:"long"});
  function hud(){
    const c=ship.course;
    const b=pending||c?.target||ship.target;
    const low_=orbit.on?orbit.facts():null;
    const range=low_?low_.height:measure(c?c.state.left:ship.position.distanceTo(b.pos),lang);
    const rate=low_?low_.speed:c?speed(c.state.beta,lang):measure(ship.velocity.length(),lang)+"/s";
    const fraction=jump.on ? jump.progress() : c&&!c.wall ? c.t/c.seconds : null;
    $("progress").hidden=fraction===null;
    if(fraction!==null)$("progress").value=fraction;
    orbit.panel();
    $("shareOrbit").hidden=!shareBase||!orbit.down;
    $("location").textContent=b.name[lang];
    const status=condition(current());
    const skin=status.phase==="whole"?"":t(" · Vỏ "," · Hull ")+status.integrity+"%";
    const doing=orbit.on?t("Quỹ đạo thấp","Low orbit"):jump.on?t("Bước nhảy","Jump"):c?c.mode==="real"?t("Đang đi thật","On a real voyage"):t("Đang bay tới","Cruising to"):t("Lái tay","Manual");
    $("mode").textContent=ship.craft.name+" · "+doing+skin;
    $("range").textContent=range;
    $("speed").textContent=jump.on ? (jump.charging?t("Đang nạp ","Charging "):"")+Math.round(fraction*100)+"%" : rate;
    $("map").disabled=$("options").disabled=$("logButton").disabled=jump.on;
    set("brake",jump.charging?"Dừng nạp":jump.on?"Tua nhanh":long()?"Dừng chuyến":"Phanh",jump.charging?"Stop charge":jump.on?"Skip":long()?"Stop voyage":"Brake");
    if(!!c!==awake){awake=!!c;wakeLock.want("voyage",awake)}
    $("observe").hidden=!c&&!orbit.down;
    watchPanel();
    paceView();
    if(cameraMode()==="cabin")cabin.display(time,ship,range,rate,b.name[lang],null,low_?t("Quỹ đạo thấp","Low orbit"):c?t("Đang bay","Under way"):t("Lái tay","Manual"));
    screens(rate,low_?list.find(p=>p.id===orbit.state.body):b,low_);
  }
  // Once a second: the planets move on, the journey looks at what has been passed.
  function arrived(target,distance){
    transit(current(),distance,false);
    if(asked)$("leave").close();
    if($("away").hidden)announce(target);
    persist();
  }
  function keep(){
    if(performance.now()-watchedAt<1000)return;
    watchedAt=performance.now();
    settle(list,Date.now());
    const events=journey.watch(ship);
    stale();
    if(events.length){
      if($("away").hidden&&!ship.course?.target.cloud)say(events.at(-1)[lang]+".");
      book.draw();
    }
  }
  let hidden=null;
  document.addEventListener("visibilitychange",()=>{
    if(port)return;
    if(document.hidden){
      persist();
      hidden=long()?{when:Date.now(),x:ship.course.state.x,course:ship.course}:null;
      return;
    }
    if(!hidden||ship.course!==hidden.course)return;
    const length=hidden.course.length, reached=ship.resume(Date.now()), events=journey.watch(ship);
    if(comeBack(hidden,events,!!reached))persist();
    if(reached)arrived(reached,length);
    hidden=null;
  });
  const aim=new THREE.Vector3(), inv=new THREE.Quaternion();
  function bearing(){
    const pointer=$("bearing");
    aim.subVectors((ship.course?.target||ship.target).pos,ship.position).normalize().applyQuaternion(inv.copy(cam.quaternion).invert());
    pointer.hidden=jump.on || aim.z<-.999;
    if(pointer.hidden)return;
    const angle=Math.atan2(aim.x,aim.y);
    const radius=Math.min(innerWidth,innerHeight)*.24;
    const offset=Math.min(radius,Math.acos(Math.max(-1,Math.min(1,-aim.z)))*innerHeight*.68);
    pointer.style.left=innerWidth/2+offset*Math.sin(angle)+"px";
    pointer.style.top=innerHeight/2-offset*Math.cos(angle)+"px";
    pointer.style.transform="translate(-50%,-50%) rotate("+angle+"rad)";
  }
  function frame(now){
    // Watching, not every frame of the display gets a picture; the time between is kept for the next one.
    if(view.yieldTerrain()||!observer.tick(now)){requestAnimationFrame(frame);return}
    const began=performance.now();
    const elapsed=(now-last)/1000;
    const dt=Math.max(0,Math.min(.1,elapsed));
    last=now;
    if(document.hidden){requestAnimationFrame(frame);return}
    if($("atlas").open||$("settings").open||$("voyageLog").open){
      // The road does not wait for a closed chart; on the chart you watch the ship move.
      if(long()||(ship.course&&$("atlas").open)){
        hurry(Math.max(.001,Math.min(.5,elapsed)),elapsed);
        const length=ship.course.length, reached=ship.step(Math.max(.001,Math.min(.1,elapsed)),{},Date.now());
        if(reached)arrived(reached,length);
      }
      if(!port)keep();
      requestAnimationFrame(frame);return;
    }
    if(port){
      port.draw(Math.max(0,Math.min(.5,elapsed)));
      $("loading").hidden=true;
      requestAnimationFrame(frame);return;
    }
    const tick=Math.min(.5,Math.max(0,elapsed));
    if(!calm.matches)pulse+=tick;
    if(!jump.on)heal(current(),tick);
    if(inspector.panel.open){
      inspector.read();
      r.clear();
      models.get(ship.craft.id).draw(r,cam.aspect,ship,look,{thrust:0},0,dt,current(),pulse,true);
      requestAnimationFrame(frame);return;
    }
    // Drop one resolution tier after sustained load. Rebuild targets only on a tier change.
    // Watching, the pace is slow on purpose and the watch has its own rule.
    slow=observer.on?0:elapsed>.045?slow+1:Math.max(0,slow-2);
    if(slow>=30 && view.film.q>.56){
      view.film.q=Math.max(.55,view.film.q-.15);
      view.resize();slow=0;
    }
    time+=dt;
    const axes=input.read(!!ship.course);
    if(watching()||observer.on||orbit.on)for(const key in axes)axes[key]=0;
    for(const key of ["yaw","pitch","roll"])axes[key]*=ship.craft.turn;
    if(scanning||jump.on||Object.values(axes).some(Boolean))reveal=0;

    if(jump.on){
      // While it charges the ship still goes its way; a slow device still sees the jump end.
      if(jump.charging){const course=ship.course,reached=ship.step(dt,{},Date.now());if(reached)arrived(reached,course.length)}
      const done=jump.step(jumpTime(elapsed));
      if(pending&&jump.covered){
        transit(current(),ship.position.distanceTo(pending.pos),true);
        ship.arrive(pending);persist();arrival=pending;pending=null;turning.w=0;jump.arrive();sound.jump();navigator.vibrate?.([40,60,90]);
      }
      if(done){jumped(arrival);arrival=null;sound.chime("ok");jumpOver()}
    }else{
      const course=ship.course;
      hurry(Math.min(.5,Math.max(0,elapsed)),elapsed);
      const reached=ship.step(dt,axes,Date.now());
      if(reached)arrived(reached,course.length);
      else if(course&&!ship.course)persist();   // steered out of a short trip
    }
    turn(dt);
    cabin.controls?.({armed:leaps.open,charge:jump.on?jump.charge:0});
    keep();
    companion();
    if(time-hudAt>(long()&&factor===1?.5:.12) || $("map").disabled!==jump.on){hud();hudAt=time}
    if(!ship.course)toward=null;
    // Braking that fast the glass ahead is black, so the head turns to the goal: once a voyage, and not from
    // someone who is looking somewhere already.
    const road=ship.course;
    if(!observer.on&&!jump.on&&road?.state.phase==="fall"&&sought!==road.began&&swift()&&cameraMode()==="cabin"){
      sought=road.began;
      if(!toward&&Math.abs(look.w)>.9999){toward="goal";viewButtons()}
    }
    let active=cameraMode(), rotation;
    if(observer.on){
      rotation=observer.look(now,look);
      if(active!=="external")active=observer.cabin()?"cabin":"clear";
    }else if(toward){
      direction(toward,angles);
      rotation=turned.setFromEuler(head.set(angles[1],angles[0],0)).multiply(look);
      // Ahead of the nose the glass is the cockpit's; any other way there is only the sky.
      active="clear";
    }else rotation=active==="external"?chase.update(ship.orientation,look,dt,calm.matches||jump.on||scanning):look;
    if(active==="external" && reveal>0){
      reveal=Math.max(0,reveal-dt);
      const a=reveal/4.2,k=a*a*(3-2*a);
      rotation.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.32*k,1.6*k,0,"YXZ")));
    }
    // The charge runs the sky's own relativity toward the goal; afterwards the sky is the ship's again.
    if(jump.on&&jump.beta>0){view.boost?.(jump.beta,(pending?ship.to(pending,heading):heading).normalize());boosted=true}
    else if(boosted){view.boost?.(0);boosted=false}
    if(orbit.down)orbitLook.copy(rotation);
    view.draw(time,jump.wide,rotation);
    bearing();
    survey(dt);
    if(jump.on)jump.draw(r);
    let camOpts=null;
    if(active==="external"){
      const manualSteer=Math.abs(axes.yaw)>0.05||Math.abs(axes.pitch)>0.05||Math.abs(axes.roll)>0.05;
      if(manualSteer)autoCam.touch();
      const autoOk=!calm.matches&&!jump.on&&!observer.on&&!orbit.on&&!scanning&&reveal<=0&&!!ship.course;
      const ac=autoCam.update(dt,{enabled:autoOk});
      if(window.__passage?.__setAutoState)window.__passage.__setAutoState(ac);
      if(ac.weight>0.001){
        autoEuler.set(ac.pitch,ac.yaw,0,"YXZ");
        autoQuat.setFromEuler(autoEuler);
        rotation=rotation.clone().multiply(autoQuat);
      }
      camOpts={distMult:ac.distMult,calm:calm.matches};
      scenery.update({ship,dt,rot:rotation,viewMode:view.view,paceFactor:factor,jumpK:jump.k,orbitOn:orbit.on,aspect:cam.aspect,renderer:r,distMult:ac.distMult});
      scenery.drawFar(r,cam.aspect,rotation);
      models.get(ship.craft.id).draw(r,cam.aspect,ship,rotation,axes,jump.k,dt,current(),pulse,false,scenery.nearGroup,camOpts);
    }else scenery.hide();
    if(active==="cabin"){
      if(cabin.screens&&performance.now()-lit>250){lit=performance.now();light=lightOf(ship)}
      cabin.draw(r,cam.aspect,observer.on?rotation:look,calm.matches?0:axes.thrust,jump.k,1,light);
    }
    observer.after(began);
    if(shoot){
      const picture=document.createElement("canvas"),from=r.domElement;
      picture.width=Math.min(480,from.width);picture.height=Math.round(from.height*picture.width/from.width);
      picture.getContext("2d").drawImage(from,0,0,picture.width,picture.height);
      shoot.done(picture.toDataURL("image/jpeg",.78));shoot=null;
    }
    // Hurried, the engine's note climbs with the gear.
    const drive=Math.min(1,ship.velocity.length()/Math.max(1e-12,ship.position.distanceTo(ship.closest().pos)));
    const push=factor>1?Math.min(1,.2+Math.log10(factor)/6):0;
    sound.frame({world:"space",speed:Math.max(drive,push)*1800,load:axes.yaw,boost:Math.max(Math.abs(axes.thrust),push),
      jump:jump.k,wind:0,rain:0,sand:0,still:!ship.velocity.length()&&!push});
    $("loading").hidden=true;
    requestAnimationFrame(frame);
  }
  orbit.resume();
  frame(performance.now());
  const typed=params.get("code");
  if(typed!==null){
    params.delete("code");history.replaceState(null,"",location.pathname+(params.size?"?"+params:""));
    book.enter(typed);
  }
  sync.run();
  // With a journey saved, another place is only shown: nothing moves until the traveller says so.
  // After the first frame, so that the sky is drawn behind the chart.
  if(intro){
    nextOffer=time+75;
    say(t("Muốn xem miệng hố trên Mặt Trăng? Mở bản đồ rồi chọn Nhảy.",
      "Want to see a lunar crater? Open the chart and choose Jump."),list.find(p=>p.id==="Moon"));
  }
  if(requested&&resume&&!port){$("away").hidden=true;openMap(requested)}
}
boot().catch(e=>{
  console.error(e);
  set("loading","Không tải được cảnh. Hãy kiểm tra WebGL2 và thử lại.","Scene unavailable. Check WebGL2 and try again.");
  $("loading").append($("back"));
});
