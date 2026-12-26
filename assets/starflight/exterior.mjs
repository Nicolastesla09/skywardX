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

export async function exterior(id){
  const {geo,rig}=await loadHull(id);
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(50,1,.5,110);
  const sun={value:new T.Vector3()}, light={value:new T.Vector3()}, power={value:0};
  const hull=new T.ShaderMaterial({
    uniforms:{sun,light,power},vertexColors:true,side:T.DoubleSide,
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
      uniform vec3 sun,light;
      uniform float power;
      void main(){
        vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
        vec3 V=normalize(cameraPosition-p), R=reflect(-V,N);
        float grazing=pow(1.-max(0.,dot(V,N)),3.);
        vec3 bounce=mix(vec3(.016,.035,.072),vec3(.14,.2,.31),.5+.5*N.y);
        float direct=max(0.,dot(N,sun));
        float glint=pow(max(0.,dot(R,sun)),kind>19.?110.:38.);
        vec3 reflected=vec3(.14,.34,.63)*smoothstep(-.25,.25,R.y);
        // Soft occlusion at the nacelle roots and a cold spill from each nozzle.
        float seam=abs(p.y);
        float occlusion=(1.-smoothstep(.65,1.32,seam))*smoothstep(1.2,5.,p.z);
        vec3 c=paint*(bounce+light*direct)*(.94-.27*occlusion);
        vec2 panel=vec2(p.z*2.6+p.x*.42,p.x*5.+p.y*4.);
        float seed=fract(sin(dot(floor(panel),vec2(17.27,53.61)))*2243.);
        c*=.52+.57*seed;
        vec2 sub=fract(panel*vec2(3.,2.));
        if(seed<.18 && sub.x<.53 && sub.y<.4) c+=vec3(.96,.67,.32);
        if(seed>.7)c*=.65+.33*step(.33,fract(panel.x*9.));
        c*=.62+.38*smoothstep(-1.2,.87,p.y);
        vec2 edge=abs(fract(panel)-.5);
        float join=smoothstep(.445,.5,max(edge.x,edge.y));
        c*=1.-.18*join*(1.-smoothstep(.13,.52,length(fwidth(panel))));
        c+=vec3(.93,.49,.21)*pow(grazing,2.)*max(0.,dot(N,vec3(-.6,.75,-.25)));
        c+=vec3(.015,.12,.26)*power*smoothstep(5.,6.9,p.z)*exp(-seam*seam);
        c+=reflected*grazing*.7+light*glint*.45;
        if(abs(kind-20.)<.4) c=reflected*(.26+grazing)+light*glint;
        if(abs(kind-23.)<.4) c+=reflected*.36;
        if(abs(kind-21.)<.4) c=vec3(.13,.48,1.)*(.48+3.*power);
        if(abs(kind-22.)<.4) c=paint*2.;
        c=c*(1.+c*.5)/(1.+c);
        gl_FragColor=vec4(pow(c,vec3(.4545)),1.);
      }`
  });
  scene.add(new T.Mesh(geo,hull));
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
  function draw(r,aspect,ship,rot,axes,warp,dt){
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
    r.clearDepth();
    r.render(scene,camera);
  }
  return {draw};
}
