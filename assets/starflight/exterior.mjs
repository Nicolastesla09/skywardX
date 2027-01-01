import {nacre,surfaceSignals} from "./nacre.mjs";
// Camera and engine coordinates in metres, independent of the galactic position.
// The same relative rotation is used on the sky and the orbit camera.
const T=globalThis.THREE;
const sunlight = new T.Vector3(.803,.548,.234).normalize();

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

export async function loadHull(id){
  await import("../craft-models.js");
  const {parse,unpack}=window.SkyCraftFiles;
  const [model,rig]=await Promise.all([id+".skm","rig.json"].map(async name=>{
    const res=await fetch("./assets/starflight/fleet/"+name);
    if(!res.ok)throw new Error("Missing "+name);
    return name.endsWith(".json")?(await res.json())[id]:await unpack(await res.arrayBuffer());
  }));
  const [mesh]=parse(model,{vertexColors:true}).prims;
  const geo=new T.BufferGeometry();
  for (const [id,size] of [["position",3],["normal",3],["uv",2],["color",4]]) {
    geo.setAttribute(id,new T.BufferAttribute(mesh[id],size));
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
        float cavity=clamp(dot(paint,vec3(.333))*1.45,.32,1.08);
        vec3 pf=abs(fract(vec3(p.x*1.1,p.y*1.1,p.z*.8))-.5);
        float panelAO=1.-smoothstep(.46,.495,max(pf.x,pf.z))*.2;
        vec3 baseCol=pow(max(matTint,vec3(.001)),vec3(2.2))*cavity;
        if(kind>.5&&kind<1.5)baseCol*=0.44;
        if(kind>1.5&&kind<3.)baseCol=pow(max(matAccent,vec3(.001)),vec3(2.2))*cavity;
        vec3 c=mix(baseCol*(.26+direct*.96),shellLight(p,paint,kind,grazing,direct),matNacre);
        c*=(bounce+light*.92)*(.9-.26*occlusion)*panelAO;
        c+=vec3(.03,.18,.38)*power*smoothstep(5.,6.9,p.z)*exp(-seam*seam);
        c+=reflected*grazing*mix(.28,.65,matMetal)+light*glint*.22;
        if(abs(kind-20.)<.4) c=reflected*(.36+grazing*1.2)+light*glint*1.6;
        if(abs(kind-21.)<.4) c=vec3(.2,.62,1.6)*(.55+3.*power);
        if(abs(kind-22.)<.4) c=paint*2.4;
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
  // One fading plume and one camera-facing glow at each engine mouth.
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
        float a=exp(-r*35.)*.46+exp(-r*152.);
        gl_FragColor=vec4(.22,.65,1.,a*(.46+power));
      }`
  });
  const plume=new T.ShaderMaterial({
    uniforms:{power},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:`
      uniform float power;
      varying float age, edge;
      void main(){
        vec3 p=position;
        age=position.z;
        p.z*=3.9*power;
        vec4 q=modelViewMatrix*vec4(p,1.);
        edge=abs(dot(normalize(normalMatrix*normal),normalize(q.xyz)));
        gl_Position=projectionMatrix*q;
      }`,
    fragmentShader:`
      varying float age,edge;
      uniform float power;
      void main(){
        float a=pow(1.-clamp(age,0.,1.),1.7)*(.16+1.5*edge)*power;
        gl_FragColor=vec4(mix(vec3(.45,.92,1.),vec3(.06,.25,1.),age),a);
      }`
  });
  const plane=new T.PlaneGeometry(rig.nozzleRadius*9,rig.nozzleRadius*9);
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
  function draw(r,aspect,ship,rot,axes,warp,dt,mantle,clock,inspect=false,nearLayer=null){
    const want=!inspect&&nearLayer?nearLayer:null;
    if(attached!==want){
      if(attached)scene.remove(attached);
      attached=want;
      if(attached)scene.add(attached);
    }
    surface.update(mantle,clock);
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
    const demand=Math.max(axes.thrust,ship.course ? .78:0,warp);
    power.value+=(demand-power.value)*(1-Math.exp(-7*dt));
    camera.aspect=aspect;
    camera.fov=aspect<1?60:47;
    camera.updateProjectionMatrix();
    camera.quaternion.copy(rot);
    const distance=Math.max(28,(id==="mobula"?21:16)/aspect);
    const offset=aspect<1 ? .19:.119;
    const shoulder=Math.max(0,Math.min(.27,(aspect-1)*.28));
    camera.position.set(distance*shoulder,distance*offset,distance).applyQuaternion(rot);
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
