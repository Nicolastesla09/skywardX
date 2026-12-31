// The chart of every place (SKY-230: seven steps of the cosmos map, a logarithmic ruler, three ways to travel)
// and the words for distances, times and speeds that the whole cockpit shares. Node may import this file.
import { fleet, recommend, passage } from "./mission.mjs";
import { Flight, KM_PER_LY } from "./navigation.mjs";
import { tripState, drawTrip, pictures, percent, whereText } from "./trip.mjs";
const $=id=>document.getElementById(id);
const locale=lang=>lang==="vi"?"vi-VN":"en-US";
const num=(n,lang,digits=1)=>n.toLocaleString(locale(lang),{maximumFractionDigits:digits});
const big=(n,lang)=>{
  const t=(vi,en)=>lang==="vi"?vi:en;
  if(n>=1e9)return num(n/1e9,lang)+t(" tỉ"," billion");
  if(n>=1e6)return num(n/1e6,lang)+t(" triệu"," million");
  if(n>=1e4)return num(n/1e3,lang)+t(" nghìn"," thousand");
  return num(n,lang,n<10?2:n<100?1:0);
};
export function measure(d,lang) {
  if(d<.001)return big(d*KM_PER_LY,lang)+" km";
  return big(d,lang)+(lang==="vi"?" năm ánh sáng":d===1?" light-year":" light-years");
}
const YEAR=31557600, DAY=86400;
// A length of time in the two largest units that matter.
export function span(seconds,lang) {
  const t=(vi,en)=>lang==="vi"?vi:en;
  const s=Math.max(0,seconds);
  const unit=(n,vi,en)=>num(n,lang)+" "+t(vi,n===1?en:en+"s");
  if(s>=2*YEAR)return s>=1e4*YEAR?big(s/YEAR,lang)+t(" năm"," years"):unit(Math.round(s/YEAR*10)/10,"năm","year");
  if(s>=60*DAY)return unit(Math.round(s/DAY),"ngày","day");
  const d=Math.floor(s/DAY),h=Math.floor(s/3600)%24,m=Math.floor(s/60)%60;
  if(d)return unit(d,"ngày","day")+(h?" "+unit(h,"giờ","hour"):"");
  if(h)return unit(h,"giờ","hour")+(m?" "+unit(m,"phút","minute"):"");
  if(m)return unit(m,"phút","minute");
  return unit(Math.floor(s),"giây","second");
}
// A running clock: years and days, then hours, minutes and seconds.
export function clock(seconds,lang) {
  const t=(vi,en)=>lang==="vi"?vi:en;
  let s=Math.floor(Math.max(0,seconds));
  if(s>=1e4*YEAR)return span(s,lang);
  const years=Math.floor(s/YEAR);s-=Math.round(years*YEAR);
  const days=Math.floor(Math.max(0,s)/DAY);s=Math.max(0,s-days*DAY);
  const two=n=>String(Math.floor(n)).padStart(2,"0");
  return (years?num(years,lang)+t(" năm "," y "):"")+(years||days?days+t(" ngày "," d "):"")+
    two(s/3600)+":"+two(s/60%60)+":"+two(s%60);
}
export function speed(beta,lang,compact=false) {
  const t=(vi,en)=>lang==="vi"?vi:en;
  if(beta<.001)return num(beta*299792.458,lang,beta<3e-5?2:0)+(compact?" km/s":t(" km mỗi giây"," km per second"));
  // Show enough nines, and never round up to the speed of light.
  const nines=Math.min(10,Math.max(1,Math.ceil(-Math.log10(1-beta)))),digits=Math.max(beta<.1?2:0,nines-1);
  const k=10**digits;
  return num(Math.floor(beta*100*k)/k,lang,digits)+(compact?"% c":t("% tốc độ ánh sáng","% of light speed"));
}
export const date=(ms,lang)=>Number.isFinite(ms)&&Math.abs(ms)<8.6e15?
  new Date(ms).toLocaleString(locale(lang),{day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"}):"";

// The seven levels of the cosmos map; `near` and `far` are the inner and outer ring of the chart at that step, ly.
const steps=[
  ["earth","Trái Đất","Earth",2e-9,1e-7],
  ["solar","Hệ Mặt Trời","Solar System",1e-7,2e-3],
  ["neigh","Sao gần","Near stars",3,24],
  ["galaxy","Ngân Hà","Milky Way",20,1e5],
  ["local","Nhóm Địa Phương","Local Group",2e4,1.5e7],
  ["lani","Siêu đám","Superclusters",2e6,1e9],
  ["universe","Toàn vũ trụ","Universe",2e7,6e10]
];
const lengths=[60,600,3600,28800];
const plain=text=>text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d");

export function chart(ship,lang,depart,{pace=()=>1}={}) {
  const dialog=$("atlas"), canvas=$("chart"), ctx=canvas.getContext("2d");
  const tr=(vi,en)=>lang==="vi"?vi:en;
  const distance=b=>ship.position.distanceTo(b.pos);
  const name=b=>b.name[lang];
  let target, gas=false, step=0, points=[], shown=[], rows=new Map(), onTrip=false, timer=0, told=0;
  $("mapTitle").textContent=tr("Bản đồ","Chart");
  $("search").placeholder=tr("Tìm nơi muốn tới","Find a place");
  $("search").setAttribute("aria-label",$("search").placeholder);
  $("stars").textContent=tr("Mọi nơi","All places");
  $("clouds").textContent=tr("Tinh vân","Nebulae");
  $("track").textContent=tr("Đánh dấu","Mark");
  $("sail").textContent=tr("Đi thật","Real voyage");
  $("fly").textContent=tr("Đi nén","Compressed");
  $("jump").textContent=tr("Nhảy","Jump");
  $("jump").title=tr("Nhảy tức thời là giả tưởng","An instant jump is fiction");
  $("fiction").textContent=tr("Đường bay và thời gian tính theo vật lý thật. Động cơ đẩy 1 g suốt nhiều năm và các con tàu là hư cấu.",
    "Road and times follow real physics. The engine that pushes at 1 g for years, and the ships, are fiction.");
  const length=$("length");
  length.setAttribute("aria-label",tr("Đi nén trong bao lâu","How long the compressed trip takes"));
  length.replaceChildren(...lengths.map(s=>new Option(span(s,lang),s)));
  $("steps").setAttribute("aria-label",tr("Tầng bản đồ","Map level"));
  const stepButtons=steps.map(([id,vi,en],i)=>{
    const b=document.createElement("button");
    b.type="button";b.dataset.level=id;b.textContent=tr(vi,en);
    b.onclick=()=>{
      const back=onTrip;
      step=i;leaveTrip();
      if(back||gas||$("search").value){gas=false;$("search").value="";refresh()}
      mark();paint();
      const head=$("targets").querySelector('[data-head="'+id+'"]');
      if(head)$("targets").scrollTop=head.offsetTop;
    };
    return b;
  });
  // SKY-244: the first tab while a course is on: this trip.
  const tripButton=document.createElement("button");
  tripButton.type="button";tripButton.id="tripTab";tripButton.textContent=tr("Chuyến đi","This trip");
  tripButton.onclick=()=>{enterTrip();mark()};
  $("steps").replaceChildren(tripButton,...stepButtons);
  function mark() {
    tripButton.hidden=!ship.course;
    tripButton.setAttribute("aria-pressed",String(onTrip));
    stepButtons.forEach((b,i)=>{
      b.setAttribute("aria-pressed",String(!onTrip&&i===step));
      if(!onTrip&&i===step&&dialog.open)$("steps").scrollLeft=b.offsetLeft-$("steps").clientWidth/2+b.offsetWidth/2;
    });
    if(onTrip&&dialog.open)$("steps").scrollLeft=0;
  }
  const images=pictures(ship,()=>paint());
  function enterTrip(){
    onTrip=true;told=0;dialog.classList.add("trip");$("tripInfo").hidden=false;$("scale").hidden=true;
    $("chart").setAttribute("role","img");
    paint();
  }
  function leaveTrip(){
    onTrip=false;dialog.classList.remove("trip");$("tripInfo").hidden=true;$("scale").hidden=false;
    $("chart").removeAttribute("role");$("chart").removeAttribute("aria-label");
  }
  function paintTrip(w,h){
    const state=tripState(ship,Date.now(),{pace:pace()});
    ctx.fillStyle="#050c15";ctx.fillRect(0,0,w,h);
    drawTrip(ctx,w,h,state,{lang,images});
    const cells=[[tr("Đồng hồ trên tàu","Clock aboard"),clock(state.clocks.ship,lang)],[tr("Đồng hồ Trái Đất","Clock on Earth"),clock(state.clocks.earth,lang)],
      [tr("Khởi hành","Departed"),date(ship.course.began,lang)],[tr("Thời gian đã qua","Time gone by"),percent(state.timeShare,lang)]];
    const box=$("tripInfo");
    while(box.children.length<cells.length){const d=document.createElement("div");d.append(document.createElement("small"),document.createElement("span"));box.append(d)}
    cells.forEach(([term,value],i)=>{
      const [a,b]=box.children[i].children;
      if(a.textContent!==term)a.textContent=term;
      if(b.textContent!==value)b.textContent=value;
    });
    // The picture in words, renewed now and then so a screen reader is not flooded.
    if(Date.now()-told<5000)return;
    told=Date.now();
    canvas.setAttribute("aria-label",
      tr("Bạn đang ở đây: đã đi ","You are here: ")+measure(state.x,lang)+tr(" từ "," from ")+state.from.name[lang]+
      " ("+percent(state.share,lang)+"), "+tr("còn ","")+measure(state.left,lang)+tr(" tới "," to go to ")+state.to.name[lang]+", "+
      tr("tới sau ","arriving in ")+span(state.secondsLeft,lang)+".");
  }
  // The ship in the middle, every distance on a logarithmic ruler: a straight course stays a straight line.
  function paint() {
    if(!dialog.open)return;
    const w=canvas.clientWidth,h=canvas.clientHeight,k=Math.min(devicePixelRatio,2);
    if(!w||!h)return;
    if(canvas.width!==Math.round(w*k)||canvas.height!==Math.round(h*k)){canvas.width=Math.round(w*k);canvas.height=Math.round(h*k)}
    ctx.setTransform(k,0,0,k,0,0);ctx.clearRect(0,0,w,h);
    if(onTrip){points=[];if(ship.course)paintTrip(w,h);return}
    const [,, , near,far]=steps[step];
    const R=Math.max(20,Math.min(w,h)/2-6), cx=w/2, cy=h/2;
    // A wide picture is stretched sideways; straight roads stay straight.
    const wide=Math.max(1,Math.min(2.4,w/h));
    const radius=d=>R*Math.max(0,Math.min(1,.08+.92*Math.log(Math.max(d,near/3)/near)/Math.log(far/near)));
    const project=b=>{
      const v=ship.to(b), d=v.length(), flat=Math.hypot(v.x,v.z)||1, r=radius(d);
      return [cx-v.z/flat*r*wide, cy-v.x/flat*r, d];
    };
    const dot=(x,y,r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()};
    ctx.fillStyle="#050c15";ctx.fillRect(0,0,w,h);
    ctx.font="11px 'Be Vietnam Pro', sans-serif";
    points=shown.map(b=>({b,p:project(b)})).filter(({p})=>p[2]<=far*1.05);
    const [dx,dy]=project(target);
    // SKY-244: the road of the course: where it started and where it goes, from where the ship is now.
    const c=ship.course;
    const started=c&&project({pos:c.start}), ahead=c&&project({pos:c.target.pos});
    // Words never cover each other or the dot of another place: what does not fit is left out.
    const dots=[{of:target,box:[dx-9,dy-9,dx+9,dy+9]},{of:"ship",box:[cx-6,cy-7,cx+6,cy+6]},
      ...(c?[{of:"start",box:[started[0]-4,started[1]-4,started[0]+4,started[1]+4]}]:[]),
      ...points.filter(({b})=>b!==target).map(({b,p:[x,y]})=>({of:b,box:[x-3,y-3,x+3,y+3]}))];
    // The caption in the corner is HTML over the picture: its place is taken too.
    const note=$("scale");note.textContent=tr("Vòng tròn chia theo bậc mười lần","Rings step by powers of ten");
    const boxes=[[note.offsetLeft,note.offsetTop,note.offsetLeft+note.offsetWidth,note.offsetTop+note.offsetHeight]];
    const meets=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
    const fits=(box,own)=>box[0]>=1&&box[2]<=w-1&&box[1]>=1&&box[3]<=h-1&&
      !boxes.some(o=>meets(box,o))&&!dots.some(d=>d.of!==own&&meets(box,d.box));
    const words=[];
    const label=(x,y,text,color,own,must)=>{
      const size=ctx.measureText(text).width;
      // right or left of the dot, above or below it
      const places=[[x+7,y-4],[x-7-size,y-4],[x+7,y+13],[x-7-size,y+13],[x-size/2,y-11],[x-size/2,y+20]];
      let at=places.find(([lx,ly])=>fits([lx,ly-10,lx+size,ly+3],own));
      if(!at){
        if(!must)return;
        at=[Math.max(2,Math.min(w-size-2,x+7)),Math.max(12,Math.min(h-4,y-4))];
      }
      boxes.push([at[0],at[1]-10,at[0]+size,at[1]+3]);
      words.push([text,at[0],at[1],color,ctx.font]);
    };
    const colour=b=>b.cloud?"#edafef":b.type==="planet"||b.type==="sun"?"#f3c97b":ship.visited.has(b.id)?"#79efd5":"#cfebff";
    label(dx,dy,name(target),"#ffe3a0",target,true);
    ctx.font="600 12px 'Be Vietnam Pro', sans-serif";
    label(cx,cy,c?tr("Bạn đang ở đây","You are here"):whereText(ship,lang),"#f7f2e6","ship",true);
    ctx.font="11px 'Be Vietnam Pro', sans-serif";
    // Named by its body unless the body itself is on this chart with its own name.
    if(c)label(started[0],started[1],points.some(({b})=>b.id===c.origin.id)?tr("Xuất phát","Start"):tr("Xuất phát: ","From: ")+c.origin.name[lang],"#ffd493","start",true);
    ctx.strokeStyle="#90c5dc38";
    const decades=Math.log10(far/near), every=Math.max(1,Math.ceil(decades/3));
    for(let e=Math.ceil(Math.log10(near));e<=Math.log10(far);e+=every){
      const r=radius(10**e);
      ctx.beginPath();ctx.ellipse(cx,cy,r*wide,r,0,0,Math.PI*2);ctx.stroke();
      // the distance of a ring is written wherever on the ring there is room
      const text=measure(10**e,lang),half=ctx.measureText(text).width/2;
      for(const turn of [.5,1.5,.75,.25,1.25,1.75,.65,.35]){
        const x=cx+Math.cos(turn*Math.PI)*r*wide,y=cy+Math.sin(turn*Math.PI)*r+3;
        const box=[x-half,y-10,x+half,y+3];
        if(fits(box)){boxes.push(box);words.push([text,x-half,y,"#8fb0c4",ctx.font]);break}
      }
    }
    if(c){
      // behind, bright; ahead, thin
      ctx.strokeStyle="#ffd493";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(started[0],started[1]);ctx.lineTo(cx,cy);ctx.stroke();
      ctx.strokeStyle="#f3efe4";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(ahead[0],ahead[1]);ctx.stroke();
      dot(started[0],started[1],3.5,"#ffd493");
    }
    if(!c||target!==c.target){ctx.strokeStyle="#ffe3a0";ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(dx,dy);ctx.stroke();ctx.setLineDash([])}
    for(const {b,p:[x,y]} of points) dot(x,y,b===target?4:2.2,colour(b));
    ctx.strokeStyle="#ffd18a";ctx.beginPath();ctx.arc(dx,dy,8,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle="#92fff3";ctx.beginPath();ctx.moveTo(cx,cy-7);ctx.lineTo(cx+5,cy+5);ctx.lineTo(cx,cy+2);ctx.lineTo(cx-5,cy+5);ctx.fill();
    for(const {b,p:[x,y]} of points.filter(({b})=>b.level===steps[step][0]&&b!==target).sort((a,b)=>a.p[2]-b.p[2]))
      label(x,y,name(b),colour(b),b,false);
    for(const [text,x,y,color,face] of words){ctx.fillStyle=color;ctx.font=face;ctx.fillText(text,x,y)}
  }
  const vessel=$("vessel");
  vessel.setAttribute("aria-label",tr("Chọn tàu","Select ship"));
  // The real road from where the ship is now, or why there is none.
  function estimate() {
    const probe=new Flight(ship.list);
    probe.anchor=ship.anchor;probe.local.copy(ship.local);probe.sync();
    try{return probe.sail(target,{mode:"real",now:Date.now()})}catch(e){if(e instanceof RangeError)return null;throw e}
  }
  function facts() {
    const c=estimate(), box=$("facts"), here=c&&c.seconds<60;
    $("sail").disabled=!c||here;
    if(!c||here){
      const p=document.createElement("p");
      p.textContent=here?tr("Tàu đang ở đây.","The ship is already here."):
        tr("Xa hơn 4 triệu năm ánh sáng, vũ trụ giãn nở đáng kể trên đường đi nên phép tính chuyến đi thật không còn đúng. Bạn vẫn có thể đi nén hoặc nhảy.",
          "Beyond 4 million light-years the universe expands noticeably on the way, so the real voyage cannot be computed. You can still go compressed or jump.");
      box.replaceChildren(p);return;
    }
    box.replaceChildren(...[[tr("Bạn trên tàu","You, aboard"),span(c.seconds,lang)],[tr("Trái Đất trôi qua","On Earth"),span(c.road.earth,lang)],
      [tr("Tới nơi","You arrive"),date(Date.now()+c.seconds*1000,lang)],[tr("Nhanh nhất","Top speed"),speed(c.road.beta,lang)]].map(([term,value])=>{
      const cell=document.createElement("div"),a=document.createElement("small"),b=document.createElement("span");
      a.textContent=term;b.textContent=value;cell.append(a,b);return cell;
    }));
  }
  function budget(){
    const craft=fleet.find(v=>v.id===vessel.value);
    if(!craft)return;
    const {allowed}=passage(distance(target),craft);
    $("estimate").textContent=!allowed?tr("Ngoài tầm nhảy và đi nén. Chọn tàu lớn hơn.","Too far to jump or compress. Choose a larger ship."):
      craft.range===Infinity?tr("Nhảy và đi nén tới mọi nơi","Jumps and compresses to any place"):
      tr("Nhảy và đi nén tới ","Jumps and compresses up to ")+measure(craft.range,lang);
    $("fly").disabled=$("jump").disabled=!allowed;
    length.disabled=!allowed;
  }
  vessel.onchange=budget;
  function select(body) {
    const best=recommend(distance(body));
    const current=body===target?vessel.value:"";
    if(body!==target)step=Math.max(0,steps.findIndex(s=>s[0]===body.level));
    target=body;
    vessel.replaceChildren(...fleet.map(v=>new Option(v.name+(v===best?" ★":""),v.id)));
    vessel.value=current||best?.id||fleet.at(-1).id;
    $("destination").textContent=name(body);
    $("distance").textContent=measure(distance(body),lang);
    budget();facts();
    for(const [b,row] of rows)row.setAttribute("aria-pressed",String(b===body));
    mark();paint();
  }
  function reveal() {
    const row=rows.get(target), list=$("targets");
    if(row)list.scrollTop=Math.max(0,row.offsetTop-list.clientHeight/2);
  }
  function refresh() {
    $("stars").setAttribute("aria-pressed",String(!gas));
    $("clouds").setAttribute("aria-pressed",String(gas));
    const q=plain($("search").value.trim());
    const found=ship.list.filter(b=>q?[b.id,b.name.vi,b.name.en].some(s=>plain(s).includes(q)):!!b.cloud===gas);
    const level=b=>steps.findIndex(s=>s[0]===b.level);
    found.sort((a,b)=>level(a)-level(b)||(a.id==="earth"?-1:b.id==="earth"?1:0)||distance(a)-distance(b));
    shown=q||gas?found:ship.list.filter(b=>!b.cloud);
    rows=new Map();
    const nodes=[];
    let group=null;
    for(const b of found){
      if(!q&&!gas&&b.level!==group){
        group=b.level;
        const head=document.createElement("h2"), s=steps[level(b)];
        head.dataset.head=group;head.textContent=tr(s[1],s[2]);nodes.push(head);
      }
      const row=document.createElement("button");
      row.type="button";row.dataset.id=b.id;
      row.textContent=(ship.visited.has(b.id)?"✓ ":"")+name(b);
      const d=document.createElement("small");
      d.textContent=measure(distance(b),lang);
      row.append(d);row.onclick=()=>select(b);
      rows.set(b,row);nodes.push(row);
    }
    $("targets").replaceChildren(...nodes);
    $("targets").scrollTop=0;
    const empty=!found.length;
    $("assignment").hidden=$("ways").hidden=$("sail").hidden=$("facts").hidden=empty;
    for(const id of ["track","fly","jump","sail"])$(id).disabled=empty;
    if(empty){
      $("destination").textContent=tr("Không tìm thấy","No results");$("distance").textContent="";
      points=[];ctx.clearRect(0,0,canvas.width,canvas.height);return;
    }
    if(!found.includes(target)){target=null;select(found[0])}
    else select(target);
    reveal();
  }
  canvas.onclick=e=>{
    const hit=points.map(({b,p})=>({b,d:Math.hypot(p[0]-e.offsetX,p[1]-e.offsetY)})).sort((a,b)=>a.d-b.d)[0];
    if(hit && hit.d<24){
      if(!rows.has(hit.b)){gas=!!hit.b.cloud;$("search").value="";refresh()}
      select(hit.b);reveal();
    }
  };
  $("stars").onclick=()=>{gas=false;$("search").value="";refresh()};
  $("clouds").onclick=()=>{gas=true;$("search").value="";refresh()};
  $("search").oninput=refresh;
  for(const id of ["track","fly","jump","sail"]) $(id).onclick=()=>{
    const craft=fleet.find(v=>v.id===vessel.value), seconds=Number(length.value);
    dialog.close();depart(target,id,craft,seconds);
  };
  new ResizeObserver(()=>{if(shown.length||onTrip)paint()}).observe(canvas);
  // The ship moves while the chart is open: this trip five times a second, the other steps once a second.
  let turns=0;
  function tick(){
    if(!dialog.open){clearInterval(timer);timer=0;return}
    turns++;
    if(onTrip&&!ship.course){   // arrived, or stopped elsewhere: the chart of where we are
      leaveTrip();step=Math.max(0,steps.findIndex(s=>s[0]===target.level));refresh();mark();return;
    }
    if(onTrip||(ship.course&&turns%5===0))paint();
  }
  dialog.addEventListener("close",()=>{clearInterval(timer);timer=0;leaveTrip()});
  // With no place asked for and a course on, the chart opens on this trip.
  return choice=>{
    const trip=!choice&&!!ship.course;
    target=choice||ship.target;gas=!!target.cloud;$("search").value="";
    step=Math.max(0,steps.findIndex(s=>s[0]===target.level));
    vessel.replaceChildren();
    leaveTrip();
    dialog.showModal();refresh();
    if(trip)enterTrip();
    mark();
    if(!timer)timer=setInterval(tick,200);
  };
}
