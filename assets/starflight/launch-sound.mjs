// Sound effects for the 36 s edited ascent. Same sample stream for the Web Audio
// buffer and the recorded demonstration. No music or third-party recordings.
import {ascent,duration} from "./mission.mjs";
export const rate=24000;
export function launchSamples(){
  const samples=new Float32Array(rate*duration);
  let random=177,lo=0,mid=0,air=0,s;
  const wave=(hz,t)=>Math.sin(2*Math.PI*hz*t);
  for(let j=0;j<samples.length;j++){
    const t=j/rate;
    if(j%120===0)s=ascent(t);
    random=(Math.imul(1664525,random)+1013904223)>>>0;
    const n=random/2147483648-1;
    lo+=.019*(n-lo);
    mid+=.1*(n-mid);
    air+=.44*(n-air);
    const hull=.035*wave(47,t)+.021*wave(73,t);
    const engine=s.burn*(lo*2.62+.49*mid+hull+.029*wave(97,t));
    const wind=s.wind*(.68*(air-lo)+.2*(n-mid))*(.92+.08*wave(5.6,t));
    const pulse=t%1;
    const count=t<3 ? .12*wave(771,pulse)*Math.exp(-pulse*18):0;
    const k=t-1.24;
    const latch=k>0 && k<1.17?k%.167:1;
    const locks=(n*.36+.32*wave(184,latch))*Math.exp(-latch*44);
    const shock=t>2.59?Math.exp(-(t-2.59)*2.36)*(lo*2.4+.23*wave(39,t)):0;
    samples[j]=.79*Math.tanh(.009*wave(54,t)+lo*.11+engine+wind+count+locks+shock);
  }
  return samples;
}
export function ascentAudio(sound){
  let buffer,source,start;
  function stop(){
    if(source){source.stop();source.disconnect();source=null}
  }
  function sync(t){
    if(!sound.on||!sound.c){stop();return}
    const c=sound.c;
    if(source && Math.abs(c.currentTime-start-t)<.4)return;
    stop();
    if(!buffer){
      const audio=launchSamples();
      buffer=c.createBuffer(1,audio.length,rate);
      buffer.copyToChannel(audio,0);
    }
    source=c.createBufferSource();source.buffer=buffer;source.connect(sound.out);
    start=c.currentTime-t;
    source.start(0,t);
  }
  return {stop,sync};
}
