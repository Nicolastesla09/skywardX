import {ease} from "./mission.mjs";
import {loadHull} from "./exterior.mjs";
const T=globalThis.THREE;
const vec=(...a)=>new T.Vector3(...a);
const iron=0x121b24, black=0x030508, edge=0x2e3944, brass=0x995220;
const ice=0xa0eaff,orange=0xffaf46;
function architecture(parent){
  const batches=[[],[]],dummy=new T.Object3D();
  function box(x,y,z,w,h,d,color,lit=false,rz=0,ry=0){
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
    dummy.rotation.set(0,ry,rz);dummy.updateMatrix();
    batches[Number(lit)].push([dummy.matrix.clone(),new T.Color(color)]);
  }
  function finish(){
    batches.forEach((batch,j)=>{
      if(!batch.length)return;
      const mat=j?new T.MeshBasicMaterial():new T.MeshPhongMaterial({shininess:27,specular:0x353e4b});
      const mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,batch.length);
      batch.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
      mesh.frustumCulled=false;
      parent.add(mesh);
    });
  }
  return {box,finish};
}

function deck(root){
  const {box,finish}=architecture(root);
  // Five sloping cross sections of a double-hulled sea platform.
  const levels=[[-20,26,129],[-8,38,162],[-3.1,41,168],[-1.6,45,171],[0,45,171]];
  const shape=levels.flatMap(([y,w,l])=>[
    [-w,y,-l*.77],[-w*.36,y,-l],[w*.36,y,-l],[w,y,-l*.77],[w,y,l*.94],[w*.78,y,l],[-w*.78,y,l],[-w,y,l*.94]
  ]);
  const idx=[];
  for(let i=0;i<32;i++){
    const next=i%8===7?i-7:i+1;
    idx.push(i,next,i+8,i+8,next,next+8);
  }
  for(let i=1;i<7;i++)idx.push(32,32+i,33+i);
  const hull=new T.BufferGeometry();
  hull.setAttribute("position",new T.Float32BufferAttribute(shape.flat(),3));hull.setIndex(idx);
  const panels=hull.toNonIndexed();panels.computeVertexNormals();hull.dispose();
  root.add(new T.Mesh(panels,new T.MeshPhongMaterial({color:iron,side:T.DoubleSide,specular:0x555963})));
  // Deck texture is evaluated in metres. Raised welds and drainage channels catch light.
  const asphalt=new T.ShaderMaterial({vertexShader:`
    varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    varying vec2 p;
    float hash(vec2 a){return fract(sin(dot(a,vec2(41.21,137.03)))*24356.1);}
    float strip(float x,float w){return 1.-smoothstep(w,w+max(.03,fwidth(x)),abs(x));}
    void main(){
      vec2 q=vec2(p.x,abs(p.y));
      if(q.y>131. && abs(q.x)>45.-(q.y-131.)*.73)discard;
      vec2 panel=p/vec2(4.,7.);
      vec2 f=abs(fract(panel)-.5);
      float wear=hash(floor(p*7.));
      float tile=hash(floor(panel));
      vec3 c=mix(vec3(.102,.135,.163),vec3(.21,.24,.255),.28*wear+.72*tile);
      c+=vec3(.09,.048,.031)*smoothstep(-50.,58.,q.x);
      c-=.055*smoothstep(.47,.5,max(f.x,f.y));
      float r=length(p);
      float theta=atan(p.x,p.y);
      float paint=strip(abs(p.x)-12.,.17)*step(.25,fract(p.y*.1))+strip(r-18.,.23)+strip(abs(p.x)-34.,.24);
      paint+=strip(r-11.,1.0)*step(.5,fract(theta*20.+r*.45));
      c=mix(c,vec3(.92,.61,.22),min(paint,1.)*(.64+.28*wear));
      c*=.32+.68*smoothstep(6.,14.,r);
      c*=.22+.78*smoothstep(4.,15.,length(p-vec2(-11.,0.)));
      c*=.46+.54*smoothstep(13.,27.,length((p-vec2(-23.,62.))*vec2(1.,.57)));
      if(r<8.)c=vec3(.018,.03,.042)+.09*strip(fract(p.x*.73)-.5,.05);
      gl_FragColor=vec4(c,1.);
    }`});
  const ground=new T.Mesh(new T.PlaneGeometry(89.94,328),asphalt);
  ground.rotation.x=-Math.PI/2;ground.position.y=.042;root.add(ground);
  for(const s of [-1,1]){
    for(let j=0;j<53;j++){
      const z=-122+j*5.18;
      box(s*40.6,-3.72,z,.59,2.2,4.91,black);
      box(s*41,-3.32,z,.55,.23,3.9,j%4===2?orange:ice,true);
      box(s*44,.62,z,.1,1.3,.1,edge);
      box(s*44,1.2,z,.12,.12,5.21,edge);
      box(s*41,.07,z,.34,.09,3.9,j%5?edge:orange,j%5===0);
      box(s*30,.035,z,.28,.04,4.2,brass);
      box(s*26,.04,z,1.4,.08,.17,0x929b9d);
      if(j%5===0){
        box(s*42.3,-6,z,4.4,2.98,16,black);
        box(s*42.7,-7.5,z,5.2,.45,16,edge);
        for(let k=-3;k<4;k++)box(s*44.7,-5.7,z+2*k,.25,2.9,.4,edge);
      }
      if(j%3===0){
        box(s*37,.35,z,4,.73,8,black);
        box(s*37,.78,z,3.8,.21,7.82,edge);
        box(s*37,.92,z,.6,.04,6.1,brass);
      }
    }
    box(s*9,.05,0,.14,.1,252,edge);
    for(let j=0;j<30;j++)box(s*10,.11,-113+j*8,.36,.1,.96,ice,true);
  }
  // A stepped island, bridge glass, observation deck, radar and signal aerials.
  const tower=[[0,11,18,43,-69],[11,7,14,31,-65],[18,3.1,20,38,-66],[21.1,2.6,22,37,-66],[23.7,2,15,28,-64],[25.7,5,7,12,-59]];
  tower.forEach(([floor,h,w,d,z],j)=>{
    const x=-23+.51*j,y=floor+h/2;
    box(x,y,z,w,h,d,iron);
    box(x,floor+h,z,w+.71,.33,d+.6,edge);
    if(j===3||j===2||j===0){
      const glass=floor+h-.98;
      box(x,glass,z,w+.12,1.24,d+.35,black);
      for(let i=0;i<22;i++)box(x+w/2+.1,glass,z+d*(i/22-.47),.09,.6,d/28,i%4?ice:orange,true);
      for(let i=0;i<13;i++)box(x+w*(i/13-.46),glass,z+d/2+.29,w/17,.6,.06,j%3?ice:orange,true);
    }
  });
  for(let i=0;i<6;i++){
    box(-13.6,5,-84+i*6,.89,10,1.3,edge);
    box(-12.7,5,-84+i*6,.63,9,.75,black);
  }
  const dome=new T.MeshPhongMaterial({color:0x919598});
  for(const z of [-71,-48]){
    box(-21,27,z,3.6,4,3.6,black);
    const radar=new T.Mesh(new T.SphereGeometry(2.68,18,14),dome);
    radar.position.set(-21,30,z);root.add(radar);
  }
  for(let i=-2;i<=2;i++){
    const z=-56+i*4,h=21-Math.abs(i)*5;
    box(-22,30+h/2,z,.35,h,.35,edge);
    box(-22,30+h,z,.45,.5,.45,0xff4932,true);
  }
  box(-22,39,-56,10,.72,.6,iron);
  for(const s of [-1,1])for(let i=0;i<8;i++){
    box(-11,3.4+5.75*i,s*3.84,1.24,.68,9.2,brass,false,0,-.1);
    box(-14.6,3.4+5.75*i,s*3.84,8.1,.63,.75,edge,false,(i%2?1:-1)*.74);
    box(-19.1,23,s*3.84,1.22,46,1.5,iron);
  }
  for(let i=0;i<4;i++)box(-22,33+1.4*i,-56,7-i,.24,.35,edge);
  // Centipede spine, hydraulic truss and service lanes.
  for(const s of [-1,1]){
    box(-11,25,s*3.7,1.4,50,1.3,edge);
    box(-11,25,s*4.4,.55,49,.24,brass);
    for(let i=0;i<9;i++){
      box(-11,2+i*5.75,s*3.7,1.2,.66,9,iron);
      box(-11,3+i*5.75,s*4.6,.24,.75,.37,orange,true);
    }
  }
  box(-11,25,0,3.6,50,6.7,iron);
  for(let i=0;i<7;i++){
    box(-13.2,4+6.3*i,0,1,.9,8,edge);
    box(-11,3.6+i*6.3,0,4,.4,11,brass);
  }
  for(let i=0;i<60;i++){
    const a=i*Math.PI/30,x=Math.sin(a),z=Math.cos(a);
    box(x*15,.22,z*15,1.49,.44,1.23,black,false,0,a);
    box(x*15,.5,z*15,1.25,.1,.27,i%5?brass:orange,true,0,a);
    box(x*21,.094,z*21,1.8,.1,.21,edge,false,0,a);
  }
  finish();
}

