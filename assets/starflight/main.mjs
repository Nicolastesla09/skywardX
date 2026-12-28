import { fleet, passage } from "./mission.mjs";
import { catalogue, Flight, SOLAR_PLANETS } from "./navigation.mjs";
import { universe } from "./universe.mjs";
import { chaseRotation, exterior } from "./exterior.mjs";
import { cockpit } from "./cabin.mjs";
import { consolePanel } from "./astra.mjs";
import { surveyLog, description, comparison } from "./survey.mjs";
import { controls } from "./controls.mjs";
import { chart, measure } from "./map.mjs";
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
$("back").ariaLabel=fullMode?t("Về Hành trình","Back to Journey"):t("Về Bầu Trời","Back to Sky");
$("back").href=(fullMode?"./journey.html":"./index.html")+"?lang="+lang;
$("map").querySelector("span").textContent=t("Bản đồ · Nhảy","Map · Jump");
$("translation").lastElementChild.textContent=t("Lực đẩy","Thrust");
$("rotation").lastElementChild.textContent=t("Hướng","Steer");
set("brake","Phanh","Brake");
$("cameras").setAttribute("aria-label",t("Góc nhìn","Camera"));
set("cabin","Khoang lái","Cockpit");
set("external","Ngoài tàu","Chase");
set("clear","Toàn kính","Clear");
set("settingsTitle","Khoang lái","Cockpit");
set("surface","Xuống Vịnh Hạ Long ↗","Explore Ha Long Bay ↗");
$("surface").href+="&lang="+lang+"&from=starflight";
set("accept","Xem bản đồ","Show map");
set("decline","Để sau","Later");
set("lang","English","Tiếng Việt");
set("help","Cần trái tiến, lùi và trượt ngang. Cần phải xoay, ngẩng và chúi. Kéo kính để nhìn quanh. WASD di chuyển, phím mũi tên lái, Q/E lăn, R/F lên xuống, Space phanh, J mở bản đồ, C đổi góc nhìn. Lái để ngắt chuyến.",
  "Left stick moves forward, backward and sideways. Right stick steers. Drag glass to look. WASD move, arrows steer, Q/E roll, R/F lift, Space brake, J chart, C camera. Any steering overrides cruise.");
