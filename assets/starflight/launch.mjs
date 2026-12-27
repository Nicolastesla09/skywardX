import {mantle,strike,heal,condition} from "./living.mjs";
import {ascent,duration,ease} from "./mission.mjs";
import {pacific} from "./pacific.mjs";
import {asteria} from "./asteria.mjs";
import {ascentAudio} from "./launch-sound.mjs";
const T=globalThis.THREE;
const $=id=>document.getElementById(id);

export async function launch({view,cabin,ship,sound,calm,lang,onOrbit}){
  const tr=(vi,en)=>lang==="vi"?vi:en;
  const r=view.film.r,cam=new T.PerspectiveCamera(48,1,.1,5000);
  const scene=new T.Scene(),sky=pacific(scene,view.earth);
  const {base,craft,animate}=await asteria(scene);
  const hull=mantle();
  let stressed=false;
  const audio=ascentAudio(sound),head=new T.Quaternion();
  const phases={
    count:tr("Nhả kẹp","Releasing clamps"),liftoff:tr("Rời boong","Liftoff"),
    climb:tr("Vượt khí quyển","Atmospheric ascent"),maxq:tr("Áp suất động cực đại","Peak dynamic pressure"),
    insert:tr("Tăng vận tốc ngang","Building orbital speed"),
    orbit:tr("Đã vào quỹ đạo · Chuyển sang Pelagos","Orbit established · Transfer to Pelagos")
  };
  const root=$("nemo");
  const caption=(id,vi,en)=>{$(id).textContent=tr(vi,en)};
  caption("port","Tuần dương hạm Asteria","Asteria · Ocean cruiser");
  caption("launchTitle","Điểm Nemo","Point Nemo");
  caption("brief","Lên tàu con Elytra để gặp chiến hạm Pelagos trên quỹ đạo.","Board the Elytra shuttle to rendezvous with Pelagos in orbit.");
  caption("board","Vào ghế lái","Take your seat");
  caption("ignite","Phóng tàu","Launch");
  caption("unseat","Về boong","Deck");
  caption("advance","Tua tới quỹ đạo","Skip to orbit");
  caption("seated","Ghế đã khóa. Sẵn sàng phóng.","Seat locked. Ready to launch.");
  caption("simLabel","Mô phỏng · Thời gian nén","Simulation · Time lapse");
  caption("vibeLabel","Rung","Vibration");
  caption("motionLabel","Giảm chuyển động","Reduce motion");
  caption("loadLabel","Áp suất động","Dynamic pressure");
  caption("altLabel","Độ cao","Altitude");
  caption("velLabel","Vận tốc","Speed");
  $("motion").checked=calm.matches;
  $("vibeWrap").hidden=typeof navigator.vibrate!=="function";
  function comfort(){
    $("vibe").disabled=$("motion").checked;
    if($("vibe").disabled)$("vibe").checked=false;
  }
  $("motion").onchange=comfort;
  comfort();
  function speaker(){
    $("launchMute").setAttribute("aria-pressed",String(sound.on));
    $("launchMute").textContent=sound.on?tr("Âm thanh bật","Audio on"):tr("Đã tắt tiếng","Muted");
  }
  speaker();
  $("launchMute").onclick=()=>{sound.set(!sound.on);speaker()};
  let stage="deck",clock=0,elapsed=0,seat=0,lastShake=-1,done=false;
  function stageTo(id){
    stage=id;root.dataset.stage=id;
    $("boarding").hidden=id!=="deck";
    $("chair").hidden=id!=="chair";
    $("telemetry").hidden=$("advance").hidden=id!=="flight";
  }
  stageTo("deck");
  root.hidden=false;
  $("board").onclick=()=>{
    sound.wake();sound.servo(true);seat=0;
    stageTo("chair");$("ignite").focus({preventScroll:true});
  };
  $("unseat").onclick=()=>{stageTo("deck");$("board").focus({preventScroll:true})};
  $("ignite").onclick=()=>{
    if(stage!=="chair")return;
    sound.wake();audio.sync(0);stageTo("flight");
    $("advance").focus({preventScroll:true});
  };
  function finish(){
    if(done)return;
    done=true;audio.stop();
    if($("vibe").checked)navigator.vibrate?.(0);
    document.body.classList.remove("launching");
    root.hidden=true;
    // Detach the handlers so the hidden panel cannot retain launch meshes and PCM.
    for(const button of root.querySelectorAll("button"))button.onclick=null;
    $("motion").onchange=null;
    const resources=new Set();
    scene.traverse(obj=>{
      if(obj.isInstancedMesh)obj.dispose();
      if(obj.geometry)resources.add(obj.geometry);
      if(obj.material)resources.add(obj.material);
    });
    resources.forEach(v=>v.dispose());
    onOrbit();
  }
  $("advance").onclick=finish;
  const phaseLabel=$("phase");
  function telemetry(s){
    const line=(s.t<3?Math.ceil(3-s.t)+" · ":"")+phases[s.phase];
    if(phaseLabel.textContent!==line)phaseLabel.textContent=line;
    $("km").textContent=s.km.toFixed(s.km<1?3:1)+" km";
    $("ms").textContent=Math.round(s.speed)+" m/s";
    $("pressure").textContent=s.q.toFixed(1)+" kPa";
    const {phase,integrity}=condition(hull);
    const status=phase==="seal"?tr("Khép vết rách","Sealing"):phase==="regrow"?tr("Tái tạo","Regrowing"):tr("Ổn định","Stable");
    $("ascentSkin").textContent=tr("Vỏ sống","Living hull")+" · "+status+" · "+integrity+"%";
    $("meter").value=s.t;
  }
  function draw(dt){
    const flying=stage==="flight",still=$("motion").checked;
    clock+=dt;
    if(flying){
      elapsed+=dt;
      if(elapsed>=duration){finish();return}
      audio.sync(elapsed);
    }
    const s=ascent(elapsed),t=s.t;
    const seated=stage!=="deck";
    if(seated)seat=still||flying?1:Math.min(1,seat+dt*1.48);
    if(flying){
      if(!stressed && s.q>=28){
        stressed=true;
        strike(hull,.76);
      }
      heal(hull,dt);
      telemetry(s);
      if(!still&&$("vibe").checked && s.shake>.35 && t-lastShake>.58){
        navigator.vibrate?.(Math.round(s.shake*42));lastShake=t;
      }
    }
    const aspect=innerWidth/innerHeight,portrait=aspect<1;
    const moving=still?0:clock;
    const shake=still?0:s.shake;
    const j=shake*(Math.sin(t*61)+Math.sin(t*31)*.5);
    const k=shake*(Math.cos(t*49)+Math.sin(t*26)*.6);
    const deck=stage==="deck";
    const cutaway=flying && t>=.75 && t<6.9;
    const limb=flying && t>=21.3 && t<28.1;
    const inside=!deck&&!cutaway&&!limb;
    animate(s,moving,hull);
    craft.visible=!inside;
    base.visible=!inside && s.km<.45;
    const y=32+s.km*1000;
    craft.position.set(0,y,0);craft.rotation.set(Math.PI/2,0,0);
    cam.aspect=aspect;cam.fov=portrait?63:44;
    if(deck){
      const a=.86+.13*Math.sin(moving*.124);
      const dist=portrait?158:156;
      cam.position.set(dist*Math.sin(a),44+4*Math.sin(moving*.18),dist*Math.cos(a));
      cam.lookAt(0,portrait?6:20,0);
    }else if(cutaway){
      const rise=ease(3,6.9,t);
      cam.position.set(57+rise*29,12+rise*(y-14),portrait?81:52);
      cam.lookAt(0,y-7-rise*3,0);
      cam.fov=portrait?64:55;
    }else if(limb){
      const a=.56+(still?0:ease(21.3,28.1,t)*1.39);
      cam.position.set(87*Math.sin(a),12,87*Math.cos(a));cam.lookAt(0,2,0);
      craft.position.set(0,0,0);
      craft.rotation.set(s.pitch*Math.PI/180,0,-.23);
      cam.rotateZ(-.15);
    }else{
      // This is the forward flight display. Its periscope tilts to retain the horizon.
      cam.position.set(0,0,0);
      cam.rotation.set(.064+.6*ease(0,6.9,t)-1.*ease(7,26,t)+j*.013,.44+.11*ease(10,30,t)+k*.012,
        -.17*ease(13,24,t)+k*.01,"YXZ");
      cam.fov=portrait?83:67;
    }
    if(limb||inside)base.visible=false;
    cam.updateProjectionMatrix();
    if(deck){
      cam.projectionMatrix.elements[8]=portrait?0:-.28;
      cam.projectionMatrix.elements[9]=portrait?-.24:0;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    }
    sky(cam,moving,s);
    r.clear();
    const encoding=r.outputEncoding;
    r.outputEncoding=T.sRGBEncoding;r.render(scene,cam);r.outputEncoding=encoding;
    if(inside){
      head.setFromEuler(new T.Euler(-.008*j,.006*k,.007*j));
      cabin.display(clock,ship,s.km.toFixed(2)+" km",Math.round(s.speed)+" m/s","NEMO",s);
      cabin.draw(r,aspect,head,s.burn,0,ease(0,1,seat));
    }
  }
  return {draw};
}
