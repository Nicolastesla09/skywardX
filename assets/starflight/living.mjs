// Fictional Akasha traits. All values are dimensionless gameplay meters.
import {clamp} from "./mission.mjs";
const traits={
  shield:{absorb:.62,rate:.086,cost:.88},
  mend:{absorb:1,rate:.188,cost:1.15}
};
export function mantle(saved){
  const number=(n,fallback)=>Number.isFinite(n)?clamp(n):fallback;
  const scar=number(saved?.scar,0);
  return {trait:saved?.trait==="shield"?"shield":"mend",scar,
    memory:Number.isInteger(saved?.memory)?Math.max(0,Math.min(5,saved.memory)):0,
    gap:Math.min(scar,number(saved?.gap,0)),reserve:number(saved?.reserve,1)};
}
export function strike(m,strength){
  if(!Number.isFinite(strength)||strength<=0)return;
  const impact=clamp(strength)*traits[m.trait].absorb*(1-m.memory*.03);
  m.gap=clamp(m.gap+impact);
  m.scar=clamp(m.scar+impact);
}
export function heal(m,seconds){
  if(!Number.isFinite(seconds)||seconds<=0)return;
  if(!m.scar){m.reserve=clamp(m.reserve+seconds*.083);return}
  const trait=traits[m.trait];
  // Repair spends stock. Slow replenishment guarantees recovery after repeated hits.
  // Bounded steps give the same result when the frame rate changes.
  for(let left=Math.min(seconds,120);left>1e-9;left-=1/60){
    const dt=Math.min(left,1/60);
    m.reserve=clamp(m.reserve+dt*(m.scar>0 ? .04 : .083));
    if(!m.scar)continue;
    const sealed=m.gap===0;
    const amount=Math.min(sealed?m.scar:m.gap,trait.rate*dt*(sealed ? .72 : 1),
      m.reserve/trait.cost);
    m.reserve=clamp(m.reserve-amount*trait.cost);
    if(sealed){
      m.scar-=amount;
      if(m.scar===0)m.memory=Math.min(5,m.memory+1);
    }
    else m.gap-=amount;
  }
}
export function condition(m){
  return {phase:m.gap>0?"seal":m.scar>0?"regrow":"whole",
    integrity:Math.floor(100*clamp(1-.68*m.gap-.32*m.scar)),reserve:Math.round(100*m.reserve)};
}
export function transit(m,ly,jump){
  // An instantaneous jump stresses the skin more than ordinary cruise.
  const exposure=clamp(Math.log10(1+ly)/4);
  strike(m,(jump ? .32 : .08)+exposure*(jump ? .38 : .18));
}
