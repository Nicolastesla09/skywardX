// node opt.mjs <in.glb> <out.glb> <targetTris> <texSize> [err] [dropRegex]
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {dedup,flatten,join,weld,simplify,prune,textureCompress,quantize,unpartition} from '@gltf-transform/functions';import {MeshoptSimplifier} from 'meshoptimizer';import draco from 'draco3dgltf';import sharp from 'sharp';import fs from 'fs';
const [,,i,o,tt,ts,err='0.01',drop]=process.argv;await MeshoptSimplifier.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const d=await io.read(i),r=d.getRoot();for(const a of r.listAnimations())a.dispose();for(const e of r.listExtensionsUsed())if(/draco|specular/.test(e.extensionName))e.dispose();
if(drop)for(const n of r.listNodes())if(new RegExp(drop,'i').test(n.getName())){console.log('drop',n.getName());n.dispose()}
for(const m of r.listMeshes())for(const p of m.listPrimitives()){for(const s of p.listSemantics())if(/TANGENT|COLOR|TEXCOORD_[1-9]/.test(s)||(s==='TEXCOORD_0'&&!p.getMaterial()?.getBaseColorTexture()&&!p.getMaterial()?.getNormalTexture()))p.setAttribute(s,null)}
const tri=()=>{let t=0;for(const m of r.listMeshes())for(const p of m.listPrimitives())t+=(p.getIndices()?.getCount()||p.getAttribute('POSITION').getCount())/3;return t};
await d.transform(dedup(),flatten(),join({keepNamed:false}),weld(),prune());const t0=tri();const k=Math.min(1,+tt/t0);
if(k<1)await d.transform(simplify({simplifier:MeshoptSimplifier,ratio:k,error:+err}));
await d.transform(textureCompress({encoder:sharp,targetFormat:'webp',resize:[+ts,+ts],quality:80}),prune(),quantize({quantizePosition:14,quantizeNormal:8,quantizeTexcoord:12}),unpartition());
await io.write(o,d);let pr=0;for(const m of r.listMeshes())pr+=m.listPrimitives().length;console.log(o.split('/').pop(),Math.round(t0),'->',Math.round(tri()),'prims',pr,'mats',r.listMaterials().length,'KB',Math.round(fs.statSync(o).size/1024));
