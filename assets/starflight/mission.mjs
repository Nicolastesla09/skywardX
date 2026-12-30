// Fictional hulls and mission budgets, not propulsion specifications.
export const fleet=[
  {id:"nautilus",name:"Nautilus",range:6,beta:.08,turn:1.12,metres:340,color:"#87efe0"},
  {id:"mobula",name:"Mobula",range:32,beta:.14,turn:.92,metres:680,color:"#ffd48a"},
  // SKY-230: the flagship goes to every place of the map. Ranges bound jumps and cruises, never a real voyage.
  {id:"pelagos",name:"Pelagos",range:Infinity,beta:.2,turn:.72,metres:1240,color:"#a0caff"}
];
export function passage(distance,craft){
  if(!Number.isFinite(distance)||distance<0||!fleet.includes(craft))throw RangeError("Invalid passage");
  const years=distance/craft.beta;
  return {allowed:distance<=craft.range,years,properYears:years*Math.sqrt(1-craft.beta**2)};
}
export function recommend(distance){
  return fleet.find(v=>passage(distance,v).allowed);
}
export const duration=36;
export const clamp=v=>Math.min(1,Math.max(0,v));
export function ease(a,b,x){
  const t=clamp((x-a)/(b-a));
  return t*t*(3-2*t);
}
// Edited time, altitude (km), approximate air-relative speed (m/s), pitch above horizontal.
// An illustrative time-lapse. Game seconds are not elapsed flight seconds.
const track=[
  [0,0,0,90],[3,0,0,90],[5,.037,34,90],[7,.26,96,89],
  [10,3,227,81],[13,10.8,448,63],[15,18,622,49],[19,48,1380,31],
  [23,100,2580,18],[27,177,4510,9],[31,285,6450,4],[34,340,7705,0],[36,340,7705,0]
];
function interpolate(t,k){
  const i=track.findIndex(row=>row[0]>=t);
  if(i<=0)return track[i===0?0:track.length-1][k];
  const a=track[i-1],b=track[i],prev=track[Math.max(0,i-2)],next=track[Math.min(track.length-1,i+1)];
  const delta=b[k]-a[k], u=(t-a[0])/(b[0]-a[0]);
  // Monotone Hermite with flat endpoints for the stationary segments.
  const slope=(x,y)=>x*y<=0?0:2*x*y/(x+y);
  return a[k]+delta*u*u*(3-2*u)+slope(a[k]-prev[k],delta)*u*(1-u)**2-slope(delta,next[k]-b[k])*u*u*(1-u);
}
export function ascent(time){
  const t=clamp(time/duration)*duration;
  const km=interpolate(t,1), speed=interpolate(t,2),pitch=interpolate(t,3);
  const density=1.225*Math.exp(-km/8.5);
  const q=.5*density*speed*speed/1000; // kPa
  const orbitSpeed=Math.sqrt(398600.4418/(6371+km))*1000;
  const orbit=km>100 && pitch<.5 && Math.abs(speed-orbitSpeed)<15;
  const wind=clamp(q/35)*(1-ease(75,100,km));
  const burn=ease(2.3,3.4,t)*(1-ease(32,34,t));
  const shake=clamp(.84*wind+.55*burn*(1-ease(3.8,8,t))+.065*burn);
  return {t,km,speed,pitch,q,wind,burn,shake,orbit,orbitSpeed,
    phase:t<3?"count":t<7?"liftoff":q>28?"maxq":km<100?"climb":orbit?"orbit":"insert"};
}
