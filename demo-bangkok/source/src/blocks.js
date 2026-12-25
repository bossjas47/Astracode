import { width, depth, dequantize } from './geo.js';

export function decodeBlocks(buffer) {
  const words = new Uint16Array(buffer);
  const buildings = [];
  let cursor = 1;
  for (let index = 0; index < words[0]; index++) {
    const metadata = words[cursor++], count = words[cursor++], rings = [];
    if (!count || metadata < 4) throw new Error('Invalid building record');
    for (let ring = 0; ring < count; ring++) {
      const vertices = words[cursor++], points = [];
      if (vertices < 3 || cursor + vertices * 2 > words.length) throw new Error('Invalid building footprint');
      let east = 0, south = 0;
      for (let vertex = 0; vertex < vertices; vertex++) {
        east = (east + words[cursor++]) & 65535;
        south = (south + words[cursor++]) & 65535;
        points.push([dequantize(east,width), dequantize(south,depth)]);
      }
      rings.push(points);
    }
    buildings.push({ rings, metres:(metadata >> 2) / 8, source:metadata & 3 });
  }
  if (cursor !== words.length) throw new Error('Unexpected building bytes');
  return buildings;
}
