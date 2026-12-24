import earcut from 'earcut';
import { decodeBlocks } from './blocks.js';
import { width, depth } from './geo.js';

const cache = new Map();
const load = async tile => {
  if (!cache.has(tile)) cache.set(tile, fetch(`./blocks/${tile}.bin`).then(response => {
    if (!response.ok) throw new Error(`Building tile ${tile}: ${response.status}`);
    return response.arrayBuffer();
  }).then(decodeBlocks));
  return cache.get(tile);
};

function model(buildings, detail, tile) {
  const vertices=[], faces=[], features=[];
  const coverage=new Uint8Array(32*32);
  const tileX=tile%8, tileY=Math.floor(tile/8);
  const cellX=width/8/32, cellZ=depth/8/32;
  const markCoverage = ring => {
    let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
    for (const [east,south] of ring) { minX=Math.min(minX,east);maxX=Math.max(maxX,east);minZ=Math.min(minZ,south);maxZ=Math.max(maxZ,south); }
    const firstX=Math.max(0,Math.floor((minX+width/2-tileX*width/8)/cellX));
    const lastX=Math.min(31,Math.ceil((maxX+width/2-tileX*width/8)/cellX));
    const firstZ=Math.max(0,Math.floor((minZ+depth/2-tileY*depth/8)/cellZ));
    const lastZ=Math.min(31,Math.ceil((maxZ+depth/2-tileY*depth/8)/cellZ));
    for (let z=firstZ;z<=lastZ;z++) for (let x=firstX;x<=lastX;x++) coverage[z*32+x]=255;
  };
  let number=0;
  const vertex = (east,south,height,tint,normal,seed) => {
    const index = vertices.length / 6;
    vertices.push(east,height,south,tint,normal,seed);
    return index;
  };
  for (const building of buildings) {
    const id = number++;
    const rings = building.rings, outer=rings[0];
    markCoverage(outer);
    const walls=detail || building.metres>=21 || id%5<2;
    const height = Math.max(.009,building.metres*.00215);
    const seed = ((Math.imul(id+27,48271) % 32749) / 32749);
    const tint=.9+seed*.13;
    const startFace=faces.length/3;
    const base=vertices.length/6;
    const coordinates=[], holes=[];
    for (const [index,ring] of rings.entries()) {
      if (index) holes.push(coordinates.length/2);
      for (const [east,south] of ring) { coordinates.push(east,south); vertex(east,south,height,tint,-1,seed); }
    }
    for (const point of earcut(coordinates,holes)) faces.push(base+point);
    if (walls) for (const ring of rings) for (let index=0;index<ring.length;index++) {
      const [east,south]=ring[index], [nextEast,nextSouth]=ring[(index+1)%ring.length];
      const angle=Math.atan2(nextEast-east,south-nextSouth)+Math.PI;
      const start=vertex(east,south,.002,tint,angle,seed);
      vertex(nextEast,nextSouth,.002,tint,angle,seed); vertex(nextEast,nextSouth,height,tint,angle,seed); vertex(east,south,height,tint,angle,seed);
      faces.push(start,start+1,start+2,start,start+2,start+3);
    }
    features.push(startFace,building.metres,building.source);
  }
  return { vertices:new Float32Array(vertices),faces:new Uint32Array(faces),features:new Float32Array(features),coverage };
}
self.onmessage=async ({data:{tile,detail}}) => {
  try {
    const {vertices,faces,features,coverage}=model(await load(tile),detail,tile);
    self.postMessage({tile,detail,vertices,faces,features,coverage},[vertices.buffer,faces.buffer,features.buffer,coverage.buffer]);
  } catch (error) { self.postMessage({tile,error:error.message}); }
};
