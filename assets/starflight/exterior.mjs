import {nacre,surfaceSignals} from "./nacre.mjs";
// Camera and engine coordinates in metres, independent of the galactic position.
// The same relative rotation is used on the sky and the orbit camera.
const T=globalThis.THREE;
const sunlight = new T.Vector3(.803,.548,.234).normalize();

const AUTO_SHOTS = [
  { name: "tail", yaw: 0, pitch: 0, distMult: 1.0, hold: 14.0 },
  { name: "flank", yaw: 0.64, pitch: -0.05, distMult: 1.08, hold: 9.0 },
  { name: "bow", yaw: 2.36, pitch: -0.10, distMult: 1.14, hold: 5.5 },
];

// Pure/testable auto-camera rig for Chase view: slowly cycles tail -> flank -> bow.
// User drag yields immediately and holds off for 8.0 s after release before resuming.
export function chaseCameraRig() {
  let shotIdx = 0;
  let shotAge = 0;
  let side = 1;
  let cooldown = 0;
  let holding = false;
  let blend = 1; // 1 = auto-cam active, 0 = yielded to user
  let yaw = 0, pitch = 0, distMult = 1.0;
  let forced = null;

  function targetShot() {
    if (forced !== null) return forced;
    const base = AUTO_SHOTS[shotIdx];
    return {
      name: base.name,
      yaw: base.name === "tail" ? 0 : base.yaw * side,
      pitch: base.pitch,
      distMult: base.distMult,
    };
  }

  return {
    COOLDOWN_S: 8.0,
    setDragging(active) {
      holding = !!active;
      if (holding) {
        blend = 0;
        cooldown = 8.0;
      } else if (cooldown < 8.0) {
        cooldown = 8.0;
      }
    },
    touch() {
      blend = 0;
      cooldown = 8.0;
    },
    force(name) {
      if (!name || name === "auto") { forced = null; return; }
      const hit = AUTO_SHOTS.find(s => s.name === name);
      if (hit) {
        forced = { name: hit.name, yaw: hit.yaw, pitch: hit.pitch, distMult: hit.distMult };
        yaw = hit.yaw; pitch = hit.pitch; distMult = hit.distMult;
        blend = 1; cooldown = 0; holding = false;
      }
    },
    reset() {
      shotIdx = 0; shotAge = 0; cooldown = 0; holding = false;
      yaw = 0; pitch = 0; distMult = 1.0; blend = 1; forced = null;
    },
    update(dt, { enabled = true } = {}) {
      const step = Math.max(0, Math.min(0.25, dt || 0));
      if (!enabled) {
        const k = 1 - Math.exp(-6 * step);
        yaw += (0 - yaw) * k;
        pitch += (0 - pitch) * k;
        distMult += (1 - distMult) * k;
        return { name: "tail", yaw, pitch, distMult, weight: 0, cooldown };
      }
      if (holding) {
        cooldown = 8.0;
        blend = 0;
      } else if (cooldown > 0) {
        cooldown = Math.max(0, cooldown - step);
        blend = 0;
      } else {
        blend = Math.min(1, blend + step * 0.45);
        if (forced === null) {
          shotAge += step;
          if (shotAge >= AUTO_SHOTS[shotIdx].hold) {
            shotAge = 0;
            shotIdx = (shotIdx + 1) % AUTO_SHOTS.length;
            if (shotIdx === 1) side = -side;
          }
        }
      }
      const tgt = targetShot();
      const ty = tgt.yaw * blend;
      const tp = tgt.pitch * blend;
      const td = 1 + (tgt.distMult - 1) * blend;
      const k = holding ? 1 : (1 - Math.exp(-(blend > 0 ? 1.35 : 8.5) * step));
      yaw += (ty - yaw) * k;
      pitch += (tp - pitch) * k;
      distMult += (td - distMult) * k;
      return { name: blend > 0.05 ? tgt.name : "manual", yaw, pitch, distMult, weight: blend, cooldown };
    },
  };
}

