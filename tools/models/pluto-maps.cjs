// node pluto.cjs <mapsDir> <outDir> : equirect 2048x1024 maps; unimaged areas filled with a smooth, featureless tone
const sharp=require('sharp');const [,,M,O]=process.argv;const W=2048,H=1024;
function fill(rgb,mask,fadeTo){ // push-pull hole fill, wraps in longitude
  const lv=[{w:W,h:H,c:rgb,m:mask}];while(lv[lv.length-1].h>4){const a=lv[lv.length-1],w=a.w>>1,h=a.h>>1,c=new Float32Array(w*h*3),m=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0,q=[0,0,0];for(let j=0;j<2;j++)for(let i=0;i<2;i++){const k=(y*2+j)*a.w+x*2+i,mm=a.m[k];s+=mm;for(let t=0;t<3;t++)q[t]+=a.c[k*3+t]*mm}if(s>0)for(let t=0;t<3;t++)c[(y*w+x)*3+t]=q[t]/s;m[y*w+x]=Math.min(1,s)}lv.push({w,h,c,m})}
  for(let l=lv.length-2;l>=0;l--){const a=lv[l],b=lv[l+1];for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){const k=y*a.w+x;if(a.m[k]>=1)continue;const fx=(x+.5)/2-.5,fy=Math.min(b.h-1,Math.max(0,(y+.5)/2-.5)),x0=Math.floor(fx),y0=Math.floor(fy),dx=fx-x0,dy=fy-y0;for(let t=0;t<3;t++){const g=(X,Y)=>b.c[(Math.min(b.h-1,Y)*b.w+((X+b.w)%b.w))*3+t];const v=(g(x0,y0)*(1-dx)+g(x0+1,y0)*dx)*(1-dy)+(g(x0,y0+1)*(1-dx)+g(x0+1,y0+1)*dx)*dy;a.c[k*3+t]=a.c[k*3+t]*a.m[k]+v*(1-a.m[k])}a.m[k]=1}}
}
async function run(src,name,grade,thr){const {data,info}=await sharp(src,{limitInputPixels:false}).resize(W,H,{fit:'fill',kernel:'lanczos3'}).toColourspace('srgb').removeAlpha().raw().toBuffer({resolveWithObject:true});const ch=info.channels,rgb=new Float32Array(W*H*3),mask=new Float32Array(W*H),bad=new Uint8Array(W*H);
  // unimaged = black pixels connected to the bottom edge, or dark specks inside the southern strip
  const lum=k=>Math.max(data[k*ch],data[k*ch+(ch>2?1:0)],data[k*ch+(ch>2?2:0)]);const st=[];for(let x=0;x<W;x++){st.push((H-1)*W+x)}while(st.length){const k=st.pop();if(bad[k]||lum(k)>thr)continue;bad[k]=1;const x=k%W,y=(k/W)|0;st.push(y*W+(x+1)%W,y*W+(x+W-1)%W);if(y>0)st.push(k-W);if(y<H-1)st.push(k+W)}
  if(name==='pluto')for(let y=695;y<745;y++)for(let x=600;x<860;x++)if(lum(y*W+x)<=22)bad[y*W+x]=1;
  // widen the hole by 4 px (ragged, dark resampled rim)
  const R=name==='charon'?9:4,b2=new Uint8Array(bad);for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(bad[y*W+x])for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){const Y=y+j;if(Y>=0&&Y<H)b2[Y*W+(x+i+W)%W]=1}
  let mean=[0,0,0],n=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=y*W+x;const c=ch>2?[data[k*ch],data[k*ch+1],data[k*ch+2]]:[data[k*ch],data[k*ch],data[k*ch]];const g=grade(c,x,y);for(let t=0;t<3;t++)rgb[k*3+t]=g[t];mask[k]=b2[k]?0:1;if(!b2[k]&&y>H*.3){n++;for(let t=0;t<3;t++)mean[t]+=g[t]}}mean=mean.map(v=>v/n);
  fill(rgb,mask);
  // distance below the coverage edge: fade to the mean southern tone so no streaks are invented
  const out=Buffer.alloc(W*H*3);const edge=new Int32Array(W);for(let x=0;x<W;x++){let y=H-1;while(y>0&&b2[y*W+x])y--;edge[x]=y}
  const es=new Float32Array(W);for(let x=0;x<W;x++){let s=0;for(let i=-60;i<=60;i++)s+=edge[(x+i+W)%W];es[x]=s/121}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=y*W+x;let f=0;if(b2[k]&&y>edge[x]){f=Math.min(1,Math.max(0,(y-edge[x])/110));f=f*f*(3-2*f)}for(let t=0;t<3;t++)out[k*3+t]=Math.max(0,Math.min(255,Math.round(rgb[k*3+t]*(1-f)+mean[t]*f)))}
  // soften the seam of filled pixels vertically/horizontally
  await sharp(out,{raw:{width:W,height:H,channels:3}}).webp({quality:86}).toFile(`${O}/${name}_2k.webp`);console.log(name,'south tone',mean.map(Math.round),'unimaged',(100*b2.reduce((a,b)=>a+b)/(W*H)).toFixed(1)+'% of map')}
const lum=c=>.3*c[0]+.59*c[1]+.11*c[2];
(async()=>{await run(M+'/pluto_color.jpg','pluto',c=>{const L=lum(c),s=.28+.24*Math.min(1,L/130);const q=[L+(c[0]-L)*s,L+(c[1]-L)*s,L+(c[2]-L)*s];const l=Math.pow(L/255,.8)*255/(L||1);return[q[0]*l*1.04,q[1]*l*.985,q[2]*l*.87]},10);
await run(M+'/charon.tif','charon',(c,x,y)=>{const lat=90-(y+.5)/H*180,p=Math.max(0,Math.min(1,(lat-58)/22)),L=70+c[0]*.62+p*16;return[L*(1+.05*p),L*(1-.02*p),L*(.985-.12*p)]},3)})();
