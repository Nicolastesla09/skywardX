// Screen-space rays through the launch camera. The sea, cloud layers and Earth
// share one horizon. World units on deck are metres, atmosphere calculations km.
const T=globalThis.THREE;
const fragment=`
varying vec2 st;
uniform mat4 unproject;
uniform mat3 basis;
uniform vec3 eye;
uniform float heightKm, clock, scroll;
uniform sampler2D weather, land;
const vec3 sun=normalize(vec3(-.53,.095,-.85));
float hash(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
  float v=0.,w=.52;
  for(int i=0;i<5;i++){
    v+=w*noise(p);
    p=mat2(1.61,1.21,-1.21,1.61)*p+14.7;
    w*=.49;
  }
  return v;
}
vec3 ocean(vec3 ray,vec3 dusk){
  float distanceToSea=max(1.,eye.y+15.)/max(.00001,-ray.y);
  vec2 p=eye.xz+ray.xz*distanceToSea;
  vec2 q=p*vec2(.21,.37);
  float b=fbm(q*.21+vec2(0.,clock*.24));
  float chop=fbm(q+vec2(clock*.3,clock*1.6)+b*4.);
  float c=smoothstep(.38,.95,chop);
  vec3 N=normalize(vec3(.27*(b-.5),1.,.42*(chop-.49)));
  vec3 R=reflect(ray,N);
  float f=pow(1.-max(0.,dot(N,-ray)),4.);
  float glint=pow(max(0.,dot(R,sun)),260.);
  vec3 water=mix(vec3(.006,.026,.063),vec3(.1,.245,.34),chop);
  water+=f*vec3(.16,.22,.26)+glint*vec3(1.5,.69,.31);
  water+=vec3(.39,.52,.57)*smoothstep(.77,.92,chop+.12*b)*(1.-smoothstep(65.,500.,distanceToSea));
  return mix(water,dusk*.8,smoothstep(800.,4400.,distanceToSea));
}
vec3 view(vec3 d){
  float h=heightKm;
  float inv=6371./(6371.+h);
  float horizon=sqrt(max(0.,1.-inv*inv));
  float edge=d.y+horizon;
  float space=smoothstep(10.,95.,h);
  float glow=max(0.,dot(sun,d));
  vec3 warm=vec3(1.,.57,.27);
  vec3 fog=mix(vec3(.59,.68,.74),vec3(1.,.72,.47),pow(glow,8.));
  vec3 deep=vec3(.004,.01,.031);
  float air=exp(-max(0.,edge)*mix(3.8,48.,space));
  vec3 color=mix(mix(vec3(.046,.21,.36),deep,space),mix(fog,vec3(.15,.56,1.),space),air);
  if(edge>0.){
    vec2 grid=d.xy/(.35+abs(d.z))*540.;
    float star=step(.997,hash(floor(grid)))*(1.-smoothstep(.08,.46,length(fract(grid)-.5)));
    color+=star*space*(1.-air);
    color+=warm*(.58*pow(glow,19.)+.59*pow(glow,420.))+vec3(1.4)*smoothstep(.99945,.99988,glow);
  }else if(h<.45){
    color=ocean(d,fog);
  }else{
    float path=(6371.+h)*(-d.y-sqrt(max(0.,d.y*d.y-horizon*horizon)));
    vec3 P=normalize(vec3(0.,6371.+h,0.)+path*d);
    // Tilt the local frame to place the southeast Pacific below the spacecraft.
    vec3 n=vec3(P.x,.66*P.z-.753*P.y,.753*P.z+.66*P.y);
    vec2 uv=vec2(.157+atan(n.x,n.z)/6.283185+scroll*.00011,.5+asin(clamp(n.y,-1.,1.))/3.141593);
    vec3 albedo=texture2D(land,uv).rgb;
    float clouds=texture2D(weather,uv).r;
    float filaments=fbm(P.xz*170.+vec2(0.,scroll*.02));
    float cover=smoothstep(.14,.86,clouds+filaments*.38-.11);
    vec3 ground=mix(albedo*vec3(.58,.76,1.)+vec3(.0,.06,.13),vec3(.95,.95,.92)*(.56+.6*filaments),cover);
    float haze=exp(min(0.,edge)*mix(8.,13.,space));
    color=mix(ground,mix(fog,vec3(.27,.62,.91),space),haze*.9);
    if(h<2.)color=mix(ocean(d,fog),color,smoothstep(.45,2.,h));
  }
  // Two cloud decks, sampled in world space. Cross-fade through moisture near the eye.
  if(h<56.){
    for(int i=0;i<2;i++){
      float layer=i==0?9.4:2.25;
      float dist=(layer-h)/(abs(d.y)<.001?.001:d.y);
      if(dist>0. && dist<135.){
        vec2 p=(eye.xz*.001+d.xz*dist+vec2(clock*.01,-scroll))*(i==0?.39:.77);
        float v=fbm(p+vec2(12.*float(i),0.));
        float cov=smoothstep(.42,.75,v)*(1.-smoothstep(24.,135.,dist));
        float lit=clamp(.54+2.8*(v-fbm(p+sun.xz*.19))+.24*glow,.05,1.);
        vec3 cl=mix(vec3(.23,.32,.45),vec3(1.,.92,.8),lit);
        cl+=vec3(1.,.43,.16)*glow*glow*(1.-cov)*.48;
        color=mix(color,cl,cov*(1.-smoothstep(19.,56.,h)));
      }
      color=mix(color,vec3(.91,.91,.88),.8*exp(-abs(layer-h)*2.1));
    }
  }
  color+=vec3(.24,.62,1.)*space*exp(-abs(edge)*126.);
  return color;
}
void main(){
  vec4 p=unproject*vec4(st,1.,1.);
  vec3 col=view(normalize(basis*p.xyz));
  float grain=hash(gl_FragCoord.xy+floor(clock*24.))-.5;
  gl_FragColor=vec4(col*(1.-.125*dot(st,st))+grain*.016,1.);
}`;
export function pacific(scene,earth){
  const uniform=value=>({value});
  const u={unproject:uniform(new T.Matrix4()),basis:uniform(new T.Matrix3()),eye:uniform(new T.Vector3()),
    heightKm:uniform(0),clock:uniform(0),scroll:uniform(0),
    weather:uniform(earth.weather.value),land:uniform(earth.day.value)};
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:u,depthWrite:false,depthTest:false,
    vertexShader:"varying vec2 st; void main(){st=position.xy;gl_Position=vec4(st,1.,1.);}",
    fragmentShader:fragment
  }));
  sky.renderOrder=-100;sky.frustumCulled=false;
  scene.add(sky);
  return (cam,t,state)=>{
    cam.updateMatrixWorld();
    u.basis.value.setFromMatrix4(cam.matrixWorld);
    u.unproject.value.copy(cam.projectionMatrixInverse);
    u.eye.value.copy(cam.position);
    u.heightKm.value=state.km;
    u.clock.value=t;
    u.scroll.value=state.km*.29;
  };
}
