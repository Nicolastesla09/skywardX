// SKY-230. The traveller's log: departures, arrivals, things passed, own notes and small pictures of the view,
// the card shown on coming back, and the whole journey written to a file and read from one.
// The pictures stay in IndexedDB, the save keeps only their id. A file from outside is never trusted:
// only known fields of known shapes pass, the flight model must accept them, and text is only ever shown as text.
import { KEY } from "./journey.mjs";
import { Flight } from "./navigation.mjs";
import { date, measure, span } from "./map.mjs";
const $=id=>document.getElementById(id);
const FILE_APP="skywardx-voyage", MAX_FILE=8e6, MAX_PICTURES=60, MAX_PICTURE=4e5, MAX_SAVE=64*1024-1;
const ID=/^[\w-]{1,64}$/, PICTURE=/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
const TYPES=new Set(["depart","arrive","stop","jump","event","note","picture"]);

const bad=()=>{throw TypeError("Not a journey")};
const object=v=>v&&typeof v==="object"&&!Array.isArray(v)?v:bad();
const text=(v,max)=>typeof v==="string"?[...v].slice(0,max).join(""):"";
const number=(v,max=1e300)=>typeof v==="number"&&Number.isFinite(v)&&Math.abs(v)<=max?v:bad();
const positive=(v,max)=>Number.isFinite(v)&&v>=0&&v<=max?v:0;
const numbers=(v,n)=>Array.isArray(v)&&v.length===n?v.map(x=>number(x)):bad();
const place=b=>({id:text(object(b).id,80)||bad(),type:text(b.type,20),unit:number(b.unit),rings:!!b.rings,
  name:{vi:text(b.name?.vi,200),en:text(b.name?.en,200)},pos:numbers(b.pos,3)});
function road(c){
  object(c);
  const out={mode:c.mode==="real"||c.mode==="cruise"?c.mode:bad(),wall:!!c.wall,began:number(c.began,8.6e15),
    seconds:number(c.seconds),t:number(c.t),line:number(c.line),arc:number(c.arc),origin:place(c.origin),target:place(c.target),
    initial:numbers(c.initial,4),outward:c.outward?numbers(c.outward,3):null,tangent:c.tangent?numbers(c.tangent,3):null,
    aboard:positive(c.aboard,1e13),passed:Array.isArray(c.passed)?c.passed.slice(0,256).map(x=>text(x,40)):[],
    skip:positive(c.skip,1e13),hurried:positive(c.hurried,8.6e15),
    counted:{ship:number(c.counted?.ship),earth:number(c.counted?.earth),skip:positive(c.counted?.skip,1e13)}};
  for(const key of ["startOff","endAt","endOff","start","end","earthAt","sun"])out[key]=numbers(c[key],3);
  return out;
}
function entry(e){
  if(!e||typeof e!=="object"||!TYPES.has(e.type)||!Number.isFinite(e.at)||Math.abs(e.at)>8.6e15)return null;
  const out={type:e.type,at:e.at};
  for(const [key,max] of [["id",80],["vi",300],["en",300],["text",500]])if(typeof e[key]==="string")out[key]=text(e[key],max);
  if(typeof e.pic==="string"&&ID.test(e.pic))out.pic=e.pic;
  return out;
}
// The journey and pictures of a file, cleaned. Throws on anything that cannot be trusted.
export function readFile(raw,list){
  if(typeof raw!=="string"||raw.length>MAX_FILE)bad();
  const file=object(JSON.parse(raw));
  if(file.app!==FILE_APP||file.v!==1)bad();
  const journey=cleanJourney(file.journey,list);
  const pictures=Object.entries(file.pictures&&typeof file.pictures==="object"?file.pictures:{}).slice(0,MAX_PICTURES)
    .filter(([id,url])=>ID.test(id)&&typeof url==="string"&&url.length<=MAX_PICTURE&&PICTURE.test(url));
  return {journey,pictures};
}
// A journey from a file, the server or a code: only known fields of known shapes, accepted by the flight model.
export function cleanJourney(raw,list){
  const j=object(raw);
  if(j.v!==1||!ID.test(j.id)||!Number.isSafeInteger(j.rev)||j.rev<0||j.rev>1e12||!Array.isArray(j.log))bad();
  const journey={v:1,id:j.id,rev:j.rev,updated:positive(j.updated,8.6e15),craft:text(j.craft,20)||null,
    anchor:text(j.anchor,80)||bad(),at:numbers(j.at,3),local:numbers(j.local,3),q:numbers(j.q,4),target:text(j.target,80),
    course:j.course?road(j.course):null,
    visited:Array.isArray(j.visited)?j.visited.slice(0,600).map(x=>text(x,80)):[],
    log:j.log.slice(-400).map(entry).filter(Boolean),
    clocks:Object.fromEntries(["ship","earth","real"].map(k=>[k,positive(j.clocks?.[k],1e18)]))};
  const probe=new Flight(list);
  probe.unpack(structuredClone(journey));
  if(probe.course)probe.resume(Date.now());
  if(!probe.position.toArray().every(Number.isFinite))bad();
  return journey;
}

