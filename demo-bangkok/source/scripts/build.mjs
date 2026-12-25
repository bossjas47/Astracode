import { build } from 'esbuild';
import { access, readdir, readFile, mkdir, cp, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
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
