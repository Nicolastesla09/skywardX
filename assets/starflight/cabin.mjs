// A separate, metre-scale camera keeps the canopy steady when the outside scene changes scale.
const T = window.THREE;
export function cockpit() {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(65,1,.02,5);
  const shell = new T.Group();
  const rails = new T.Group();
  shell.add(rails);
  scene.add(shell);
  const sun = new T.DirectionalLight(0xffe1b5,1.1);
  sun.position.set(2,3,1);
  const fill=new T.HemisphereLight(0xb5dfff,0x536682,.46);
  scene.add(sun,fill);
  // Fine brushed grain on the machined surfaces, stable in object space.
  const grain=new Uint8Array(256*256);
  const random=window.FilmKit.rng(44);
  for(let y=0;y<256;y++){
    const band=random()*35;
    for(let x=0;x<256;x++) grain[y*256+x]=160+band+random()*60;
  }
  const texture=new T.DataTexture(grain,256,256,T.RedFormat);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.needsUpdate=true;
  const metal = (color,specular=0x222834) => new T.MeshPhongMaterial({
    color,specular,shininess:42,bumpMap:texture,bumpScale:.0016
  });
  const light = color => new T.MeshBasicMaterial({color});
  const carbon=metal(0x0b0f17), alloy=metal(0x161d28), gasket=metal(0x06090e,0x121822);
  // SkywardX champagne-gold trim with restrained cyan instrument accents.
  const cyan=light(0xdfbc72), amber=light(0xffb556);
  function mesh(g,m,x=0,y=0,z=0,parent=shell) {
    const item=new T.Mesh(g,m);
    item.position.set(x,y,z);
    parent.add(item);
    return item;
  }
  function panel(points,depth,material,z,bevel=.008) {
    const shape = new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    shape.closePath();
    return mesh(new T.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,
      bevelSize:bevel,bevelSegments:3,steps:1}),material,0,0,z);
  }
  const screens=[];
  const bronze=metal(0x5b4937,0x584430);
  // Overhead arch, gaskets and recessed instrument lighting.
  for(const [depth,dy,m] of [[-1.02,0,carbon],[-.988,.018,alloy],[-.963,.045,gasket]]){
    panel([[-1.28,.68],[-.82,.5],[-.44,.553],[.44,.553],[.82,.5],[1.28,.68],[1.28,1],[-1.28,1]]
      .map(([x,y])=>[x,y+dy]),.032,m,depth);
  }
  const halo=new T.MeshBasicMaterial({color:0xdfbc72,transparent:true,opacity:.48});
  for(const sign of [-1,1]){
    const trim=new T.CatmullRomCurve3([new T.Vector3(.45*sign,.55,-.97),new T.Vector3(.76*sign,.49,-1),new T.Vector3(.83*sign,.49,-1)]);
    mesh(new T.TubeGeometry(trim,12,.003,6),halo);
  }
  // SKY-198: enclosed 360° side bulkheads, roof arch, window mullions & lower floor deck so ultrawide/side views never clip into empty void.
  const innerMat = new T.MeshPhongMaterial({ color: 0x090d14, specular: 0x1a202c, shininess: 28, side: T.DoubleSide });
  const roof = mesh(new T.BoxGeometry(3.2, .12, 2.2), innerMat, 0, .92, -.12);
  roof.rotation.x = .08;
  const floorDeck = mesh(new T.BoxGeometry(3.2, .14, 2.2), innerMat, 0, -.79, -.12);
  const rearBulk = mesh(new T.BoxGeometry(3.2, 1.85, .12), innerMat, 0, .06, .92);
  for (const side of [-1, 1]) {
    const sideWall = mesh(new T.BoxGeometry(.10, 1.45, 2.18), innerMat, side * 1.54, -.24, -.12);
    sideWall.rotation.z = side * .12;
    const upperSill = mesh(new T.BoxGeometry(.12, .22, 2.18), alloy, side * 1.42, .66, -.12);
    upperSill.rotation.z = -side * .28;
    const shoulder = mesh(new T.BoxGeometry(.44, .32, 1.85), carbon, side * 1.18, -.54, -.16);
    shoulder.rotation.z = side * .22;
    const trimRail = mesh(new T.BoxGeometry(.02, .016, 1.82), cyan, side * 1.02, -.36, -.18);
    trimRail.rotation.z = side * .22;
    // Side window mullions tying canopy arch smoothly into the wrap-around fuselage.
    for (const mz of [-.86, -.36, .18]) {
      const mullion = mesh(new T.CylinderGeometry(.024, .03, 1.28, 10), alloy, side * 1.28, .22, mz);
      mullion.rotation.z = -side * .28;
      mullion.rotation.x = .08;
    }
    // Curved wing extension panels flanking the front console down to floor level.
    const flank = mesh(new T.BoxGeometry(.65, .72, .08), carbon, side * 1.24, -.54, -1.03);
    flank.rotation.y = -side * .22;
  }
  for (const side of [-1,1]) {
    // Curved canopy rails and inset seals. Vary depth so that looking sideways reveals their profile.
    const path = [[.64,.74,-1.06],[.92,.49,-1.13],[1.035,.09,-1.1],[.94,-.20,-.94],[.79,-.49,-.78]];
    for (const [shift,r,m] of [[0,.041,carbon],[-.043,.011,alloy],[.04,.013,gasket],[-.054,.0025,cyan],[.022,.024,alloy]]) {
      const curve = new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(side*(x+shift),y,z)));
      mesh(new T.TubeGeometry(curve,36,r,12,false),m,0,0,0,rails);
    }
    const spine=new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(side*(x-.02),y,z)));
    for(const u of [.12,.31,.72,.85]){
      const sleeve=mesh(new T.CylinderGeometry(.054,.049,.052,12),u===.72?bronze:alloy,0,0,0,rails);
      sleeve.position.copy(spine.getPoint(u));
      sleeve.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),spine.getTangent(u));
    }
    const brace=new T.CatmullRomCurve3([[.69,-.34,-.91],[.84,-.18,-1.01],[.97,.14,-1.06]].map(([x,y,z])=>new T.Vector3(side*x,y,z)));
    for(const [r,mat] of [[.021,carbon],[.0035,bronze]]){
      mesh(new T.TubeGeometry(brace,16,r,8),mat,-side*(r<.01 ? .022:0),0,0,rails);
    }
    const mirror=points=>points.map(([x,y])=>[x*side,y]);
    panel(mirror([[.21,-.58],[.28,-.42],[.84,-.33],[1.25,-.28],[1.33,-.86],[.18,-.86]]),.08,carbon,-1.06);
    panel(mirror([[.26,-.44],[.29,-.398],[.94,-.296],[1.18,-.285],[1.18,-.32]]),.036,alloy,-.98);
    const deck = new T.Group();
    deck.position.set(side*.52,-.414,-.85);
    deck.rotation.set(-.22,-side*.20,side*.145);
    shell.add(deck);
    const box=(w,h,d,m,x,y,z)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,deck);
    box(.47,.23,.04,gasket,0,0,0);
    box(.436,.208,.035,alloy,0,0,.014);
    box(.402,.186,.025,carbon,0,0,.025);
    const canvas=document.createElement("canvas");
    canvas.width=640;canvas.height=256;
    const texture=new T.CanvasTexture(canvas);
    texture.anisotropy=4;
    texture.encoding=T.sRGBEncoding;
    const face=new T.MeshBasicMaterial({map:texture});
    mesh(new T.PlaneGeometry(.37,.158),face,0,0,.039,deck);
    screens.push({g:canvas.getContext("2d"),texture});
    for(const x of [-.212,.212]) for(const y of [-.096,.096]) {
      mesh(new T.CylinderGeometry(.006,.006,.005,8),gasket,x,y,.033,deck).rotation.x=Math.PI/2;
    }
    for(let i=0;i<7;i++){
      box(.035,.019,.018,carbon,(i-3)*.056,.133,.025);
      box(.023,.004,.002,i===1?amber:i%3?cyan:alloy,(i-3)*.056,.133,.035);
    }
    for(let j=0;j<5;j++){
      box(.03,.014,.024,alloy,side*.265,.09-.042*j,.04);
      box(.019,.003,.003,j===0?amber:gasket,side*.265,.09-.042*j,.053);
    }
  }
  panel([[-.43,-.76],[-.306,-.48],[-.234,-.404],[.234,-.404],[.306,-.48],[.43,-.76]],.09,carbon,-1);
  panel([[-.27,-.5],[-.218,-.433],[.218,-.433],[.27,-.5]],.016,alloy,-.91);
  mesh(new T.BoxGeometry(.30,.004,.012),cyan,0,-.453,-.884);
  // Collimated scale. A transparent instrument is fixed to the ship, not the screen.
  const combiner=document.createElement("canvas");
  combiner.width=1000;combiner.height=530;
  const hologram=new T.CanvasTexture(combiner);
  const glass=new T.MeshBasicMaterial({map:hologram,transparent:true,depthWrite:false,opacity:.76});
  mesh(new T.PlaneGeometry(1.44,.76),glass,0,0,-.88);
  let last=-1;
  function display(t,ship,range,speed,label,launch=null){
    if(t>=last && t-last<.11)return;
    last=t;
    const accent=launch?"#94eafa":ship.craft.color;
    cyan.color.set(accent).multiplyScalar(.58);
    const value=launch?launch.wind:Math.min(1,ship.velocity.length()/Math.max(1e-12,ship.position.distanceTo(ship.closest().pos)));
    const forward=new T.Vector3(0,0,-1).applyQuaternion(ship.orientation);
    const bearing=launch?launch.pitch:Math.atan2(forward.x,-forward.z)*180/Math.PI;
    const h=combiner.getContext("2d");
    h.clearRect(0,0,1000,530);
    h.strokeStyle=accent;h.fillStyle=accent;h.lineWidth=2;
    h.font="500 15px monospace";
    for(const side of [-1,1]){
      h.save();h.translate(500,265);h.scale(side,1);
      h.beginPath();h.arc(0,0,342,-.36,.36);h.stroke();
      for(let j=-9;j<=9;j++){
        h.save();h.rotate(j*.04);h.fillRect(346,0,j%3?6:15,1.6);h.restore();
      }
      h.fillRect(334,-value*110,36,3);h.restore();
    }
    h.textAlign="center";
    for(let j=-8;j<=8;j++) h.fillRect(500+j*15,51,2,j%4?4:10);
    h.fillText((Math.round(bearing)+360)%360+"°",500,81);
    hologram.needsUpdate=true;
    screens.forEach(({g,texture},i)=>{
      const col=i?"#ffc487":accent;
      const bg=g.createLinearGradient(0,0,0,256);
      bg.addColorStop(0,"#122731");bg.addColorStop(.8,"#030a11");
      g.fillStyle=bg;g.fillRect(0,0,640,256);
      g.lineWidth=2;g.strokeStyle="#4e757c66";
      for(let j=0;j<640;j+=32){g.beginPath();g.moveTo(j,0);g.lineTo(j,256);g.stroke()}
      g.save();g.translate(i?141:499,126);
      for(let j=0;j<65;j++){
        g.rotate(Math.PI/32);
        g.fillStyle=j<64*value?col:"#5b8998";g.fillRect(99,-1,j%4?6:16,3);
      }
      g.strokeStyle=col;
      for(const rad of [61,91]){g.beginPath();g.arc(0,0,rad,0,Math.PI*2);g.stroke()}
      g.rotate(bearing*Math.PI/180);
      g.fillStyle=col;g.beginPath();g.moveTo(0,-82);g.lineTo(17,35);g.lineTo(0,14);g.lineTo(-17,35);g.fill();g.restore();
      const x=i?282:24;
      g.fillStyle=accent;g.font="bold 28px monospace";
      g.fillText(launch?"ELYTRA":ship.craft.name.toUpperCase(),x,50);
      g.fillStyle="#e7fffa";g.font="bold 42px monospace";g.fillText(i?speed:label,x,112,330);
      g.font="30px monospace";g.fillStyle="#ffc580";
      g.fillText(i?(launch?launch.q.toFixed(1)+" kPa":ship.course?"CRUISE":"MANUAL"):range,x,163,315);
      for(let j=0;j<32;j++){
        g.fillStyle=j<1+value*31?col:"#235766";g.fillRect(x+j*10,196,6,j%5?16:26);
      }
      texture.needsUpdate=true;
    });
  }
  const clampedLook = new T.Euler(0, 0, 0, "YXZ");
  function draw(renderer,aspect,look,thrust,warp,seat=1) {
    cam.aspect=aspect;
    cam.fov=aspect<1?78:65;
    cam.updateProjectionMatrix();
    clampedLook.setFromQuaternion(look, "YXZ");
    clampedLook.y = Math.max(-0.78, Math.min(0.78, clampedLook.y));
    clampedLook.x = Math.max(-0.45, Math.min(0.62, clampedLook.x));
    clampedLook.z = Math.max(-0.12, Math.min(0.12, clampedLook.z));
    cam.quaternion.setFromEuler(clampedLook);
    cam.position.set(0,.1*(1-seat),.46*(1-seat));
    const portrait=aspect<1;
    // Clamp horizontal stretch so ultrawide monitors keep solid proportions without opening side seams.
    shell.scale.set(Math.min(1.28, Math.max(0.92, aspect/(portrait?1.12:1.65))), portrait?1.25:1, 1);
    rails.scale.x=portrait?1.12:1;
    shell.position.z=-thrust*.012;
    sun.color.setHex(warp>.15?0x77d6ff:0xffe4b8);
    sun.intensity=.65+warp;
    renderer.clearDepth();
    const encoding=renderer.outputEncoding;
    renderer.outputEncoding=T.sRGBEncoding;
    renderer.render(scene,cam);
    renderer.outputEncoding=encoding;
  }
  return {draw,display};
}
