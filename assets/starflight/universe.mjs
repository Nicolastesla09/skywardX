const T = window.THREE, K = window.FilmKit;
const load = path => new T.TextureLoader().loadAsync("./assets/planets/earth_" + path + ".webp");

function milkyWay() {
  const texture = new T.TextureLoader().load("./assets/nasa_milkyway_2k.webp");
  const dome = new T.Mesh(new T.SphereGeometry(1,48,32),new T.ShaderMaterial({
    uniforms:{sky:{value:texture}}, side:T.BackSide, depthWrite:false,
    vertexShader:`
      varying vec2 tex;
      void main(){
        tex=uv;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader:`
      varying vec2 tex; uniform sampler2D sky;
      void main(){
        vec3 c=texture2D(sky,tex).rgb;
        gl_FragColor=vec4(pow(c,vec3(2.2))*vec3(.052,.069,.096)+vec3(.0005,.001,.003),1.);
      }`
  }));
  dome.rotation.set(.31,-.92,-.44);
  dome.frustumCulled=false;
  dome.renderOrder=-20;
  return dome;
}

async function planet() {
  const [day, night, weather] = await Promise.all(["day_2k", "night_2k", "clouds"].map(load));
  const uniforms = { day:{value:day}, night:{value:night}, weather:{value:weather}, time:{value:0} };
  const vertexShader = `
    varying vec2 vUv;
    varying vec3 n,eye;
    void main(){
      vUv=uv; n=mat3(modelMatrix)*normal;
      vec4 p=modelMatrix*vec4(position,1.);
      eye=cameraPosition-p.xyz;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`;
  const light = `varying vec3 n,eye; const vec3 sun=vec3(.803,.548,.234);`;
  const material = new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:light+`
    varying vec2 vUv; uniform sampler2D day,night,weather; uniform float time;
    void main(){
      vec3 N=normalize(n),V=normalize(eye);
      float h=dot(N,sun), rim=1.-max(0.,dot(N,V));
      vec3 land=texture2D(day,vUv).rgb;
      float sea=smoothstep(.02,.22,land.b-land.r);
      float cloud=texture2D(weather,vUv+vec2(time*.0002,0.)).r;
      vec3 albedo=mix(pow(land,vec3(2.2)),vec3(.93),smoothstep(.1,.95,cloud));
      vec3 c=albedo*(.018+1.7*max(h,0.));
      c+=pow(texture2D(night,vUv).rgb,vec3(1.5))*(1.-smoothstep(-.3,.12,h))*.65;
      c+=vec3(1.,.85,.65)*sea*pow(max(0.,dot(reflect(-sun,N),V)),55.)*.6;
      c+=vec3(.07,.34,1.)*pow(rim,3.)*smoothstep(-.4,.38,h);
      gl_FragColor=vec4(c,1.);
    }`});
  const earth = new T.Mesh(new T.SphereGeometry(1,96,64),material);
  const air = new T.Mesh(new T.SphereGeometry(1.028,96,64),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.BackSide,blending:T.AdditiveBlending,vertexShader,
    fragmentShader:light+`
      void main(){
        vec3 N=normalize(n);
        float a=pow(1.-abs(dot(N,normalize(eye))),6.)*smoothstep(-.4,.45,dot(N,sun));
        gl_FragColor=vec4(vec3(.12,.5,1.)*a,.8);
      }`}));
  earth.add(air);
  return earth;
}

// Real catalogue positions are recomputed relative to the observer in double precision.
// The seeded unresolved field behind them is illustrative.
function landmarks(list) {
  const positions = new T.BufferAttribute(new Float32Array(list.length*3),3);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position",positions);
  const material = new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(12.-log(1.+length(p.xyz))*1.35,3.,11.);
    }`,
    fragmentShader:`void main(){
      float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(vec3(.69,.83,1.),exp(-r*r*85.)+.22*exp(-r*7.));
    }`
  });
  const points = new T.Points(geometry,material);
  points.frustumCulled=false;
  return {points, update(ship,local,cam) {
    const v = new T.Vector3();
    list.forEach((b,i)=>{
      v.subVectors(b.pos,ship.position);
      if (b===local) { positions.setXYZ(i,cam.position.x,cam.position.y,cam.position.z); return; }
      positions.setXYZ(i,v.x+cam.position.x,v.y+cam.position.y,v.z+cam.position.z);
    });
    positions.needsUpdate=true;
  }};
}

export async function universe(canvas, ship, low, warn) {
  const film = new K.Camera(canvas,low);
  const {cam,r} = film;
  if (!r.capabilities.isWebGL2) throw Error("WebGL2");
  const scene = {back:new T.Scene(),front:new T.Scene(),bloom:.095};
  const field = K.stars(low?7500:15500,194), star = new K.Star(), earth = await planet();
  const stars = landmarks(ship.list);
  field.material.uniforms.uK.value=.77;
  scene.back.add(milkyWay(),field,stars.points);
  scene.front.add(earth,star.g);
  const cloud = new window.NebulaCloud.Cloud(low);
  let loaded, pending, cluster, failed;
  async function prepare(body) {
    if (body === loaded || body === pending || body === failed) return;
    pending=body;
    try {
      const image = new Image();
      image.src="./assets/dso/"+body.id+"-m.webp";
      await image.decode();
      if (pending!==body) return;
      const block=cloud.build(r,image,body.cloud);
      if (cluster) {
        scene.front.remove(cluster);
        cluster.geometry.dispose();
        cluster.material.dispose();
      }
      cluster=window.NebulaCloud.stars(cloud,block,body.cloud);
      scene.front.add(cluster);
      cloud.fresh=true;
      loaded=body;
    } catch (error) {
      if (pending===body) { failed=body; warn(error); }
    } finally { if (pending===body) pending=null; }
  }
  function resize() {
    film.size(innerWidth,innerHeight,devicePixelRatio || 1);
    // Keep cockpit instruments sharp even if the expensive HDR sky is downsampled.
    // Limit the final pass on large displays to avoid undoing the mobile budget.
    const crisp=Math.min(1,Math.sqrt(1000000/(innerWidth*innerHeight)));
    if(film.W<innerWidth*crisp)r.setSize(Math.round(innerWidth*crisp),Math.round(innerHeight*crisp),false);
    field.material.uniforms.uPx.value=Math.max(.8,film.H/720);
  }
  resize();
  const texLoader = new T.TextureLoader();
  const planetMeshes = new Map(), planetPending = new Set();
  const sunDir = new T.Vector3(.803, .548, .234).normalize();
  let ringTex = null;
  function ensurePlanet(body) {
    if (planetMeshes.has(body.id) || planetPending.has(body.id)) return planetMeshes.get(body.id) || null;
    planetPending.add(body.id);
    const grp = new T.Group();
    const mat = new T.ShaderMaterial({
      uniforms: {
        uMap: { value: null },
        uHasMap: { value: 0 },
        uSun: { value: sunDir },
        uAtmo: { value: new T.Color(body.atmo || "#000000") },
        uHasAtmo: { value: body.atmo ? 1 : 0 },
        uBase: { value: new T.Color(body.atmo || "#b9b5ad") },
      },
      vertexShader: `
        varying vec2 vUv; varying vec3 vN, vEye;
        void main(){
          vUv = uv; vN = mat3(modelMatrix) * normal;
          vec4 p = modelMatrix * vec4(position, 1.);
          vEye = cameraPosition - p.xyz;
          gl_Position = projectionMatrix * viewMatrix * p;
        }`,
      fragmentShader: `
        varying vec2 vUv; varying vec3 vN, vEye;
        uniform sampler2D uMap; uniform float uHasMap, uHasAtmo; uniform vec3 uSun, uAtmo, uBase;
        void main(){
          vec3 N = normalize(vN), V = normalize(vEye);
          float ndl = dot(N, uSun);
          float rim = pow(1. - max(0., dot(N, V)), 3.2);
          vec3 albedo = uHasMap > 0.5 ? pow(texture2D(uMap, vUv).rgb, vec3(2.2)) : pow(uBase, vec3(2.2));
          vec3 c = albedo * (0.025 + 1.55 * max(ndl, 0.));
          if (uHasAtmo > 0.5) c += pow(uAtmo, vec3(2.2)) * rim * smoothstep(-0.35, 0.45, ndl) * 0.72;
          c = c / (1. + c * 0.3);
          gl_FragColor = vec4(pow(max(c, 0.), vec3(1. / 2.2)), 1.);
        }`,
    });
    grp.add(new T.Mesh(new T.SphereGeometry(1, 72, 48), mat));
    if (body.rings) {
      const rg = new T.RingGeometry(1.24, 2.33, 96, 1);
      const pos = rg.attributes.position, uv = rg.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const r = Math.hypot(pos.getX(i), pos.getY(i));
        uv.setXY(i, (r - 1.24) / (2.33 - 1.24), 0.5);
      }
      const rMat = new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide,
        uniforms: { uMap: { value: ringTex }, uHasMap: { value: ringTex ? 1 : 0 }, uSun: { value: sunDir } },
        vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `
          varying vec2 vUv; varying vec3 vW; uniform sampler2D uMap; uniform float uHasMap; uniform vec3 uSun;
          void main(){
            vec3 c = uHasMap > 0.5 ? texture2D(uMap, vec2(vUv.x, 0.5)).rgb : vec3(0.75, 0.7, 0.58);
            float t = clamp(length(c) * 0.9, 0.05, 0.92);
            float b = dot(vW, uSun);
            float perp = length(vW - uSun * b);
            float sh = b < 0.0 ? smoothstep(0.96, 1.05, perp) : 1.0;
            vec3 col = mix(vec3(0.84, 0.76, 0.62), vec3(0.62, 0.56, 0.48), vUv.x) * (0.2 + 0.85 * sh);
            gl_FragColor = vec4(col, t * smoothstep(0., .04, vUv.x) * smoothstep(1., .96, vUv.x));
          }`,
      });
      const rMesh = new T.Mesh(rg, rMat);
      rMesh.rotation.x = Math.PI * 0.5;
      grp.add(rMesh);
      grp.rotation.z = 0.46; // Saturn axial tilt ~26.7°
      if (!ringTex) {
        texLoader.load("./assets/planets/saturn_rings_uvis.png", (tx) => {
          tx.wrapS = T.ClampToEdgeWrapping; tx.wrapT = T.ClampToEdgeWrapping;
          ringTex = tx; rMat.uniforms.uMap.value = tx; rMat.uniforms.uHasMap.value = 1;
        });
      }
    }
    grp.visible = false;
    scene.front.add(grp);
    planetMeshes.set(body.id, grp);
    texLoader.load(body.map, (tx) => {
      mat.uniforms.uMap.value = tx;
      mat.uniforms.uHasMap.value = 1;
      planetPending.delete(body.id);
    }, undefined, () => {
      planetPending.delete(body.id);
    });
    return grp;
  }
  const relative = new T.Vector3();
  function draw(time,wide,look) {
    const body=ship.closest(), d=ship.position.distanceTo(body.pos)/body.unit;
    const gas=body.type==="gas" && d<10;
    if (gas) prepare(body);
    else failed=null;
    scene.gas=gas && loaded===body ? cloud : null;
    if (cluster) { cluster.visible=!!scene.gas; cluster.material.uniforms.uPx.value=film.H; }
    earth.visible=body.type==="earth" && d<2000;
    star.g.visible=body.type==="star" && d<2000;
    let activePlanet = null;
    planetMeshes.forEach((m) => { m.visible = false; });
    if (body.type === "planet" && d < 2000) {
      activePlanet = ensurePlanet(body);
      if (activePlanet) {
        activePlanet.visible = true;
        activePlanet.rotation.y = time * 0.015;
      }
    }
    relative.subVectors(ship.position,body.pos).divideScalar(body.unit);
    cam.position.set(0,0,0);
    if (gas || earth.visible || star.g.visible || activePlanet) cam.position.copy(relative);
    cam.quaternion.copy(ship.orientation).multiply(look);
    cam.fov=(innerWidth<innerHeight?79:59)+wide;
    cam.far=35000;
    cam.near=.003;
    if (earth.visible) {
      earth.rotation.y=-3.35+time*.003;
      earth.material.uniforms.time.value=time;
    }
    if (star.g.visible) {
      const temperature={O:30000,B:16000,A:9300,F:6800,G:5600,K:4300,M:3000,D:12000};
      star.set({K:temperature[body.spectrum[0]]||4100,gain:1.85,glow:1,t:time, R:1});
    }
    stars.update(ship,gas||earth.visible||star.g.visible||activePlanet?body:null,cam);
    scene.expo=scene.gas?1.13:1;
    film.draw(scene,time);
  }
  return {film,draw,resize,earth:earth.material.uniforms};
}
