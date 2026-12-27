import { fleet, recommend, passage } from "./mission.mjs";
import { KM_PER_LY } from "./navigation.mjs";
const $=id=>document.getElementById(id);
export function measure(d,lang) {
  const unit = d>=.001 ? " ly" : " km";
  const n = d>=.001 ? d : d*KM_PER_LY;
  return n.toLocaleString(lang==="vi"?"vi-VN":"en-US",{maximumFractionDigits:n<10?3:1})+unit;
}
export function chart(ship,lang,depart) {
  const dialog=$("atlas"), canvas=$("chart"), ctx=canvas.getContext("2d");
  const tr=(vi,en)=>lang==="vi"?vi:en;
  const distance=b=>ship.position.distanceTo(b.pos);
  const name=b=>b.name[lang];
  let target, gas, overview=false, points=[],visible=[];
  $("mapTitle").textContent=tr("Bản đồ Không Gian","Space chart");
  $("search").placeholder=tr("Tìm hành tinh, sao hoặc tinh vân","Find a planet, star or nebula");
  $("search").setAttribute("aria-label",$("search").placeholder);
  $("stars").textContent=tr("Hành tinh & Sao","Planets & Stars");
  $("clouds").textContent=tr("Tinh vân","Nebulae");
  $("track").textContent=tr("Đánh dấu","Mark");
  $("fly").textContent=tr("Bay đến","Cruise");
  $("jump").textContent=tr("Nhảy đến","Jump");
  // Galactic plane, centred on the Sun. Linear scale keeps the plotted course straight.
  function paint() {
    if(!dialog.open)return;
    const w=canvas.clientWidth,h=canvas.clientHeight,k=Math.min(devicePixelRatio,2);
    canvas.width=w*k;canvas.height=h*k;ctx.scale(k,k);
    const local=!overview && !gas && target.pos.length()<21;
    const solar=!overview && !gas && target.type==="planet";
    const radius=overview?57000:solar?Math.max(0.00025,ship.position.length()*1.35,target.pos.length()*1.35):local?21:Math.max(9300,ship.position.length()*1.12,target.pos.length()*1.12);
    const centre=overview?26670:0;
    $("zoom").textContent=overview?tr("Thu gần","Zoom in"):tr("Toàn cảnh","Galaxy");
    const scale=Math.min(w,h)*.44/radius;
    const project=v=>[w/2-v.z*scale,h/2-(v.x-centre)*scale];
    const dot=(x,y,r,c)=>{
      ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    };
    const glow=ctx.createRadialGradient(w*.6,0,1,w*.6,0,w*.9);
    glow.addColorStop(0,"#173e52");glow.addColorStop(1,"#030911");
    ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
    for(let i=1;i<520;i++)dot(w*(Math.sin(i*13.7)*.5+.5),h*(Math.sin(i*1.12)*.5+.5),.55,"#a3dcff55");
    if(overview){
      // Illustrative four-arm disc. Its origin is the galactic centre, unlike the local view.
      const random=FilmKit.rng(811);
      for(let i=0;i<11000;i++){
        const u=random(),r=scale*(1100+50000*u);
        const angle=(i%4)*Math.PI/2+Math.log(u+.035)*3.5+(random()-.5)*.58;
        const dust=scale*6000*(random()-.5);
        dot(w/2+Math.cos(angle)*r+dust,h/2+Math.sin(angle)*r+dust,random()*1.7,u<.3?"#ffe4b739":"#abdcff38");
      }
    }
    ctx.strokeStyle="#90c5dc30";
    for(let i=1;i<=4;i++){
      ctx.beginPath();ctx.arc(w/2,h/2,i*radius*scale/4,0,Math.PI*2);ctx.stroke();
    }
    for(let i=0;i<12;i++){
      ctx.beginPath();ctx.moveTo(w/2,h/2);
      ctx.lineTo(w/2+Math.cos(i*Math.PI/6)*radius*scale,h/2+Math.sin(i*Math.PI/6)*radius*scale);ctx.stroke();
    }
    const [dx,dy]=project(target.pos);
    let [sx,sy]=project(ship.position);
    const factor=Math.max(1,Math.abs(sx-w/2)/(w*.45),Math.abs(sy-h/2)/(h*.41));
    sx=w/2+(sx-w/2)/factor;sy=h/2+(sy-h/2)/factor;
    ctx.strokeStyle="#ffe3a0";ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(dx,dy);ctx.stroke();ctx.setLineDash([]);
    points=visible.map(b=>({b,p:project(b.pos)}));
    ctx.font="12px 'Be Vietnam Pro', sans-serif";
    const label=(x,y,text,color)=>{
      const size=ctx.measureText(text).width;
      ctx.fillStyle=color;ctx.fillText(text,Math.max(5,Math.min(w-size-6,x+10)),Math.max(15,Math.min(h-25,y-10)));
    };
    for(const {b,p:[x,y]} of points) {
      const c=b.cloud?"#edafef":b.type==="planet"?"#f3c97b":ship.visited.has(b.id)?"#79efd5":"#cfebff";
      dot(x,y,b.cloud?10:b.type==="planet"?7:4,c+"22");dot(x,y,b.cloud?4:b.type==="planet"?3:2,c);
      if(!overview&&(gas||b.type==="planet"||b.id==="Sirius") && b!==target && Math.hypot(dx-x,dy-y)>42 && Math.hypot(sx-x,sy-y)>42)
        label(x,y,b.cloud?b.id:name(b),c);
    }
    ctx.strokeStyle="#ffd18a";ctx.beginPath();ctx.arc(dx,dy,9,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle="#92fff3";ctx.beginPath();ctx.moveTo(sx,sy-8);ctx.lineTo(sx+6,sy+6);ctx.lineTo(sx,sy+3);ctx.lineTo(sx-6,sy+6);ctx.fill();
    label(dx,dy,name(target),"#ffe3a0");
    if(Math.hypot(dx-sx,dy-sy)>32)label(sx,sy+25,tr("Tàu","Ship"),"#92fff3");
    $("scale").textContent=overview?tr("Mô hình · Ngân Hà","Milky Way · Model"):tr("↑ Tâm Ngân Hà · Vòng ","↑ Galactic centre · Ring ")+measure(radius/4,lang);
  }
  const vessel=$("vessel");
  vessel.setAttribute("aria-label",tr("Chọn chiến hạm","Select ship"));
  const number=n=>n.toLocaleString(lang==="vi"?"vi-VN":"en-US",{maximumFractionDigits:2});
  function budget(){
    const craft=fleet.find(v=>v.id===vessel.value);
    if(!craft)return;
    const {allowed,years,properYears}=passage(distance(target),craft);
    const eta=n=>n<.01?"<0.01":number(n);
    const prefix=craft.metres+" m · "+number(craft.beta)+" c · ";
    $("estimate").textContent=prefix+(allowed?
      tr("Bay ≥ "+eta(years)+" năm Trái Đất · "+eta(properYears)+" năm trên tàu",
         "Cruise ≥ "+eta(years)+" Earth years · "+eta(properYears)+" on board"):
      tr("Ngoài tầm. Chọn hạm lớn hơn.","Out of range. Select a larger ship."));
    $("fly").disabled=$("jump").disabled=!allowed;
  }
  vessel.onchange=budget;
  function select(body) {
    const best=recommend(distance(body));
    const current=body===target?vessel.value:"";
    target=body;
    vessel.replaceChildren(...fleet.map(v=>new Option(v.name+" · "+number(v.range)+" ly"+(v===best?" ★":""),v.id)));
    vessel.value=current||best?.id||fleet.at(-1).id;
    budget();
    $("destination").textContent=name(body);
    $("distance").textContent=measure(distance(body),lang)+tr(" · Nhảy giả tưởng"," · Fictional jump");
    for(const b of $("targets").children)b.setAttribute("aria-pressed",String(b.dataset.id===body.id));
    paint();
  }
  function refresh() {
    $("stars").setAttribute("aria-pressed",String(!gas));
    $("clouds").setAttribute("aria-pressed",String(gas));
    const q=$("search").value.trim().toLowerCase();
    visible=ship.list.filter(b=>q?[b.id,b.name.vi,b.name.en].some(s=>s.toLowerCase().includes(q)):!!b.cloud===gas);
    visible.sort((a,b)=>a.id==="earth"?-1:b.id==="earth"?1:(a.type==="planet"?0:1)-(b.type==="planet"?0:1)||distance(a)-distance(b));
    const rows=visible.map(b=>{
      const row=document.createElement("button");
      row.dataset.id=b.id;
      row.textContent=(ship.visited.has(b.id)?"✓ ":"")+name(b);
      const d=document.createElement("small");
      d.textContent=measure(distance(b),lang);
      row.append(d);row.onclick=()=>select(b);
      return row;
    });
    $("targets").replaceChildren(...rows);
    $("targets").scrollTop=0;
    const empty=!rows.length;
    $("track").disabled=$("fly").disabled=$("jump").disabled=empty;
    $("assignment").hidden=empty;
    if(empty){
      $("destination").textContent=tr("Không tìm thấy","No results");$("distance").textContent="";
      points=[];ctx.clearRect(0,0,canvas.width,canvas.height);return;
    }
    if(!visible.includes(target)){target=visible[0];vessel.replaceChildren()}
    select(target);
    rows[visible.indexOf(target)].scrollIntoView({block:"nearest"});
  }
  canvas.onclick=e=>{
    const hit=points.map(({b,p})=>({b,d:Math.hypot(p[0]-e.offsetX,p[1]-e.offsetY)})).sort((a,b)=>a.d-b.d)[0];
    if(hit && hit.d<24){
      select(hit.b);
      $("targets").children[visible.indexOf(target)].scrollIntoView({block:"nearest"});
    }
  };
  $("zoom").onclick=()=>{if(visible.length){overview=!overview;paint()}};
  $("stars").onclick=()=>{gas=false;$("search").value="";refresh()};
  $("clouds").onclick=()=>{gas=true;$("search").value="";refresh()};
  $("search").oninput=refresh;
  for(const id of ["track","fly","jump"]) $(id).onclick=()=>{dialog.close();depart(target,id,fleet.find(v=>v.id===vessel.value))};
  new ResizeObserver(()=>{if(visible.length)paint()}).observe(canvas);
  return (choice=ship.target)=>{
    vessel.replaceChildren();target=choice;overview=false;gas=!!choice.cloud;$("search").value="";
    dialog.showModal();refresh();
  };
}