export function chaseRotation(){
  const previous = new T.Quaternion(), relative = new T.Quaternion();
  let reset = true;
  return {
    reset(){reset=true},
    update(q, drag, dt, snap) {
      if(reset || snap || previous.angleTo(q)>.65)previous.copy(q);
      else previous.slerp(q,1-Math.exp(-10*dt));
      reset=false;
      return relative.copy(q).invert().multiply(previous).multiply(drag);
    }
  };
}

export async function loadHull(id,{low}={}){
  await import("../craft-models.js");
  const {parse,unpack}=window.SkyCraftFiles;
  const wantLo=low!=null?Boolean(low):(typeof matchMedia==="function"&&(matchMedia("(pointer: coarse)").matches||matchMedia("(max-width: 639.98px)").matches));
  const [model,rig]=await Promise.all(["hull","rig.json"].map(async slot=>{
    if(slot==="rig.json"){
      const res=await fetch("./assets/starflight/fleet/rig.json");
      if(!res.ok)throw new Error("Missing rig.json");
      return (await res.json())[id];
    }
    if(wantLo){
      let loRes=null;
      try{
        loRes=await fetch("./assets/starflight/fleet/"+id+"-lo.skm");
      }catch(_){/* fallback to desktop hull */}
      if(loRes && loRes.ok)return await unpack(await loRes.arrayBuffer());
    }
    const res=await fetch("./assets/starflight/fleet/"+id+".skm");
    if(!res.ok)throw new Error("Missing "+id+".skm");
    return await unpack(await res.arrayBuffer());
  }));
  const [mesh]=parse(model,{vertexColors:true}).prims;
  const geo=new T.BufferGeometry();
  for (const [k,size] of [["position",3],["normal",3],["uv",2],["color",4]]) {
    geo.setAttribute(k,new T.BufferAttribute(mesh[k],size));
  }
  geo.setIndex(new T.BufferAttribute(mesh.index,1));

  return {geo,rig};
}

