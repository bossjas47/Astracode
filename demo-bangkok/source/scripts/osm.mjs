import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { bounds } from '../src/geo.js';

export async function* osmFeatures(path = 'data/Bangkok.osm.geojson.xz') {
  const input = spawn('xz', ['-dc', path], { stdio: ['ignore', 'pipe', 'inherit'] });
  const closed = once(input, 'close');
  try {
    for await (const line of createInterface({ input: input.stdout, crlfDelay: Infinity })) {
      if (line.startsWith('{"type":"Feature",')) yield JSON.parse(line.endsWith(',') ? line.slice(0, -1) : line);
    }
    const [status] = await closed;
    if (status !== 0) throw new Error(`xz exited with code ${status}: ${path}`);
  } finally { if (input.exitCode === null) input.kill(); }
}

export const polygonsOf = geometry => geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
export function bbox(ring) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [lon, lat] of ring) {
    box[0] = Math.min(box[0], lon); box[1] = Math.min(box[1], lat);
    box[2] = Math.max(box[2], lon); box[3] = Math.max(box[3], lat);
  }
  return box;
}
export const intersects = box => box[0] <= bounds[2] && box[2] >= bounds[0] && box[1] <= bounds[3] && box[3] >= bounds[1];
export const area = ring => Math.abs(ring.reduce((sum, point, index) => {
  const next = ring[(index + 1) % ring.length];
  return sum + point[0] * next[1] - point[1] * next[0];
}, 0)) / 2;
