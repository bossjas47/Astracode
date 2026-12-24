import { build } from 'esbuild';
import { access, readdir, readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { createCanvas } from '@napi-rs/canvas';
import { decodeBlocks } from '../src/blocks.js';
import { width,depth } from '../src/geo.js';

try { await access('data/compiled/city.json'); }
catch { execFileSync(process.execPath,['scripts/data.mjs'],{stdio:'inherit'}); }
await rm('dist',{recursive:true,force:true});
await cp('public','dist',{recursive:true});
await cp('data/compiled','dist',{recursive:true});
await mkdir('dist/fonts',{recursive:true});
const fonts = 'node_modules/@fontsource/bai-jamjuree';
for (const file of await readdir(`${fonts}/files`)) if (/-((thai)|(latin))-(400|500|600|700)-normal.woff2$/.test(file)) await cp(`${fonts}/files/${file}`,`dist/fonts/${file}`);
await cp(`${fonts}/LICENSE`,'dist/fonts/OFL.txt');
const city = JSON.parse(await readFile('dist/city.json','utf8'));
const size = 2304;
const ground = createCanvas(size,size), ctx = ground.getContext('2d');
ctx.setTransform(size/width,0,0,size/depth,size/2,size/2);
ctx.fillStyle = '#c9ad87';
ctx.fillRect(-width/2,-depth/2,width,depth);
let seed = 87;
const random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
for (let index=0;index<8500;index++) {
  const east = (random()-.5)*width, south = (random()-.5)*depth;
  ctx.fillStyle = index%2 ? '#fae7c40d' : '#8259310d';
  ctx.fillRect(east,south,.035+random()*.55,.001+random()*.005);
}
function trace(ring) {
  ring.forEach(([east,south],index) => index ? ctx.lineTo(east,south) : ctx.moveTo(east,south));
  ctx.closePath();
}
const felt = createCanvas(96,96), fibre = felt.getContext('2d');
fibre.fillStyle = '#83925b';
fibre.fillRect(0,0,96,96);
for (let index=0;index<2400;index++) {
  fibre.fillStyle = index%2 ? '#b3bb8860' : '#55674448';
  fibre.fillRect(random()*96,random()*96,1+random()*3,1);
}
const feltPattern=ctx.createPattern(felt,'repeat');
feltPattern.setTransform({a:width/size,b:0,c:0,d:depth/size,e:0,f:0});
ctx.fillStyle = feltPattern;
for (const shape of city.parks) { ctx.beginPath(); shape.forEach(trace); ctx.fill('evenodd'); }
ctx.lineCap='round'; ctx.lineJoin='round';
for (const [kind,coords] of city.roads) {
  ctx.beginPath(); coords.forEach(([east,south],index)=> index ? ctx.lineTo(east,south) : ctx.moveTo(east,south));
  ctx.strokeStyle = '#e8d4ac'; ctx.lineWidth = kind === 'secondary' ? .010 : kind === 'primary' ? .017 : .024; ctx.stroke();
}
ctx.fillStyle='#86674e4d';
for (const file of await readdir('dist/blocks')) {
  const bytes = await readFile(`dist/blocks/${file}`);
  for (const {rings} of decodeBlocks(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))) {
    ctx.beginPath(); rings.forEach(trace); ctx.fill('evenodd');
  }
}
ctx.globalCompositeOperation = 'destination-out';
for (const shape of city.water) { ctx.beginPath(); shape.forEach(trace); ctx.fill('evenodd'); }
for (const [kind,coords] of city.canals) {
  if (kind === 'river') continue;
  ctx.beginPath(); coords.forEach(([east,south],index)=> index ? ctx.lineTo(east,south) : ctx.moveTo(east,south));
  ctx.lineWidth=.019; ctx.stroke();
}
await writeFile('dist/ground.webp',await ground.encode('webp',86));
await build({ entryPoints:['src/main.js','src/mesh-worker.js'], bundle:true, minify:true, format:'esm', outdir:'dist', target:'es2022', legalComments:'external' });
const early = new Set(city.index.map((count,tile)=>({count,tile,distance:Math.hypot(((tile%8+.5)/8-.5)*width+.083,((Math.floor(tile/8)+.5)/8-.5)*depth-1.035)})).filter(item=>item.count).sort((left,right)=>left.distance-right.distance).slice(0,16).map(({tile})=>`${tile}.bin`));
let total=0, first=0;
for (const directory of ['','blocks/','fonts/']) for (const file of await readdir(`dist/${directory}`,{withFileTypes:true})) {
  if (!file.isFile() || file.name.endsWith('.txt')) continue;
  const size = gzipSync(await readFile(`dist/${directory}${file.name}`)).length;
  total+=size; if (directory!=='blocks/' || early.has(file.name)) first+=size;
}
if (first>3e6 || total>12e6) throw new Error(`Atlas payload exceeded budget: ${first} / ${total} bytes gzip`);
console.log(`First view: ${(first/1e6).toFixed(2)} MB · entire atlas: ${(total/1e6).toFixed(2)} MB gzip`);