export async function exterior(id, matId){
  const {geo,rig}=await loadHull(id);
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(50,1,.5,110);
  const sun={value:new T.Vector3()}, light={value:new T.Vector3()}, power={value:0};
  const cat=globalThis.SkyFleetCatalog;
  const initMat=cat?cat.getMaterial(matId||cat.loadSavedMaterial()):{color:[.46,.76,.74],accent:[.92,.62,.22],metalness:.62,roughness:.26,nacre:1};
  const matTint={value:new T.Vector3(...initMat.color)};
  const matAccent={value:new T.Vector3(...initMat.accent)};
  const matMetal={value:initMat.metalness};
  const matRough={value:initMat.roughness};
  const matNacre={value:initMat.nacre};
  const surface=surfaceSignals();
  const hull=new T.ShaderMaterial({
    uniforms:{sun,light,power,matTint,matAccent,matMetal,matRough,matNacre,...surface.uniforms},vertexColors:true,side:T.DoubleSide,
    vertexShader:`
      varying vec3 n,p,paint;
      varying float kind;
      void main(){
        n=normal; p=position; paint=color.rgb; kind=uv.x;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 n,p,paint;
      varying float kind;
      ${nacre}
      uniform vec3 sun,light,matTint,matAccent;
      uniform float power,matMetal,matRough,matNacre;
      void main(){
        vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
        vec3 V=normalize(cameraPosition-p), R=reflect(-V,N);
        vec3 H=normalize(V+sun);
        float grazing=pow(1.-max(0.,dot(V,N)),3.5);
        vec3 bounce=mix(vec3(.025,.058,.12),vec3(.16,.24,.36),.5+.5*N.y);
        float direct=max(0.,dot(N,sun));
        float shininess=mix(26.,150.,1.-matRough);
        float glint=pow(max(0.,dot(N,H)),kind>19.?140.:shininess)*mix(.35,1.25,matMetal);
        vec3 reflected=vec3(.16,.38,.72)*smoothstep(-.3,.3,R.y)+vec3(.26,.22,.16)*pow(max(0.,dot(R,sun)),14.);
        float seam=abs(p.y);
        float occlusion=(1.-smoothstep(.65,1.32,seam))*smoothstep(1.2,5.,p.z);
        float cavity=clamp(dot(paint,vec3(.333))*1.45,.28,1.08);
        // Irregular staggered aerospace panel seams (non-uniform chord lengths along Z)
        float rowId=floor(p.z*.42+sin(p.x*1.7)*.18);
        float zOff=fract(sin(rowId*12.9898)*43.5453)*.65;
        vec2 p1=abs(fract(vec2(p.x*.95+zOff,p.z*.55+zOff*.35))-.5);
        vec2 p2=abs(fract(vec2(p.x*2.1,p.z*1.35))-.5);
        float seamLine=max(smoothstep(.468,.496,max(p1.x,p1.y)),smoothstep(.482,.498,max(p2.x,p2.y))*.55);
        float panelAO=1.-seamLine*.28;
        float tileVar=.92+.14*fract(sin(dot(floor(vec2(p.x*.95+zOff,p.z*.55)),vec2(12.9898,78.233)))*43758.5453);
        vec3 baseCol=pow(max(matTint,vec3(.001)),vec3(2.2))*cavity*tileVar;
        float effMetal=matMetal;
        float effRough=matRough;
        if(kind>.5&&kind<1.5){
          // Class 1: flexible dark membrane / bellows (satin dielectric, distinct from armor plates)
          baseCol*=0.36; effMetal=min(matMetal,.18); effRough=max(matRough,.58);
        }
        if(kind>1.5&&kind<3.){
          // Class 2: metallic accent alloy ridges
          baseCol=pow(max(matAccent,vec3(.001)),vec3(2.2))*cavity;
          effMetal=max(matMetal,.82); effRough=min(matRough,.24);
        }
        // Aft thermal scorch / heat tint transition near engine cowlings
        float heat=smoothstep(5.2,8.8,p.z);
        vec3 heatTint=mix(vec3(1.),vec3(.78,.72,.84),heat*.55);
        vec3 c=mix(baseCol*(.22+direct*.98),shellLight(p,paint,kind,grazing,direct),matNacre);
        c*=heatTint*(bounce+light*.92)*(.92-.24*occlusion)*panelAO;
        c+=vec3(.02,.11,.24)*power*smoothstep(5.8,8.2,p.z)*exp(-seam*seam);
        float locShin=mix(24.,170.,1.-effRough);
        float locGlint=pow(max(0.,dot(N,H)),kind>19.?160.:locShin)*mix(.28,1.35,effMetal);
        c+=reflected*grazing*mix(.22,.72,effMetal)+light*locGlint*.24;
        if(abs(kind-20.)<.4) c=reflected*(.38+grazing*1.35)+light*glint*1.8+vec3(.015,.045,.08);
        if(abs(kind-21.)<.4) c=vec3(.20,.64,1.65)*(.38+2.8*power);
        if(abs(kind-22.)<.4) c=paint*2.5;
        if(abs(kind-23.)<.4){
          // Class 23: bare brushed refractory alloy (RCS pods, docking collar, antennas, nozzle lip).
          // Cap grazing glint on thin seam bevels so no harsh white vertical slivers pop on dark carbon hulls.
          vec3 bare=vec3(.48,.52,.58)*cavity*mix(vec3(1.),vec3(.88,.68,.54),heat*.75);
          vec3 bBlue=mix(bare,vec3(.34,.40,.58),smoothstep(6.8,8.9,p.z)*.35);
          c=(bBlue*(.22+direct*.96)*light+reflected*(.22+grazing*.48)+light*pow(max(0.,dot(N,H)),96.)*.52)*panelAO;
        }
        if(abs(kind-24.)<.4){
          // Class 24: matte dark ceramic/carbon heat-shield tiles (belly, gear bays, nozzle shroud)
          vec2 tUv=abs(fract(vec2(p.x*3.4,p.z*2.8))-.5);
          float tSeam=smoothstep(.44,.495,max(tUv.x,tUv.y));
          float tVar=.84+.32*fract(sin(dot(floor(vec2(p.x*3.4,p.z*2.8)),vec2(39.346,11.135)))*43758.5);
          vec3 tileCol=vec3(.024,.026,.032)*tVar*(1.-tSeam*.45);
          c=tileCol*(.18+direct*.92)*light+reflected*grazing*.12;
        }
        c=c*(1.+c*.45)/(1.+c);
        gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(.4545)),1.);
      }`
  });
  scene.add(new T.Mesh(geo,hull));
  function setMaterial(nextId){
    if(!cat)return;
    const m=cat.getMaterial(nextId);
    matTint.value.set(...m.color);
    matAccent.value.set(...m.accent);
    matMetal.value=m.metalness;
    matRough.value=m.roughness;
    matNacre.value=m.nacre;
  }
  // One subtle glow billboard and Mach-shock plume at each engine mouth (no aft blowout!).
  const uTime={value:0};
  const glow=new T.ShaderMaterial({
    uniforms:{power},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv-.5;
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float power;
      varying vec2 v;
      void main(){
        float r=dot(v,v);
        float p=clamp(power,0.,1.35);
        float a=exp(-r*72.)*.20+exp(-r*250.)*.52;
        float lvl=mix(.02,.48,smoothstep(0.,.95,p));
        gl_FragColor=vec4(mix(vec3(.14,.46,1.),vec3(.48,.82,1.),clamp(p*.55,0.,1.)),a*lvl);
      }`
  });
  const plume=new T.ShaderMaterial({
    uniforms:{power,uTime},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:`
      uniform float power;
      varying float age, edge;
      void main(){
        vec3 p=position;
        age=position.z;
        float len=mix(.12,5.8,clamp(power,0.,1.35));
        float flare=mix(.52,1.12,clamp(power,0.,1.2));
        p.xy*=mix(.92,flare,age);
        p.z*=len;
        vec4 q=modelViewMatrix*vec4(p,1.);
        edge=abs(dot(normalize(normalMatrix*normal),normalize(q.xyz)));
        gl_Position=projectionMatrix*q;
      }`,
    fragmentShader:`
      varying float age,edge;
      uniform float power,uTime;
      void main(){
        float root=smoothstep(0.0,0.16,age);
        float mach=0.74+0.26*pow(max(0.,sin(age*26.-uTime*34.)),4.)*smoothstep(0.08,0.24,age)*(1.-age);
        float core=exp(-age*3.5);
        float rim=pow(edge,1.35);
        float a=pow(1.-clamp(age,0.,1.),1.65)*root*(.10+1.15*rim)*mach*clamp(power,0.,1.35);
        vec3 col=mix(vec3(.42,.88,1.),vec3(.07,.28,.98),age)+vec3(.30,.46,.75)*core*clamp(power,0.,1.);
        gl_FragColor=vec4(col,a);
      }`
  });
  const plane=new T.PlaneGeometry(rig.nozzleRadius*4.8,rig.nozzleRadius*4.8);
  const nozzle=new T.CylinderGeometry(.18,rig.nozzleRadius*.79,1,24,1,true);
  nozzle.rotateX(Math.PI/2);
  nozzle.translate(0,0,.5);
  for(const at of rig.engines){
    for(const obj of [new T.Mesh(plane,glow),new T.Mesh(nozzle,plume)]){
      obj.position.fromArray(at);
      obj.position.z+=.08;
      scene.add(obj);
    }
  }
  const inv=new T.Quaternion();
  let attached=null;
  let lastDemand=0, surge=0;
  function draw(r,aspect,ship,rot,axes,warp,dt,mantle,clock,inspect=false,nearLayer=null,camOpts=null){
    const want=!inspect&&nearLayer?nearLayer:null;
    if(attached!==want){
      if(attached)scene.remove(attached);
      attached=want;
      if(attached)scene.add(attached);
    }
    surface.update(mantle,clock);
    uTime.value=clock||0;
    const body=ship.closest();
    const nearStar=body.type==="star" && ship.position.distanceTo(body.pos)<body.unit*100;
    inv.copy(ship.orientation).invert();
    if(nearStar){
      sun.value.subVectors(body.pos,ship.position).normalize();
      const warm=/^[MK]/.test(body.spectrum);
      light.value.set(2.2,warm?1.15:1.92,warm ? .62:2.5);
    }else{
      sun.value.copy(sunlight);
      light.value.set(1.26,1.12,.94);
    }
    sun.value.applyQuaternion(inv);
    // Real thrust demand: high during powered burn/acceleration/braking, low idle while coasting or stationary.
    const c=ship.course;
    const phase=c?.state?.phase;
    const burning=!!c && (phase==="rise"||phase==="fall"||!phase);
    const manual=Math.max(0,axes?.thrust||0);
    const demand=Math.max(manual,burning?(c.mode==="real"?.88:.76):.0,warp>0?warp*1.35:0);
    const ramp=demand-lastDemand;
    if(ramp>0.04)surge=Math.min(1,surge+ramp*1.4);
    lastDemand=demand;
    surge*=Math.exp(-3.2*dt);
    power.value+=(demand-power.value)*(1-Math.exp(-7*dt));
    camera.aspect=aspect;
    camera.fov=aspect<1?60:47;
    camera.updateProjectionMatrix();
    camera.quaternion.copy(rot);
    const distMult=(camOpts && camOpts.distMult) ? Math.max(1,camOpts.distMult) : 1;
    const isShort=typeof innerHeight==="number" && innerHeight<500;
    const portrait=aspect<1;
    // Frame generously on narrow/short screens and push ship cleanly clear of #watch (bottom-left) & #cameras (bottom-center).
    const baseDist=portrait ? Math.max(44,29/Math.max(.35,aspect)) : isShort ? Math.max(38,24/aspect) : Math.max(34,(id==="mobula"?25:19)/aspect);
    const distance=baseDist*distMult;
    const offset=portrait ? -0.10 : isShort ? -0.02 : (c ? 0.045 : 0.075);
    const watchShift=(c && !portrait && !isShort) ? -0.105 : 0;
    const shoulder=(portrait||isShort) ? 0 : Math.max(0,Math.min(.22,(aspect-1)*.22))+watchShift;
    camera.position.set(distance*shoulder,distance*offset,distance).applyQuaternion(rot);
    // Subtle engine vibration strictly during active thrust/ramp-up; zero when coasting or calm.
    const shakeAmp=(!inspect && !(camOpts && camOpts.calm) && demand>0.18)
      ? Math.min(0.085, (0.022*demand + 0.05*surge)) : 0;
    if(shakeAmp>0){
      const t=(clock||0)*58;
      camera.position.x+=Math.sin(t*1.31)*shakeAmp;
      camera.position.y+=Math.cos(t*1.97)*shakeAmp*0.72;
    }
    if(inspect){
      // Fixed macro lens between the two rings. Keep the tear in focus on narrow screens.
      camera.position.set(2.1,1.72+Math.max(6.2,5.25/aspect),1.48);
      camera.lookAt(0,1.72,0);
      sun.value.set(.32,.84,-.43).normalize();
      light.value.set(1.18,1.19,1.13);
    }
    r.clearDepth();
    r.render(scene,camera);
  }
  return {draw,setMaterial};
}
