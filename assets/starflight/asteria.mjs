import {nacre,surfaceSignals} from "./nacre.mjs";
import {ease} from "./mission.mjs";
import {loadHull} from "./exterior.mjs";
const T=globalThis.THREE;
const iron=0x16222e, black=0x04070c, edge=0x3f4e5e, brass=0xb56d2c;
const ice=0x8eeeff, orange=0xffb148, cryoWhite=0xcdd7e0;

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
      const mat=j?new T.MeshBasicMaterial():new T.MeshPhongMaterial({shininess:52,specular:0x607285});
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
  root.add(new T.Mesh(panels,new T.MeshPhongMaterial({color:iron,side:T.DoubleSide,shininess:46,specular:0x6d7d90})));
  // Deck texture is evaluated in metres. Raised welds, drainage channels, and forward helipad H.
  const asphalt=new T.ShaderMaterial({vertexShader:`
    varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    varying vec2 p;
    float hash(vec2 a){return fract(sin(dot(a,vec2(41.21,137.03)))*24356.1);}
    float strip(float x,float w){return 1.-smoothstep(w,w+max(.04,0.12),abs(x));}
    void main(){
      vec2 q=vec2(p.x,abs(p.y));
      if(q.y>131. && abs(q.x)>45.-(q.y-131.)*.73)discard;
      vec2 panel=p/vec2(4.,7.);
      vec2 f=abs(fract(panel)-.5);
      float wear=hash(floor(p*7.));
      float tile=hash(floor(panel));
      vec3 c=mix(vec3(.098,.134,.168),vec3(.225,.262,.288),.28*wear+.72*tile);
      c+=vec3(.095,.052,.034)*smoothstep(-50.,58.,q.x);
      c-=.06*smoothstep(.465,.5,max(f.x,f.y));
      float r=length(p);
      float theta=atan(p.x,p.y);
      float paint=strip(abs(p.x)-12.,.17)*step(.25,fract(p.y*.1))+strip(r-18.,.26)+strip(abs(p.x)-34.,.25);
      paint+=strip(r-11.,1.0)*step(.5,fract(theta*20.+r*.45));
      // Forward helipad circle & crisp H
      vec2 hp=p-vec2(14.,-86.);
      float hr=length(hp);
      paint+=strip(hr-10.5,.38);
      float hBar=(strip(abs(hp.x)-3.2,.45)*step(abs(hp.y),5.2))+(strip(hp.y,.48)*step(abs(hp.x),3.2));
      c=mix(c,vec3(.96,.66,.24),min(paint,1.)*(.72+.22*wear));
      c=mix(c,vec3(.92,.95,.98),min(hBar,1.)*.82);
      c*=.34+.66*smoothstep(6.,14.,r);
      c*=.24+.76*smoothstep(4.,15.,length(p-vec2(-11.,0.)));
      c*=.50+.50*smoothstep(13.,27.,length((p-vec2(-23.,62.))*vec2(1.,.57)));
      if(r<8.)c=vec3(.018,.03,.042)+.09*strip(fract(p.x*.73)-.5,.05);
      gl_FragColor=vec4(c,1.);
    }`});
  const ground=new T.Mesh(new T.PlaneGeometry(89.94,328),asphalt);
  ground.rotation.x=-Math.PI/2;ground.position.y=.042;root.add(ground);

  const guideLights=[];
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
  // Stepped command island, bridge glass, observation decks, rotating radar dishes & aviation beacons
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
  const dome=new T.MeshPhongMaterial({color:0xaeb6bf,shininess:64,specular:0xffffff});
  const dishMat=new T.MeshPhongMaterial({color:0xc9d2db,shininess:70,specular:0xffffff});
  const rotors=[];
  for(const z of [-71,-48]){
    box(-21,27,z,3.6,4,3.6,black);
    const radar=new T.Mesh(new T.SphereGeometry(2.68,20,14),dome);
    radar.position.set(-21,30,z);root.add(radar);
    // Rotating secondary radar bar above each radome
    const rotor=new T.Group();
    rotor.position.set(-21,33.3,z);
    const bar=new T.Mesh(new T.BoxGeometry(5.6,0.52,0.85),dishMat);
    const mast=new T.Mesh(new T.CylinderGeometry(0.32,0.45,1.6,12),dishMat);
    mast.position.y=-0.6;
    rotor.add(bar,mast);
    root.add(rotor);
    rotors.push(rotor);
  }
  // Pulsing red tower beacons
  const beaconMat=new T.MeshBasicMaterial({color:0xff4932});
  const beacons=[];
  for(let i=-2;i<=2;i++){
    const z=-56+i*4,h=21-Math.abs(i)*5;
    box(-22,30+h/2,z,.35,h,.35,edge);
    const bMesh=new T.Mesh(new T.SphereGeometry(0.48,10,8),beaconMat);
    bMesh.position.set(-22,30+h,z);
    root.add(bMesh);
    beacons.push(bMesh);
  }
  box(-22,39,-56,10,.72,.6,iron);
  // 4 corner launch-pad floodlight truss towers + additive volumetric light cones
  const coneMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{uGlow:{value:1}},
    vertexShader:`varying vec2 vUv;varying float vN;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vN=abs(dot(normalize(normalMatrix*normal),normalize(mv.xyz)));gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform float uGlow;varying vec2 vUv;varying float vN;void main(){float a=pow(vUv.y,1.8)*pow(vN,1.3)*0.16*uGlow;gl_FragColor=vec4(1.0,0.88,0.68,a);}`,
  });
  const coneGeo=new T.CylinderGeometry(0.45,9.5,38,16,1,true);
  for(const [tx,tz] of [[24,24],[24,-24],[-24,26],[-24,-26]]){
    box(tx,14,tz,1.35,28,1.35,edge);
    box(tx,14,tz,0.6,27.5,2.1,iron);
    box(tx,28.4,tz,3.6,1.2,2.8,black);
    box(tx,28.1,tz,3.2,0.55,2.2,0xfff1cc,true);
    const beam=new T.Mesh(coneGeo,coneMat);
    beam.position.set(tx*0.58,15.8,tz*0.58);
    beam.lookAt(0,11,0);
    beam.rotateX(Math.PI/2);
    root.add(beam);
  }
  // 3 white insulated cryogenic LOX/LH2 storage spheres + piping on aft starboard flank
  const cryoMat=new T.MeshPhongMaterial({color:cryoWhite,shininess:82,specular:0xffffff});
  const pipeMat=new T.MeshPhongMaterial({color:0x8c9aa6,shininess:64,specular:0xffffff});
  [44,58,72].forEach((cz,idx)=>{
    const r=idx===1?5.6:4.8;
    const sp=new T.Mesh(new T.SphereGeometry(r,24,16),cryoMat);
    sp.position.set(27,r+1.1,cz);
    root.add(sp);
    box(27,1.4,cz,r*1.3,2.8,r*1.3,iron);
    // Support collar ring
    const col=new T.Mesh(new T.TorusGeometry(r*0.92,0.28,8,20),pipeMat);
    col.rotation.x=Math.PI/2;
    col.position.set(27,r*0.9,cz);
    root.add(col);
  });
  const pipe=new T.Mesh(new T.CylinderGeometry(0.42,0.42,68,12),pipeMat);
  pipe.rotation.x=Math.PI/2;
  pipe.position.set(20,1.2,34);
  root.add(pipe);
  const crossPipe=new T.Mesh(new T.CylinderGeometry(0.38,0.38,24,12),pipeMat);
  crossPipe.rotation.z=Math.PI/2;
  crossPipe.position.set(9,1.2,1);
  root.add(crossPipe);

  // Truss braces & service tower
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
  // Launch pad ring lights + glowing trench deflector
  for(let i=0;i<60;i++){
    const a=i*Math.PI/30,x=Math.sin(a),z=Math.cos(a);
    box(x*15,.22,z*15,1.49,.44,1.23,black,false,0,a);
    box(x*15,.5,z*15,1.25,.1,.27,i%5?brass:orange,true,0,a);
    box(x*21,.094,z*21,1.8,.1,.21,edge,false,0,a);
  }
  const trenchMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{uBurn:{value:0}},
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float uBurn;varying vec2 vUv;void main(){float d=length(vUv-.5)*2.;float core=exp(-d*d*4.5);vec3 col=mix(vec3(0.08,0.16,0.22),vec3(1.5,0.62,0.14),uBurn);gl_FragColor=vec4(col*core*(0.22+1.45*uBurn),core*(0.25+0.75*uBurn));}`,
  });
  const trench=new T.Mesh(new T.CircleGeometry(9.2,32),trenchMat);
  trench.rotation.x=-Math.PI/2;
  trench.position.y=0.14;
  root.add(trench);
  // Sequential beacon ring strips on deck centerline
  for(let i=0;i<6;i++){
    const l=new T.Mesh(new T.BoxGeometry(0.45,0.14,2.2),new T.MeshBasicMaterial({color:ice}));
    l.position.set(14,0.12,-46-i*12);
    root.add(l);
    guideLights.push(l);
  }

  finish();
  return { rotors, beacons, trenchMat, guideLights, coneMat };
}

function clamps(root){
  const hinges=[];
  const joint=new T.CylinderGeometry(1,1,1.4,14);
  const mat=new T.MeshPhongMaterial({color:brass,shininess:64,specular:0xffe4b8});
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

export async function asteria(scene, opts){
  const base=new T.Group();
  scene.add(base);
  const deckFx=deck(base);
  const release=clamps(base);

  const craft=new T.Group();
  const hullSlot=new T.Group();
  craft.add(hullSlot);
  const surface=surfaceSignals();
  const hullCache=new Map();

  let activeShip="elytra";
  let activeMat="titanium";
  let tailZ=7.75;
  let nozzleRadius=1.16;

  // Dual-layer Mach-diamond exhaust plume (outer plasma + inner blue-white shock diamond core)
  const plumeMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{clock:{value:0}},vertexShader:`
      varying float side;
      varying vec2 v;void main(){v=uv;vec4 mv=modelViewMatrix*vec4(position,1.);
      side=abs(dot(normalize(normalMatrix*normal),normalize(mv.xyz)));gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`
      uniform float clock;varying vec2 v;varying float side;
      void main(){
        float f=sin(v.y*61.+clock*54.+sin(28.*v.x+clock*14.));
        float diamond=pow(max(0.,sin(v.y*28.-clock*34.)),4.)*v.y;
        vec3 col=mix(vec3(1.,.32,.06),vec3(.96,.82,.42),v.y*0.65);
        col=mix(col,vec3(.56,.86,1.),pow(v.y,1.4)+diamond*0.45);
        gl_FragColor=vec4(col,(.84+.16*f)*pow(v.y,1.05)*smoothstep(.04,.75,side));
      }`});
  const plume=new T.Mesh(new T.CylinderGeometry(1.13,2.55,1,32,1,true),plumeMat);
  plume.rotation.x=-Math.PI/2;
  const plumeCoreMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{clock:{value:0}},vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float clock;varying vec2 v;void main(){float d=pow(max(0.,sin(v.y*42.-clock*64.)),6.);vec3 c=mix(vec3(1.,0.85,0.45),vec3(0.88,0.96,1.),v.y);gl_FragColor=vec4(c*(1.05+d*1.1),pow(v.y,1.5)*0.85);}`});
  const plumeCore=new T.Mesh(new T.CylinderGeometry(0.46,1.15,1,20,1,true),plumeCoreMat);
  plumeCore.rotation.x=-Math.PI/2;
  craft.add(plume,plumeCore);

  async function setVehicle(shipId, matId){
    const cat=globalThis.SkyFleetCatalog;
    const sid=cat?cat.getShip(shipId).id:"elytra";
    const mid=cat?cat.getMaterial(matId||cat.getShip(sid).defaultMat).id:"titanium";
    activeShip=sid;
    activeMat=mid;
    const shipDef=cat?cat.getShip(sid):{id:"elytra",kind:"skm",scalePad:3.42,tailZ:7.75,nozzleRadius:1.16};
    const matDef=cat?cat.getMaterial(mid):null;

    hullSlot.clear();
    if(shipDef.kind==="rocket" && cat){
      const rObj=cat.buildRocketGroup(T, sid, matDef, { linear:false, power:0.6 });
      hullSlot.add(rObj.group);
      tailZ=rObj.tailZ;
      nozzleRadius=rObj.nozzleRadius;
      craft.scale.setScalar(shipDef.scalePad||3.5);
    } else {
      let cached=hullCache.get(sid);
      if(!cached){
        cached=await loadHull(sid);
        hullCache.set(sid,cached);
      }
      const {geo,rig}=cached;
      let skin;
      if(cat && matDef){
        skin=cat.createHullShaderMaterial(T, matDef, {
          linear:false, vertexColors:true, surfaceUniforms:surface.uniforms,
          sunDir:new T.Vector3(-.26,.24,-.92), power:0.4,
        });
      } else {
        skin=new T.MeshPhongMaterial({vertexColors:true,shininess:36,specular:0x2d4e56,side:T.DoubleSide});
        skin.onBeforeCompile=shader=>{
          Object.assign(shader.uniforms,surface.uniforms);
          const vary="varying vec3 plate; varying float kind;\n";
          shader.vertexShader=vary+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n plate=position;kind=uv.x;");
          shader.fragmentShader=vary+nacre+shader.fragmentShader.replace("#include <color_fragment>",`
            #include <color_fragment>
            if(kind<3.)diffuseColor.rgb=shellLight(plate,diffuseColor.rgb,kind,.32,.85);
          `);
        };
      }
      hullSlot.add(new T.Mesh(geo,skin));
      tailZ=shipDef.tailZ||(rig&&rig.engines&&rig.engines[0]?rig.engines[0][2]:7.75);
      nozzleRadius=(rig&&rig.nozzleRadius)||shipDef.nozzleRadius||1.0;
      craft.scale.setScalar(shipDef.scalePad||3.42);
    }
    const rRatio=Math.max(0.6, nozzleRadius/1.16);
    plume.scale.set(rRatio, plume.scale.y||1, rRatio);
    plumeCore.scale.set(rRatio, plumeCore.scale.y||1, rRatio);
    return { ship:activeShip, mat:activeMat, tailZ, nozzleRadius };
  }

  await setVehicle(opts&&opts.shipId||"elytra", opts&&opts.matId||"titanium");
  scene.add(craft);

  // Golden-hour lighting rig + crisp blue ocean rim + warm launch pad floodlight
  const lamp=new T.PointLight(0xffad52,0,78);scene.add(lamp);
  const padFill=new T.PointLight(0xffdfb0,0.85,84);padFill.position.set(16,22,18);base.add(padFill);
  const key=new T.DirectionalLight(0xffdca8,1.72);
  key.position.set(-.32,.28,-.9);scene.add(key,new T.HemisphereLight(0xbcdfff,0x495b73,.92));
  const rim=new T.DirectionalLight(0x8ec4ff,.62);rim.position.set(.86,.52,.25);scene.add(rim);

  // Exhaust deluge steam cloud
  const mist=new T.Group();base.add(mist);
  const rng=window.FilmKit.rng(193);
  const smoke=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){
      v=uv-.5;
      vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
      p.xy+=position.xy*length(modelMatrix[0].xyz);
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader:`varying vec2 v;void main(){float a=1.-smoothstep(.02,.48,length(v));gl_FragColor=vec4(.9,.85,.78,a*.36);}`});
  const quad=new T.PlaneGeometry(1,1);
  for(let j=0;j<54;j++){
    const particle=new T.Mesh(quad,smoke);
    particle.userData={u:rng(),a:rng()*6.28,h:rng()};
    mist.add(particle);
  }
  // Pre-launch cryogenic LOX boil-off vapour drifting gently downwind
  const cryoGroup=new T.Group();base.add(cryoGroup);
  const cryoMatVap=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv-.5;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec2 v;void main(){float a=(1.-smoothstep(.04,.48,length(v)))*0.24;gl_FragColor=vec4(.88,.95,1.,a);}`});
  for(let j=0;j<20;j++){
    const p=new T.Mesh(quad,cryoMatVap);
    p.userData={u:rng(),y:8+rng()*32,s:5+rng()*8};
    cryoGroup.add(p);
  }

  return {base,craft,setVehicle,animate(state,time,mantle){
    surface.update(mantle,time);
    const {t,burn,km}=state;
    release(t);
    base.visible=km<.45;
    deckFx.rotors.forEach((rot,idx)=>{rot.rotation.y=time*(0.9+idx*0.25);});
    deckFx.beacons.forEach((b,idx)=>{b.visible=((Math.sin(time*3.8+idx*1.1))>-0.25);});
    deckFx.guideLights.forEach((l,idx)=>{const k=Math.sin(time*4.5-idx*0.85);l.scale.y=k>0.4?1.6:0.7;});
    deckFx.trenchMat.uniforms.uBurn.value=burn;
    deckFx.coneMat.uniforms.uGlow.value=Math.max(0.25,1.-km*1.8);

    const rRatio=Math.max(0.6, nozzleRadius/1.16);
    plume.visible=plumeCore.visible=burn>.01;
    plume.scale.set(rRatio, 13.5*burn, rRatio);
    plume.position.z=tailZ+plume.scale.y/2;
    plumeCore.scale.set(rRatio*0.86, 8.2*burn, rRatio*0.86);
    plumeCore.position.z=tailZ+plumeCore.scale.y/2;
    plumeMat.uniforms.clock.value=time;
    plumeCoreMat.uniforms.clock.value=time;

    lamp.position.set(0,5+km*1000,0);
    lamp.intensity=burn*(5.2+.5*Math.sin(time*45));
    mist.visible=t>2.1;
    for(const obj of mist.children){
      const {u,a,h}=obj.userData,k=(u+time*.42)%1,d=k*52;
      obj.position.set(Math.sin(a)*d,1+k*9*h,Math.cos(a)*d);
      obj.scale.setScalar(30*Math.sin(Math.PI*k)*ease(2.1,3.3,t));
    }
    cryoGroup.visible=km<0.04;
    for(const obj of cryoGroup.children){
      const {u,y,s}=obj.userData,k=(u+time*0.22)%1;
      obj.position.set(-2+k*24, y+k*5, 4-k*10);
      obj.scale.setScalar(s*Math.sin(Math.PI*k));
    }
  }};
}
