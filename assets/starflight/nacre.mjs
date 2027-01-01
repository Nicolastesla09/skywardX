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
  float fw=length(fwidth(point));
  float damp=1.-smoothstep(.04,.22,fw);
  float arc=sin(3.4*sweep+.55*cos(2.4*u)+mottled*.42)*damp;
  float branches=sin(8.2*u+2.4*sweep+.58*arc+.38*sin(z*4.8)+mottled*.52)*damp;
  float fine=sin(42.*u-11.*sweep+1.1*branches+micro*1.4)*damp;
  float rib=thread(arc,.048)*damp;
  float lace=thread(branches,.072)*(.28+.55*smoothstep(-.4,.8,arc))*damp;
  float silk=thread(fine,.24)*damp;
  vec3 tide=mix(vec3(.018,.44,.42),vec3(.22,.24,.74),guard);
  float bands=smoothstep(.05,.96,.30*arc+.22*mottled+.24*micro+.48);
  vec3 pearl=mix(vec3(.07,.16,.19),vec3(.52,.60,.52),bands);
  vec3 tissue=pigment*(pearl+.10)*(.76+.26*micro+.28*mottled);
  if(part>.5)tissue=part>1.5?vec3(.49,.19,.028)*(.58+.42*micro):tissue*.58;
  float pulse=.5+.5*cos(2.1*beat-1.75*sweep+.46*branches);
  vec3 light=tissue*(.24+direct*.92+silk*.16)+edge*mix(tide,vec3(.52,.30,.68),.5+.5*arc)*.22;
  light+=tide*(.16+.64*pulse)*(rib*.52+lace*.28);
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
