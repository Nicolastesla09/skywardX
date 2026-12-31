const $=id=>document.getElementById(id);
export function controls(enabled, wake, look, brake, map, settings, prefs, camera, pace, jump, deckKey, pressKey) {
  const keys=new Set(),resetters=[];
  const tilt = new ExploreTilt.Tilt();
  const axes={yaw:0,pitch:0,thrust:0,strafe:0};
  function stick(id,xKey,yKey) {
    const pad=$(id),knob=pad.querySelector("i");
    let owner=null, tap=null;
    function release() {
      owner=null;tap=null;pad.classList.remove("held");
      axes[xKey]=axes[yKey]=0;
      knob.style.transform="";
    }
    resetters.push(release);
    function move(e) {
      if(owner!==e.pointerId)return;
      // A deck key beneath the touch area gets a tap. Dragging takes over
      // the stick, without a burst of thrust while deciding between them.
      if(tap){
        if(Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=8)return;
        tap=null;
      }
      pad.classList.add("held");
      const rect=pad.getBoundingClientRect(),r=rect.width*.35;
      const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;
      const n=Math.max(Math.hypot(x,y),.001);
      const k=Math.min(1,Math.max(0,(n/r-.09)/.91))**1.45;
      axes[xKey]=x*k/n;axes[yKey]=-y*k/n;
      knob.style.transform="translate("+x*k*r/n+"px,"+y*k*r/n+"px)";
    }
    pad.onpointerdown=e=>{
      if(owner!==null||!enabled())return;
      wake();owner=e.pointerId;pad.setPointerCapture(owner);
      const key=deckKey?.(e);
      if(key)tap={key,x:e.clientX,y:e.clientY};
      move(e);
    };
    pad.onpointermove=move;
    pad.onpointerup=e=>{
      if(e.pointerId!==owner)return;
      const key=tap && Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=8 && tap.key;
      release();
      if(key && enabled() && deckKey(e)===key)pressKey(key);
    };
    pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId===owner)release()};
  }
  stick("rotation","yaw","pitch");
  stick("translation","strafe","thrust");
  const canvas=$("space");
  let drag=null;
  canvas.onpointerdown=e=>{
    if(!enabled()||drag)return;
    wake();canvas.setPointerCapture(e.pointerId);drag=e;
  };
  canvas.onpointermove=e=>{
    if(!drag||drag.pointerId!==e.pointerId)return;
    look.setFromEuler(new THREE.Euler((e.clientY-drag.clientY)*.003,(e.clientX-drag.clientX)*.004,0,"YXZ"));
  };
  function center(){drag=null;look.identity()}
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=center;
  const codes=["KeyW","KeyA","KeyS","KeyD","KeyQ","KeyE","KeyR","KeyF","ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space","KeyM","KeyJ","KeyC","Escape","Equal","Minus","NumpadAdd","NumpadSubtract"];
  addEventListener("keydown",e=>{
    if(!enabled()||e.ctrlKey||e.metaKey||e.altKey||!codes.includes(e.code))return;
    if(e.code==="Space" && e.target.matches("button:focus-visible"))return;
    e.preventDefault();
    if(e.repeat)return;
    wake();
    if(e.code==="KeyM")map();
    else if(e.code==="KeyJ")jump();
    else if(e.code==="KeyC")camera();
    else if(e.code==="Escape")settings();
    else if(e.code==="Equal"||e.code==="NumpadAdd")pace(1);
    else if(e.code==="Minus"||e.code==="NumpadSubtract")pace(-1);
    else if(e.code==="Space")brake();
    else keys.add(e.code);
  });
  addEventListener("keyup",e=>keys.delete(e.code));
  function reset(){tilt.center();keys.clear();center();resetters.forEach(fn=>fn())}
  addEventListener("blur",reset);
  addEventListener("resize",reset);
  document.addEventListener("visibilitychange",reset);
  const diff=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
  const clamp=x=>Math.max(-1,Math.min(1,x));
  function read(cruising) {
    // Incidental wrist motion must not cancel a long cruise. Stick overrides are immediate.
    const useTilt=!cruising||Math.hypot(tilt.x,tilt.y)>.28;
    const { alternate, gain }=prefs;
    return {
      thrust:clamp((alternate?0:axes.thrust)+diff("KeyW","KeyS")),
      strafe:clamp((alternate?0:axes.strafe)+diff("KeyD","KeyA")),
      yaw:clamp((axes.yaw+(useTilt?tilt.x:0))*gain+diff("ArrowRight","ArrowLeft")),
      pitch:clamp((axes.pitch+(useTilt?tilt.y:0))*gain+diff("ArrowUp","ArrowDown")),
      lift:clamp((alternate?axes.thrust:0)+diff("KeyR","KeyF")),
      roll:clamp((alternate?axes.strafe:0)+diff("KeyE","KeyQ"))
    };
  }
  return {reset,read,tilt};
}
