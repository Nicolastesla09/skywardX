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
  const carbon=metal(0x0c1119), alloy=metal(0x202837), gasket=metal(0x070b10,0x121a23);
  const cyan=light(0x419d9d), amber=light(0xffb556);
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
  for (const side of [-1,1]) {
    // Curved canopy rails and inset seals. Vary depth so that looking sideways reveals their profile.
    const path = [[.64,.74,-1.06],[.92,.49,-1.13],[1.035,.09,-1.1],[.94,-.20,-.94],[.79,-.49,-.78]];
    for (const [shift,r,m] of [[0,.041,carbon],[-.043,.011,alloy],[.04,.013,gasket],[-.054,.0025,cyan],[.022,.024,alloy]]) {
      const curve = new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(side*(x+shift),y,z)));
      mesh(new T.TubeGeometry(curve,36,r,12,false),m,0,0,0,rails);
    }
    const mirror=points=>points.map(([x,y])=>[x*side,y]);
    panel(mirror([[.21,-.58],[.28,-.42],[.84,-.33],[1.25,-.28],[1.33,-.86],[.18,-.86]]),.08,carbon,-1.06);
    panel(mirror([[.26,-.44],[.29,-.398],[.94,-.296],[1.18,-.285],[1.18,-.32]]),.036,alloy,-.98);
    const deck = new T.Group();
    deck.position.set(side*.52,-.46,-.85);
    deck.rotation.set(-.12,-side*.20,side*.13);
    shell.add(deck);
    const box=(w,h,d,m,x,y,z)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,deck);
    box(.47,.23,.04,gasket,0,0,0);
    box(.436,.208,.035,alloy,0,0,.014);
    box(.402,.186,.025,carbon,0,0,.025);
    const canvas=document.createElement("canvas");
    canvas.width=640;canvas.height=256;
    const texture=new T.CanvasTexture(canvas);
    texture.anisotropy=4;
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
  let last=-1;
  function display(t,ship,range,speed,label) {
    if(t-last<.14)return;
    last=t;
    screens.forEach(({g,texture},i)=>{
      g.fillStyle="#031017";g.fillRect(0,0,640,256);
      g.strokeStyle="#113343";g.lineWidth=2;
      for(let j=0;j<640;j+=32){g.beginPath();g.moveTo(j,0);g.lineTo(j,256);g.stroke()}
      g.fillStyle="#79d8d8";g.font="bold 28px monospace";
      g.fillText(i?"02 / VECTOR":"01 / NAV",20,40);
      g.fillStyle="#e7fffa";g.font="bold 44px monospace";g.fillText(i?speed:label,20,108,580);
      g.font="32px monospace";g.fillStyle="#ffc580";
      g.fillText(i?ship.course?"CRUISE":"MANUAL":range,20,165);
      const q=ship.orientation;
      for(let j=0;j<52;j++){
        const v=i?Math.abs(q.y):Math.abs(q.x);
        g.fillStyle=j<1+v*51?"#77ffed":"#235766";
        g.fillRect(22+j*11,192,6,j%5?18:32);
      }
      texture.needsUpdate=true;
    });
  }
  function draw(renderer,aspect,look,thrust,warp) {
    cam.aspect=aspect;
    cam.fov=aspect<1?78:65;
    cam.updateProjectionMatrix();
    cam.quaternion.copy(look);
    const portrait=aspect<1;
    shell.scale.set(aspect/(portrait?1.12:1.76),portrait?1.35:1,1);
    rails.scale.x=portrait?1.14:1;
    shell.position.z=-thrust*.012;
    sun.color.setHex(warp>.15?0x77d6ff:0xffe1b5);
    sun.intensity=.65+warp;
    renderer.clearDepth();
    const encoding=renderer.outputEncoding;
    renderer.outputEncoding=T.sRGBEncoding;
    renderer.render(scene,cam);
    renderer.outputEncoding=encoding;
  }
  return {draw,display};
}