function database(){
  return new Promise((done,fail)=>{
    const open=indexedDB.open("skyward_voyage_pictures",1);
    open.onupgradeneeded=()=>open.result.createObjectStore("p");
    open.onsuccess=()=>done(open.result);
    open.onerror=()=>fail(open.error);
  });
}
async function pictures(write,run){
  const db=await database();
  try{
    return await new Promise((done,fail)=>{
      const tx=db.transaction("p",write?"readwrite":"readonly"), request=run(tx.objectStore("p"));
      tx.oncomplete=()=>done(request?.result);
      tx.onerror=tx.onabort=()=>fail(tx.error);
    });
  }finally{db.close()}
}

// A WebView inside the app drops a browser download without a word, so it is not counted as a way there.
const native=()=>!!window.Capacitor?.isNativePlatform?.();
// The same ways as the sky's photo (SKY-078): the phone's share sheet where it takes files, else a download.
// "shared", "saved", "cancelled", or "no" when this device has neither.
async function give(blob,name){
  try{
    const file=new File([blob],name,{type:blob.type});
    if(navigator.share&&navigator.canShare?.({files:[file]})){
      await navigator.share({files:[file],title:name});
      return "shared";
    }
  }catch(e){if(e?.name==="AbortError")return "cancelled"}
  if(native())return "no";
  const link=document.createElement("a");
  link.href=URL.createObjectURL(blob);link.download=name;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  return "saved";
}
const blobOf=url=>{
  const [head,data]=url.split(",");
  return new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:head.slice(5,head.indexOf(";"))});
};