function clamps(root){
  const hinges=[];
  const joint=new T.CylinderGeometry(1,1,1.4,14);
  const mat=new T.MeshPhongMaterial({color:brass,shininess:54});
  for(const s of [-1,1])for(let i=0;i<7;i++){
    const pivot=new T.Group(),elbow=new T.Group();
    root.add(pivot);pivot.position.set(-10,7.6+i*5.45,s*3.6);
    const reach=[4.6,5.3,5.9,6.1,6.0,5.4,4.9][i];
    const upper=architecture(pivot);
    upper.box(3,.07,s*2.02,7.95,1.12,1.4,edge,false,0,-s*.56);
    upper.box(3,.68,s*2,6.87,.31,.52,brass,false,0,-s*.56);
    upper.finish();
    pivot.add(elbow);elbow.position.set(6.24,0,s*4.01);
    const end=architecture(elbow);
    end.box(2,0,0,4,1.23,1.11,iron);
    end.box(2,0,s*.59,3.56,.16,.12,orange,true);
    end.box(4.3,0,s*(reach-7.63)*.5,1.45,1.08,7.63-reach+.34,edge);
    end.box(4.3,0,s*(reach-7.63),1.86,1.85,.75,black);
    end.box(5.26,0,s*(reach-7.63),.12,.78,.7,orange,true);
    end.finish();
    elbow.add(new T.Mesh(joint,mat));hinges.push({pivot,elbow,s,i});
  }
  return t=>{
    for(const {pivot,elbow,s,i} of hinges){
      const a=1.24+i*.167,k=ease(a,a+.62,t);
      pivot.rotation.y=-s*1.35*k;
      elbow.rotation.y=-s*.83*k;
    }
  };
}

