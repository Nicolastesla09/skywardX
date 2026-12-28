// SKY-186. Reparent the actual controls to retain all existing actions and live state.
// Restore before target handlers run so the picker that opens next can receive focus.
window.SkyOrbitTools = function (doc, sync) {
  const byId=id=>doc.getElementById(id);
  const dialog=byId("orbit-tools"), trigger=byId("btn-rail-more"), rail=byId("sky-right-rail");
  const group=byId("sky-right-orbit-group"), lab=byId("btn-lab");
  const anchors=[group,lab].map(node=>{
    const mark=doc.createComment(node.id);
    node.before(mark);
    return {mark,node};
  });
  function close() {
    if(dialog.open)dialog.close();
    for(const {mark,node} of anchors) if(node.parentNode===dialog)mark.after(node);
    trigger.setAttribute("aria-expanded","false");
  }
  function show(){
    dialog.append(group,lab);
    dialog.showModal();
    sync();
  }
  function update(active,en,opts) {
    rail.classList.toggle("orbit-tools",active);
    trigger.setAttribute("aria-controls",active?dialog.id:"sky-rail-scroll");
    if(!active){
      if(dialog.open)close();
      trigger.removeAttribute("aria-haspopup");
      return;
    }
    const word=(opts&&opts.toolsLabel)||(en?"Tools":"Công cụ");
    const label="☰ "+word;
    trigger.textContent=label;
    trigger.setAttribute("aria-label",word);
    trigger.setAttribute("aria-haspopup","dialog");
    trigger.setAttribute("aria-expanded",String(dialog.open));
    byId("orbit-tools-title").textContent=word;
    byId("orbit-tools-close").setAttribute("aria-label",(opts&&opts.closeLabel)||(en?"Close":"Đóng"));
  }
  dialog.addEventListener("cancel",e=>{e.preventDefault();close()});
  dialog.addEventListener("click",e=>{
    if(e.target.closest("button"))close();
    else if(e.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
    }
  },true);
  return {show,update,close};
};