export function logbook({lang,list,journey,save,snapshot,replace,here,confirm}){
  const t=(vi,en)=>lang==="vi"?vi:en;
  const dialog=$("voyageLog"), words=$("noteText");
  $("voyageTitle").textContent=t("Nhật ký hành trình","Voyage log");
  words.placeholder=t("Hôm nay bạn thấy gì?","What did you see today?");
  words.setAttribute("aria-label",t("Ghi chép của bạn","Your note"));
  $("noteAdd").textContent=t("Ghi lại","Write down");
  $("shoot").textContent=t("Chụp cảnh ngoài kính","Picture of the view");
  $("exportLog").textContent=t("Lưu ra tệp","Save to a file");
  $("importLog").textContent=t("Mở từ tệp","Open a file");
  $("restorePrevious").textContent=t("Lấy lại hành trình trước","Restore the previous journey");
  $("copyButton").textContent=t("Chép chữ","Copy the text");
  $("copyText").setAttribute("aria-label",t("Chuyến đi dạng chữ","The journey as text"));
  const BACKUP=KEY+"_before_import";
  function say(message){$("logStatus").textContent=message}
  function totals(){
    const c=journey.clocks;
    $("totals").replaceChildren(...[[t("Bạn đã sống trên tàu","Time you have lived aboard"),c.real],
      [t("Đồng hồ tàu, tính cả đường đi nén","Ship's clock, compressed trips included"),c.ship],
      [t("Trái Đất đã trôi qua","Passed on Earth"),c.earth]].map(([term,seconds])=>{
      const row=document.createElement("div"),a=document.createElement("small"),b=document.createElement("span");
      a.textContent=term;b.textContent=seconds?span(seconds,lang):t("chưa có","none yet");row.append(a,b);return row;
    }));
  }
  function title(e){
    const where=e[lang]||e.id||"";
    if(e.type==="depart")return t("Khởi hành đi ","Set out for ")+where;
    if(e.type==="arrive")return t("Tới ","Arrived at ")+where;
    if(e.type==="stop")return t("Dừng giữa đường tới ","Stopped on the way to ")+where;
    if(e.type==="jump")return t("Nhảy tới ","Jumped to ")+where;
    if(e.type==="note")return e.text;
    if(e.type==="picture")return t("Ảnh gần ","A picture near ")+where;
    return where;
  }
  async function draw(){
    totals();
    const images=[];
    const rows=journey.log.slice().reverse().map(e=>{
      const row=document.createElement("li"),when=document.createElement("small"),what=document.createElement("p");
      when.textContent=date(e.at,lang);what.textContent=String(title(e)??"");
      if(e.type==="note")row.className="note";
      row.append(when,what);
      if(e.type==="picture"&&ID.test(e.pic||""))images.push([row,e.pic,String(title(e))]);
      return row;
    });
    if(!rows.length){
      const row=document.createElement("li");
      row.textContent=t("Chưa có gì. Chọn một nơi trên bản đồ rồi khởi hành.","Nothing yet. Choose a place on the chart and set out.");
      rows.push(row);
    }
    $("entries").replaceChildren(...rows);
    for(const [row,id,alt] of images){
      try{
        const url=await pictures(false,store=>store.get(id));
        if(typeof url!=="string"||!PICTURE.test(url))continue;
        const image=new Image();image.src=url;image.alt=alt;row.append(image);
        const keep=document.createElement("button");
        keep.type="button";keep.textContent=t("Lưu ảnh","Save the picture");
        keep.onclick=async()=>{
          const how=await give(blobOf(url),"skywardx-voyage-"+id+(url.startsWith("data:image/png")?".png":url.startsWith("data:image/webp")?".webp":".jpg"));
          say(how==="no"?t("Máy này không lưu được ảnh ra ngoài. Ảnh vẫn nằm trong nhật ký.","This device cannot save the picture elsewhere. It stays in the log."):
            how==="saved"?t("Đã lưu ảnh.","Picture saved."):"");
        };
        row.append(keep);
      }catch{}
    }
  }
  // SKY-231: going on with the voyage on another device.
  let sync=null, codeBusy=false;
  const code=$("codeText");
  $("elsewhereTitle").textContent=t("Đi tiếp trên máy khác","Go on at another device");
  $("signIn").textContent=t("Đăng nhập","Sign in");
  $("signIn").href="./index.html?lang="+lang;
  $("useAccount").textContent=t("Gửi vào tài khoản này","Send to this account");
  $("makeCode").textContent=t("Lấy mã chuyển sang máy khác","Get a code for another device");
  $("codeLabel").textContent=t("Nhập mã","Enter a code");
  $("claimCode").textContent=t("Nhận chuyến đi","Fetch the journey");
  const time=ms=>new Date(ms).toLocaleTimeString(lang==="vi"?"vi-VN":"en-US",{hour:"2-digit",minute:"2-digit"});
  const codeSay=message=>{$("codeStatus").textContent=message};
  const why=error=>error==="bad_code"?t("Mã sai, đã dùng rồi hoặc đã hết hạn.","That code is wrong, used already or out of time."):
    error==="rate_limited"?t("Thử nhiều lần quá. Đợi vài phút rồi thử lại.","Too many tries. Wait a few minutes."):
    error==="too_large"?t("Chuyến đi này quá lớn để gửi.","This journey is too large to send."):
    t("Chưa đồng bộ được. Chuyến đi vẫn được lưu trên máy này.","Cannot sync right now. The journey is still saved on this device.");
  function syncState(){
    const state=sync?.state||"unknown";
    const line=state==="ok"?t("Đã đồng bộ với tài khoản của bạn lúc ","Synced with your account at ")+time(Date.now())+".":
      state==="out"?t("Đăng nhập thì chuyến đi tự đi theo bạn. Đăng nhập ở trang chính, thẻ Tôi.","Sign in and the journey follows you. Sign in on the main page, under Me."):
      state==="declined"?t("Chuyến đi này không được gửi vào tài khoản đang đăng nhập.","This journey is not sent to the account signed in now."):
      state==="undecided"?t("Có hai chuyến đi khác nhau. Chưa gửi gì cho tới khi bạn chọn.","There are two different journeys. Nothing is sent until you choose."):
      state==="unreachable"||state==="unreadable"?why():"";
    if($("syncStatus").textContent!==line)$("syncStatus").textContent=line;
    $("elsewhere").hidden=state==="absent";   // no server behind the codes: do not offer them
    $("signIn").hidden=state!=="out";
    $("useAccount").hidden=state!=="declined";
  }
  $("useAccount").onclick=()=>sync.allow();
  $("makeCode").onclick=async()=>{
    if(codeBusy)return;
    codeBusy=true;codeSay("");$("codeShown").hidden=true;
    const made=await sync.makeCode();
    codeBusy=false;
    if(!made.ok){codeSay(why(made.error));return}
    $("codeValue").textContent=made.code;
    $("codeUntil").textContent=t("Dùng được một lần, tới "+time(made.until)+". Máy kia nhận một bản chép: từ đó mỗi máy đi chuyến của riêng nó.",
      "Works once, until "+time(made.until)+". The other device gets a copy: from then on each has a journey of its own.");
    $("codeShown").hidden=false;
    $("codeShown").scrollIntoView({block:"nearest"});
  };
  async function fetchByCode(){
    codeBusy=true;codeSay("");
    const got=await sync.claim(code.value);
    codeBusy=false;
    if(!got.ok){codeSay(why(got.error));return}
    let done=false;
    try{done=replaceHere(got.journey)}catch{}
    if(!done){codeSay(t("Máy này không nhận được chuyến đi.","This device could not take the journey."));return}
    code.value="";draw();
    codeSay(t("Đã nhận chuyến đi. Đây là bản chép: từ giờ máy này và máy kia đi riêng.","The journey is here. It is a copy: this device and the other go their own ways now."));
    sync.run();
  }
  let replaceHere=()=>false, worthAsking=()=>false;
  $("codeForm").onsubmit=e=>{
    e.preventDefault();
    if(codeBusy||!code.value.trim())return;
    if(!worthAsking()){fetchByCode();return}
    confirm({title:t("Thay chuyến đi trên máy này?","Replace the journey on this device?"),
      text:t("Chuyến đi theo mã sẽ thay cho chuyến ở đây. Chuyến ở đây được giữ lại để bạn lấy lại trong nhật ký.","The journey behind the code takes the place of the one here. The one here is kept, and the log can restore it."),
      keep:t("Giữ chuyến này","Keep this one"),leave:t("Nhận chuyến kia","Take the other")},fetchByCode);
  };
  // Keep a journey aside where "restore the previous journey" looks for it.
  function aside(other){
    try{localStorage.setItem(BACKUP,JSON.stringify(other));$("restorePrevious").hidden=false}catch{}
  }
  function connect(client,{replace,occupied}){
    sync=client;replaceHere=replace;worthAsking=occupied;syncState();
  }
  function enter(typed){
    code.value=String(typed).replace(/[^A-Za-z0-9 -]/g,"").slice(0,16).toUpperCase();
    $("elsewhere").open=true;
    show();
    $("codeForm").scrollIntoView({block:"center"});
  }
  // A jump or a picture, after what led to it has been written.
  function add(type,extra){
    const b=here();
    save();
    journey.record(type,{id:b.id,vi:b.name.vi,en:b.name.en,...extra});
    return save();
  }
  $("noteForm").onsubmit=e=>{
    e.preventDefault();
    if(!words.value.trim())return;
    journey.note(words.value);
    if(journey.stale){say(t("Chưa ghi được: chuyến đi đang ở một thẻ khác.","Not saved: the journey has moved to another tab."));return}
    words.value="";say("");draw();
  };
  $("shoot").onclick=async()=>{
    dialog.close();
    try{
      const url=await snapshot(), id=Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);
      await pictures(true,store=>store.put(url,id));
      const keys=(await pictures(false,store=>store.getAllKeys())).sort();
      if(keys.length>MAX_PICTURES)await pictures(true,store=>{for(const k of keys.slice(0,keys.length-MAX_PICTURES))store.delete(k)});
      add("picture",{pic:id});
      show(t("Đã thêm ảnh.","Picture added."));
    }catch{show(t("Máy này không lưu được ảnh.","This device could not keep the picture."))}
  };
  $("exportLog").onclick=async()=>{
    save();
    try{
      const saved=JSON.parse(localStorage.getItem(KEY)), kept={};
      for(const e of saved.log)if(e.type==="picture"&&ID.test(e.pic||"")){
        const url=await pictures(false,store=>store.get(e.pic)).catch(()=>null);
        if(url)kept[e.pic]=url;
      }
      const out=JSON.stringify({app:FILE_APP,v:1,journey:saved,pictures:kept});
      const how=await give(new Blob([out],{type:"application/json"}),"skywardx-voyage-"+new Date().toISOString().slice(0,10)+".json");
      if(how==="no"){
        // Last way: the journey as text, without the pictures, to keep somewhere and save as a .json file.
        $("copyText").value=JSON.stringify({app:FILE_APP,v:1,journey:saved,pictures:{}});
        $("copyBox").hidden=false;
        say(t("Máy này không lưu được tệp. Hãy chép đoạn chữ dưới đây và giữ thành một tệp .json.","This device cannot save a file. Copy the text below and keep it as a .json file."));
      } else say(how==="saved"?t("Đã lưu tệp chuyến đi.","Journey file saved."):how==="shared"?t("Đã gửi tệp chuyến đi.","Journey file shared."):"");
    }catch{say(t("Không lưu được tệp.","The file could not be saved."))}
  };
  $("copyButton").onclick=async()=>{
    try{await navigator.clipboard.writeText($("copyText").value);say(t("Đã chép.","Copied."))}
    catch{$("copyText").focus();$("copyText").select();say(t("Hãy bôi đen và chép bằng tay.","Select the text and copy it by hand."))}
  };
  $("importLog").onclick=()=>$("importFile").click();
  $("importFile").onchange=async()=>{
    const file=$("importFile").files[0];
    $("importFile").value="";
    if(!file)return;
    let read;
    try{
      if(file.size>MAX_FILE)bad();
      read=readFile(await file.text(),list);
    }catch{say(t("Tệp này không phải một chuyến đi đọc được. Không có gì thay đổi.","This file is not a journey that can be read. Nothing changed."));return}
    confirm({title:t("Thay chuyến đi trên máy này?","Replace the journey on this device?"),
      text:t("Chuyến đi, nhật ký và đồng hồ trong tệp sẽ thay cho những gì đang có ở đây.","The journey, log and clocks in the file take the place of what is here."),
      keep:t("Giữ chuyến này","Keep this one"),leave:t("Thay bằng tệp","Use the file")},async()=>{
      try{
        for(const [id,url] of read.pictures)await pictures(true,store=>store.put(url,id)).catch(()=>{});
        take(read.journey);
      }catch{show(t("Máy này không đủ chỗ để nhận chuyến đi.","Not enough room on this device for that journey."))}
    });
  };
  // Put a journey in the place of the one here, which is set aside so that it can be fetched back.
  function take(journey){
    const now=Date.now(), old=localStorage.getItem(KEY);
    let rev=journey.rev;
    try{rev=Math.max(rev,JSON.parse(old).rev||0)}catch{}
    const next={...journey,rev:rev+1,updated:now};
    let out=JSON.stringify(next);
    while(new TextEncoder().encode(out).length>MAX_SAVE&&next.log.length){next.log.shift();out=JSON.stringify(next)}
    if(old)localStorage.setItem(BACKUP,old);
    replace(()=>localStorage.setItem(KEY,out));
  }
  $("restorePrevious").onclick=()=>{
    let kept;
    try{kept=readFile(JSON.stringify({app:FILE_APP,v:1,journey:JSON.parse(localStorage.getItem(BACKUP))}),list).journey}
    catch{say(t("Bản giữ lại không đọc được. Không có gì thay đổi.","The kept copy cannot be read. Nothing changed."));return}
    confirm({title:t("Lấy lại hành trình trước?","Restore the previous journey?"),
      text:t("Hành trình đang có sẽ được giữ lại thay chỗ, nên bạn vẫn đổi lại được.","The journey here now is kept in its place, so you can swap back."),
      keep:t("Giữ chuyến này","Keep this one"),leave:t("Lấy lại","Restore")},()=>{
      try{take(kept)}catch{show(t("Máy này không đủ chỗ để nhận chuyến đi.","Not enough room on this device for that journey."))}
    });
  };
  function show(message=""){
    say(message);
    $("copyBox").hidden=true;
    try{$("restorePrevious").hidden=!localStorage.getItem(BACKUP)}catch{$("restorePrevious").hidden=true}
    if(!dialog.open)dialog.showModal();
    draw();
  }
  // "While you were away": what the ship did without anyone looking.
  function away({seconds,covered,left,events,arrived,target}){
    $("awayTitle").textContent=t("Trong lúc bạn đi vắng","While you were away");
    const lines=[t("Đã ","")+span(seconds,lang)+t(" trôi qua."," went by.")];
    if(covered>0)lines.push(t("Tàu đi thêm ","The ship covered ")+measure(covered,lang)+".");
    lines.push(arrived?t("Đã tới ","Arrived at ")+target+".":t("Còn ","Still ")+measure(left,lang)+t(" nữa tới ", " to go to ")+target+".");
    $("awayText").textContent=lines.join(" ");
    const rows=events.slice(-12).map(e=>{const li=document.createElement("li");li.textContent=e[lang];return li});
    if(events.length>12){const li=document.createElement("li");li.textContent=t("Và ","And ")+(events.length-12)+t(" mốc trước đó, có trong nhật ký."," earlier ones, in the log.");rows.unshift(li)}
    $("awayEvents").replaceChildren(...rows);
    $("awayLog").textContent=t("Mở nhật ký","Open the log");
    $("awayClose").textContent=t("Đi tiếp","Carry on");
    $("away").hidden=false;
    $("awayClose").focus({preventScroll:true});
  }
  $("awayClose").onclick=()=>{$("away").hidden=true};
  $("awayLog").onclick=()=>{$("away").hidden=true;show()};
  // Another tab or a watching device: what would overwrite the journey is not offered.
  function watching(on){
    $("importLog").hidden=on;
    $("restorePrevious").classList.toggle("off",on);
  }
  return {show,add,away,connect,enter,aside,watching,syncState,draw:()=>{if(dialog.open)draw()}};
}
