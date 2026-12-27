// Object-space channels stay registered to the ship through rotations and cuts.
// Coordinates and uniforms are shared between the launch and chase materials.
export function surfaceSignals(){
  const gap={value:0},scar={value:0},beat={value:0},guard={value:0};
  return {uniforms:{gap,scar,beat,guard},update(m,t){
    gap.value=m.gap;scar.value=m.scar;guard.value=Number(m.trait==="shield");beat.value=t;
  }};
}
export const nacre=`
uniform float gap,scar,beat,guard;
float thread(float a,float size) {
  float width=max(.003,fwidth(a)*.58);
  return (1.-smoothstep(size-width,size+width,abs(a)))*min(1.,size/width);
}
float poreNoise(vec2 st){
  vec3 v=fract(st.xyx*vec3(.1031,.103,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float mottling(vec2 st){
  vec2 p=floor(st),f=fract(st);
  f=f*f*(3.-2.*f);
  return mix(mix(poreNoise(p),poreNoise(p+vec2(1.,0.)),f.x),
             mix(poreNoise(p+vec2(0.,1.)),poreNoise(p+1.),f.x),f.y);
}
vec3 shellLight(vec3 point,vec3 pigment,float part,float edge,float direct){
  float x=point.x, y=point.y, z=point.z;
  float u=abs(x)+.22*y;
  float sweep=z-.33*u*u+.29*cos(2.*u+z*.68)+.23*y;
  vec2 grainUV=vec2(6.*u+2.8*y,3.7*sweep+.36*u);
  float mottled=mottling(grainUV);
  float grain=mottling(grainUV*5.2);
  float micro=mix(grain,.5,smoothstep(.03,.24,length(fwidth(point))));
  float arc=sin(4.9*sweep+.75*cos(3.3*u)+mottled*.48);
  float branches=sin(10.6*u+3.1*sweep+.84*arc+.54*sin(z*6.)+mottled*.64);
  float fine=sin(54.*u-14.3*sweep+1.46*branches+micro*1.78);
  float rib=thread(arc,.059);
  float lace=thread(branches,.087)*(.35+.65*smoothstep(-.4,.8,arc));
  float silk=thread(fine,.31);
  vec3 tide=mix(vec3(.016,.49,.45),vec3(.23,.24,.78),guard);
  float bands=smoothstep(.12,.94,.58*arc+.19*mottled+.26*micro+.12);
  vec3 pearl=mix(vec3(.035,.16,.19),vec3(.68,.78,.59),bands);
  vec3 tissue=pigment*(pearl+.063)*(.67+.44*micro+.43*mottled);
  if(part>.5)tissue=part>1.5?vec3(.49,.19,.028)*(.54+.52*micro):tissue*.57;
  float pulse=.5+.5*cos(2.1*beat-1.75*sweep+.46*branches);
  vec3 light=tissue*(.19+direct*.91+silk*.22)+edge*mix(tide,vec3(.62,.31,.78),.5+.5*arc)*.26;
  light+=tide*(.19+.81*pulse)*(rib*.84+lace*.43);
  // Thin amber sensory pits along mature ridges, filtered with distance.
  float pits=thread(sin(22.*u+3.*z),.2)*thread(arc-.58,.115);
  light+=vec3(.98,.45,.091)*pits*(.38+pulse);
  // A branched tear across the dorsal shield, gradually knitting from both ends.
  float cut=z-.5*x-.16*sin(6.*x)-.062*sin(15.*x)-.028*cos(39.*x);
  float fissure=min(abs(cut),abs(cut-.68*x+.21)+.16*abs(x-.53));
  float footprint=length(vec2(x*.64,fissure*.92))+.4*max(0.,.82-y);
  float zone=smoothstep(.15,1.,y);
  float healing=(1.-smoothstep(.09,.99,footprint/max(.001,scar)))*zone;
  float opening=1.-smoothstep(.07,.18,fissure/max(.001,gap));
  float reach=(1.-smoothstep(.28,1.12,abs(x)*.63/max(.001,gap)))*zone;
  vec3 capillaries=mix(vec3(.016,.098,.085),vec3(.18,1.94,1.19),.13+lace*.5+rib*.45+silk*.29+micro*.19);
  light=mix(light,capillaries,healing*min(1.,scar*5.));
  float lip=exp(-7.*abs(fissure-.105*gap)/max(.001,gap));
  light+=vec3(2.58,.36,.035)*lip*reach*min(1.,8.*gap);
  return mix(light,vec3(.026,.004,.009),opening*reach*min(1.,8.*gap));
}
`;