set("sources","Trái Đất ở gốc hệ Mặt Trời. ★ gợi ý hạm nhỏ nhất đủ tầm. Thời gian bay lý tưởng chưa tính tăng và giảm tốc.",
  "Earth at the solar origin. ★ suggests the smallest suitable ship. Cruise times ignore acceleration and braking.");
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
  const list=catalogue(SkyNearStarsHYG,NebulaList.LIST,SOLAR_PLANETS), ship=new Flight(list);
  ship.craft=fleet[2];
  const log=surveyLog(list,{getItem:key=>store(key),setItem:(key,value)=>store(key,value)});
  const prefs={gain:1, alternate:false, left:store("skyward_pilot_left")==="1"};
  let scanning=false, port=null;
  const low=matchMedia("(pointer:coarse)").matches||navigator.hardwareConcurrency<=4;
  const calm=matchMedia("(prefers-reduced-motion: reduce)");
  const view=await universe($("space"),ship,low,error=>{
    console.warn(error);say(t("Không tải được mây khí. Bạn vẫn có thể lái.","Cloud unavailable. Flight controls remain active."));
  });
  const {r,cam}=view.film;
  const jump=new ExploreJump(), cabin=cockpit(), look=new THREE.Quaternion();
  const voice=new ExploreCopilot.Voice(), sound=new ExploreSound();
  let time=0, closeAt=0, suggestion=null, nextOffer=1.5, spoken=false;
  let pending=null, arrival=null;
  const chase=chaseRotation(), views=["cabin","external","clear"];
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
          if(viewpoint==="external")getModel(v.id).catch(()=>{});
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
  let viewpoint="cabin", reveal=0;
  const cameraMode=()=>viewpoint==="external"&&!models.get(ship.craft.id)?.draw?"cabin":viewpoint;
  function switchView(next){
    viewpoint=next;
    chase.reset();
    const id=ship.craft.id;
    if(next==="external"){
      reveal=calm.matches?0:4.2;
      if(!models.has(id)){
        getModel(id).catch(()=>{
          if(viewpoint==="external" && ship.craft.id===id){
            viewpoint="cabin";
            say(t("Không tải được mẫu tàu. Bạn vẫn có thể lái trong khoang.","Ship model unavailable. Cockpit controls remain active."));
          }
        }).finally(options);
      }
    }
    options();
  }
  const modal=()=>$("atlas").open||$("settings").open||inspector.panel.open;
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
    $("logTitle").textContent=t("Nhật ký","Log")+" · "+log.recorded.size+t(" quan sát · "," observations · ")+log.completed()+t("/3 cặp","/3 pairs");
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
    if(time>closeAt&&!$("radio").hidden)dismiss();
    if(scanning || !voice.on || time<nextOffer || jump.on || ship.course || !$("radio").hidden)return;
    const choices=["Proxima Centauri","M42","Sirius","NGC7293","M1","M16","M20","NGC3372"];
    const id=choices.find(key=>!ship.visited.has(key));
    const next=list.find(b=>b.id===id);
    nextOffer=time+75;
    if(!next)return;
    const proposal=next.cloud?t("Tôi có thể đánh dấu vùng khí của ","Shall I mark the gas around "):
      t("Bạn muốn xem đường tới ","Would you like a course to ");
    say(proposal+next.name[lang]+"?",next);
  }
  function depart(target,mode,craft){
    if(mode!=="track"&&!passage(ship.position.distanceTo(target.pos),craft).allowed)return;
    dismiss();input.reset();wake();
    nextOffer=time+25;
    if(mode==="track"){ship.stop();ship.target=target;return}
    if(ship.craft!==craft){
      ship.craft=craft;
      switchView(viewpoint);
    }
    if(mode==="fly"){
      ship.fly(target);
      ship.course.seconds*=.14/craft.beta;
      ship.course.distance=ship.position.distanceTo(target.pos);
      return;
    }
    transit(current(),ship.position.distanceTo(target.pos),true);
    ship.stop();
    if(calm.matches){ship.arrive(target);announce(target);return}
    pending=target;jump.start();sound.jump();
  }
  const show=chart(ship,lang,depart);
  function openMap(choice){
    if(jump.on||modal())return;
    input.reset();stopScan();dismiss();show(choice);
  }
  $("accept").onclick=()=>openMap(suggestion);
  $("decline").onclick=()=>{dismiss();nextOffer=time+120};
  function brake(){
    input.reset();
    if(jump.on){jump.skip();return}
    ship.stop();sound.click();
  }
  $("brake").onclick=brake;
  $("map").onclick=()=>openMap();
  function settings(){
    if(jump.on||modal())return;
    input.reset();stopScan();dismiss();journal();
    $("relaunch").hidden=$("surface").hidden=!fullMode||ship.position.length()>list[0].unit*30;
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
    for(const id of views)$(id).setAttribute("aria-pressed",String(viewpoint===id));
    $("external").setAttribute("aria-busy",String(pendingModels.has(ship.craft.id)));
    $("space").dataset.view=cameraMode();
    for(const [key,on] of [["sound",sound.on],["companion",voice.on]])$(key).setAttribute("aria-pressed",on);
  }
  $("sound").onclick=()=>{silence();sound.set(!sound.on);options()};
  $("companion").onclick=()=>{silence();voice.set(!voice.on);nextOffer=time+.5;options()};
  for(const id of views)$(id).onclick=()=>{
    $("settings").close();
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
  const input=controls(()=>!document.body.classList.contains("launching")&&!modal()&&!jump.on,wake,look,brake,()=>openMap(),settings,prefs,
    ()=>switchView(views[(views.indexOf(viewpoint)+1)%views.length]));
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
  options();
  document.addEventListener("pointerdown",wake,{capture:true});
  window.addEventListener("resize",view.resize);
  document.addEventListener("visibilitychange",()=>{
    sound.hush(document.hidden);if(document.hidden){silence();stopScan()}
  });
  function save(){
    if(port)return;
    try{sessionStorage.setItem("starflight",JSON.stringify({p:ship.position.toArray(),q:ship.orientation.toArray(),id:ship.target.id,craft:ship.craft.id,shells,seen:[...ship.visited]}))}catch{}
  }
  function restore(){
    try{
      const state=JSON.parse(sessionStorage.getItem("starflight"));
      if(!state||state.p.length!==3||state.q.length!==4||![...state.p,...state.q].every(Number.isFinite))return;
      const target=list.find(b=>b.id===state.id);
      if(!target||Math.hypot(...state.p)>1e8)return;
      ship.position.fromArray(state.p);ship.orientation.fromArray(state.q).normalize();
      ship.craft=fleet.find(v=>v.id===state.craft)||fleet[2];
      for(const v of fleet)shells[v.id]=mantle(state.shells?.[v.id]);
      ship.target=target;ship.visited=new Set(state.seen);return true;
    }catch{}
  }
  const resume=restore();
  const requestedTarget=params.get("target");
  if(!resume && requestedTarget){
    const hit=list.find(b=>b.id.toLowerCase()===requestedTarget.toLowerCase());
    if(hit)ship.target=hit;
  }
  $("exitPort").href=$("back").href;
  $("exitPort").ariaLabel=$("back").ariaLabel;
  set("relaunch","Phóng lại từ Point Nemo","Relaunch from Point Nemo");
  $("relaunch").onclick=()=>{
    // A reload also fires pagehide. Do not recreate the orbit checkpoint we just cleared.
    window.removeEventListener("pagehide",save);
    try{sessionStorage.removeItem("starflight")}catch{}
    location.reload();
  };
  if(fullMode && !resume){
    try{
      const {launch}=await import("./launch.mjs");
      port=await launch({view,cabin,ship,sound,calm,lang,onOrbit(){
        port=null;options();input.reset();save();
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
  if(!port)document.body.classList.remove("launching");
  window.SkyBack={back(){
    const popup=document.querySelector("dialog[open]");
    if(popup) popup.close();
    else if(jump.on)jump.skip();
    else $("back").click();
    return true;
  }};
  window.addEventListener("pagehide",save);
  window.addEventListener("pagehide",silence);
  let hudAt=-1,last=performance.now(),slow=0;
  function hud(){
    const b=pending||ship.target;
    const range=measure(ship.position.distanceTo(b.pos),lang);
    const speed=measure(ship.velocity.length(),lang)+"/s";
    const fraction=jump.on ? jump.progress() : ship.course ? ship.course.t/ship.course.seconds : null;
    $("progress").hidden=fraction===null;
    if(fraction!==null)$("progress").value=fraction;
    $("location").textContent=b.name[lang];
    const status=condition(current());
    const skin=status.phase==="whole"?"":t(" · Vỏ "," · Hull ")+status.integrity+"%";
    $("mode").textContent=ship.craft.name+" · "+(jump.on?t("Bước nhảy","Jump"):ship.course?t("Đang bay tới","Cruising to"):t("Lái tay","Manual"))+skin;
    $("range").textContent=range;
    $("speed").textContent=jump.on ? Math.round(fraction*100)+"%" : speed;
    $("map").disabled=$("options").disabled=jump.on;
    set("brake",jump.on?"Tua nhanh":"Phanh",jump.on?"Skip":"Brake");
    if(cameraMode()==="cabin")cabin.display(time,ship,range,speed,b.name[lang]);
  }
  const aim=new THREE.Vector3(), inv=new THREE.Quaternion();
  function bearing(){
    const pointer=$("bearing");
    aim.subVectors(ship.target.pos,ship.position).normalize().applyQuaternion(inv.copy(cam.quaternion).invert());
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
    const elapsed=(now-last)/1000;
    const dt=Math.max(0,Math.min(.1,elapsed));
    last=now;
    if(document.hidden||$("atlas").open||$("settings").open){requestAnimationFrame(frame);return}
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
    slow=elapsed>.045?slow+1:Math.max(0,slow-2);
    if(slow>=30 && view.film.q>.56){
      view.film.q=Math.max(.55,view.film.q-.15);
      view.resize();slow=0;
    }
    time+=dt;
    const axes=input.read(!!ship.course);
    for(const key of ["yaw","pitch","roll"])axes[key]*=ship.craft.turn;
    if(scanning||jump.on||Object.values(axes).some(Boolean))reveal=0;

    if(jump.on){
      const done=jump.step(dt);
      if(pending&&jump.covered){
        ship.arrive(pending);arrival=pending;pending=null;jump.arrive();
      }
      if(done){announce(arrival);arrival=null}
    }else{
      const distance=ship.course?.distance;
      const reached=ship.step(dt,axes);
      if(reached){
        transit(current(),distance,false);
        announce(reached);
      }
    }
    companion();
    if(time-hudAt>.12 || $("map").disabled!==jump.on){hud();hudAt=time}
    const active=cameraMode();
    const rotation=active==="external"?chase.update(ship.orientation,look,dt,calm.matches||jump.on||scanning):look;
    if(active==="external" && reveal>0){
      reveal=Math.max(0,reveal-dt);
      const a=reveal/4.2,k=a*a*(3-2*a);
      rotation.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.32*k,1.6*k,0,"YXZ")));
    }
    view.draw(time,jump.wide,rotation);
    bearing();
    survey(dt);
    if(jump.on){
      jump.pose(Math.tan(cam.fov*Math.PI/360),cam.aspect,0,0,0);
      r.render(jump.scene,jump.cam);
    }
    if(active==="external")models.get(ship.craft.id).draw(r,cam.aspect,ship,rotation,axes,jump.k,dt,current(),pulse);
    if(active==="cabin")cabin.draw(r,cam.aspect,look,calm.matches?0:axes.thrust,jump.k);
    const drive=Math.min(1,ship.velocity.length()/Math.max(1e-12,ship.position.distanceTo(ship.closest().pos)));
    sound.frame({world:"space",speed:drive*1800,load:axes.yaw,boost:Math.abs(axes.thrust),
      jump:jump.k,wind:0,rain:0,sand:0,still:!ship.velocity.length()});
    $("loading").hidden=true;
    requestAnimationFrame(frame);
  }
  frame(performance.now());
}
boot().catch(e=>{
  console.error(e);
  set("loading","Không tải được cảnh. Hãy kiểm tra WebGL2 và thử lại.","Scene unavailable. Check WebGL2 and try again.");
  $("loading").append($("back"));
});