export async function asteria(scene){
  const base=new T.Group();
  scene.add(base);
  deck(base);
  const release=clamps(base);
  const {geo}=await loadHull("elytra");
  const craft=new T.Group();
  const skin=new T.MeshPhongMaterial({vertexColors:true,shininess:65,specular:0x667787,side:T.DoubleSide});
  skin.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec3 plate;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n plate=position;");
    shader.fragmentShader="varying vec3 plate;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float angle=atan(plate.x,plate.y);
      vec2 p=vec2(angle*5.09,plate.z*1.46);
      vec2 a=abs(fract(p)-.5);
      float patina=fract(sin(dot(floor(p),vec2(83.2,42.2)))*7039.);
      float joints=1.-smoothstep(.0,max(.016,fwidth(p.x)),.5-max(a.x,a.y));
      diffuseColor.rgb*=.67+.29*patina-.24*joints;
      if(plate.y<-.05 && abs(angle)>1.79)diffuseColor.rgb*=.58;
      if(abs(plate.z-3.74)<.13)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.24,.041),.88);
    `);
  };
  craft.add(new T.Mesh(geo,skin));
  craft.scale.setScalar(3.42);scene.add(craft);
  const lamp=new T.PointLight(0xffac53,0,57);scene.add(lamp);
  const key=new T.DirectionalLight(0xffdaa6,1.52);
  key.position.set(-.26,.24,-.92);scene.add(key,new T.HemisphereLight(0xb2d9ff,0x596482,.83));
  const rim=new T.DirectionalLight(0x96bdfb,.35);rim.position.set(.86,.5,.2);scene.add(rim);
  const plume=new T.Mesh(new T.CylinderGeometry(1.13,2.36,1,32,1,true),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{clock:{value:0}},vertexShader:`
      varying float side;
      varying vec2 v;void main(){v=uv;vec4 mv=modelViewMatrix*vec4(position,1.);
      side=abs(dot(normalize(normalMatrix*normal),normalize(mv.xyz)));gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`
      uniform float clock;varying vec2 v;varying float side;
      void main(){
        float f=sin(v.y*61.+clock*54.+sin(28.*v.x+clock*14.));
        gl_FragColor=vec4(mix(vec3(1.,.27,.05),vec3(.62,.83,1.),v.y),(.88+.12*f)*pow(v.y,1.1)*smoothstep(.04,.75,side));
      }`}));
  plume.rotation.x=-Math.PI/2;craft.add(plume);
  const mist=new T.Group();base.add(mist);
  const rng=window.FilmKit.rng(193);
  const smoke=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){
      v=uv-.5;
      vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
      p.xy+=position.xy*length(modelMatrix[0].xyz);
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader:`varying vec2 v;void main(){float a=1.-smoothstep(.02,.48,length(v));gl_FragColor=vec4(.88,.82,.75,a*.33);}`});
  const quad=new T.PlaneGeometry(1,1);
  for(let j=0;j<46;j++){
    const particle=new T.Mesh(quad,smoke);
    particle.userData={u:rng(),a:rng()*6.28,h:rng()};
    mist.add(particle);
  }
  return {base,craft,animate(state,time){
    const {t,burn,km}=state;
    release(t);
    base.visible=km<.45;
    plume.visible=burn>.01;plume.scale.y=11*burn;
    plume.position.z=7.72+plume.scale.y/2;
    plume.material.uniforms.clock.value=time;
    lamp.position.set(0,5+km*1000,0);
    lamp.intensity=burn*(4+.4*Math.sin(time*45));
    mist.visible=t>2.35;
    for(const obj of mist.children){
      const {u,a,h}=obj.userData,k=(u+time*.42)%1,d=k*44;
      obj.position.set(Math.sin(a)*d,1+k*8*h,Math.cos(a)*d);
      obj.scale.setScalar(27*Math.sin(Math.PI*k)*ease(2.35,3.5,t));
    }
  }};
}
