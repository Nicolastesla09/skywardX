// node grade.mjs <optDir> <outDir> : physically plausible materials, matched to photos of the real spacecraft
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {prune,dedup,join,palette,quantize,unpartition} from '@gltf-transform/functions';import draco from 'draco3dgltf';import sharp from 'sharp';import fs from 'fs';
const [,,I,O]=process.argv;fs.mkdirSync(O,{recursive:true});const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
// [regex, metal, rough, colour (linear) | null, saturation of the texture | undefined]
const R={
 fermi:[[/SolarFaces|SolarPanelBack/,.25,.28,[.012,.022,.075]],[/LAT-cover|silverfoil|silver-fl|main body/,.85,.38,[.72,.72,.74]],[/gold/,.95,.34,[.83,.5,.13]],[/bronze|Bronze/i,.8,.4,[.5,.36,.17]],[/white/,0,.6,null],[/./,.2,.6,null]],
 jwst:[[/TopReflector|mirror/,1,.14,[1,.68,.2]],[/gold/,1,.35,[.85,.55,.15]],[/FoilLayer1/,.9,.3,[.78,.78,.8]],[/PURPLEY/,.75,.36,[.42,.25,.37]],[/SolarPanel/,.25,.28,[.012,.022,.085]],[/silver/,.85,.4,null],[/black/i,0,.7,null],[/./,.2,.6,null]],
 tess:[[/foil_silver/,.8,.36,null,.22],[/gold/,1,.35,[.8,.5,.14]],[/TESS/,.25,.45,null,.3],[/./,.4,.5,null]],
 hst:[[/./,.55,.42,[.8,.8,.82]]],
 voyager:[[/./,.25,.5,null]],
 chandra:[[/foil_gold/,.95,.34,null],[/foil_silver/,.7,.4,null,.6,1.9],[/panel/,.3,.3,null],[/HRMA/,.6,.42,[.78,.78,.8]]],
 parker:[[/foil/,.85,.36,null],[/PSP/,.15,.55,null],[/base metal/,.8,.42,null],[/./,.1,.7,null]]};
await Promise.all(Object.keys(R).map(async k=>{const d=await io.read(`${I}/${k}.glb`),r=d.getRoot();for(const m of r.listMaterials()){const q=R[k].find(q=>q[0].test(m.getName()));if(!q)continue;m.setMetallicFactor(q[1]).setRoughnessFactor(q[2]);if(q[3])m.setBaseColorFactor([...q[3],1]);const t=m.getBaseColorTexture();if(q[4]!==undefined&&t){t.setImage(await sharp(t.getImage()).modulate({saturation:q[4],brightness:q[5]||1}).webp({quality:82}).toBuffer()).setMimeType('image/webp')}m.setName(m.getName())}
await d.transform(dedup(),join({keepNamed:false}),prune(),quantize({quantizePosition:14,quantizeNormal:8,quantizeTexcoord:12}),unpartition());await io.write(`${O}/${k}.glb`,d);console.log(k,r.listMaterials().length,Math.round(fs.statSync(`${O}/${k}.glb`).size/1024)+'KB')}));
