import {condition,strike} from "./living.mjs";
const $=id=>document.getElementById(id);

export function inspection(ship,current,t){
  const panel=$("tissue");
  const phases={
    seal:t("Đang khép vết rách","Sealing rupture"),
    regrow:t("Đang tái tạo lớp vỏ","Regrowing shell"),
    whole:t("Vỏ nguyên vẹn","Shell intact")
  };
  const traits={
    shield:t("Lớp vảy đan giảm 38% tổn thương. Vết rách khép chậm hơn.","Overlapping scales absorb 38% of damage. Tears close more slowly."),
    mend:t("Sợi vỏ khép nhanh hơn gấp đôi, tiêu hao nhiều dự trữ hơn.","Fibres close tears over twice as fast and draw more stock.")
  };
  $("shellButton").textContent=t("Vỏ sống · Kiểm tra và thích nghi","Living hull · Inspect and adapt");
  $("tissueTitle").textContent=t("Vỏ sống","Living hull");
  $("strengthLabel").textContent=t("Độ bền","Integrity");
  $("stockLabel").textContent=t("Dự trữ","Stock");
  $("traitLabel").textContent=t("Di truyền giả tưởng","Fictional inheritance");
  $("shield").textContent=t("Vảy giáp","Armour");
  $("mend").textContent=t("Tái sinh","Regrow");
  $("impact").textContent=t("Thử va chạm","Test impact");
  $("tissueExit").ariaLabel=t("Trở lại chuyến bay","Return to flight");
  let last="";
  function read(){
    const m=current(), {phase,integrity,reserve}=condition(m);
    if(last!==phase){
      last=phase;
      $("repairPhase").textContent=phases[phase];
      panel.dataset.phase=phase;
    }
    const memory=t("Ký ức","Memory")+" "+m.memory+"/5 · "+t("Kháng","Resist")+" +"+(3*m.memory)+"%";
    if($("memory").textContent!==memory)$("memory").textContent=memory;
    $("strength").value=integrity;
    $("stock").value=reserve;
    $("strengthValue").textContent=integrity+"%";
    $("stockValue").textContent=reserve+"%";
  }
  function select(trait){
    current().trait=trait;
    for(const id of ["shield","mend"])$(id).setAttribute("aria-pressed",String(id===trait));
    $("traitInfo").textContent=traits[trait];
  }
  for(const id of ["shield","mend"])$(id).onclick=()=>select(id);
  $("impact").onclick=()=>{strike(current(),.68);read()};
  return {panel,read,show(){
    $("hullNumber").textContent=ship.craft.name.toUpperCase()+"  /  AKASHA";
    last="";read();select(current().trait);
    panel.showModal();
  }};
}
