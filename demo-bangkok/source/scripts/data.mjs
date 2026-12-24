import { mkdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import polygonClipping from 'polygon-clipping';
import { area, bbox, intersects, osmFeatures, polygonsOf } from './osm.mjs';
import { makeRail } from './rail.mjs';
import { bounds, width, depth, grid, project, quantize, clipSegment, distance } from '../src/geo.js';

const args = process.argv.slice(2);
const output = args[1] || 'data/compiled';
const rectangle = [[[bounds[0],bounds[1]],[bounds[2],bounds[1]],[bounds[2],bounds[3]],[bounds[0],bounds[3]],[bounds[0],bounds[1]]]];
const tiles = Array.from({ length:grid * grid }, () => []);
const water = [], parks = [], roads = [], canals = [], railWays = [], stationPoints = [];
let featureCount = 0, buildings = 0, measured = 0;

function trimPolygon(polygon) {
  const box = bbox(polygon[0]);
  if (!intersects(box)) return [];
  if (box[0] >= bounds[0] && box[1] >= bounds[1] && box[2] <= bounds[2] && box[3] <= bounds[3]) return [polygon];
  return polygonClipping.intersection(polygon, rectangle);
}

function packPolygon(polygon) {
  return polygon.map(ring => {
    const packed = [];
    for (const point of ring) {
      const [east,south] = project(point);
      const next = [quantize(east,width),quantize(south,depth)];
      if (next[0] !== packed.at(-1)?.[0] || next[1] !== packed.at(-1)?.[1]) packed.push(next);
    }
    if (packed.length > 1 && distance(packed[0], packed.at(-1)) === 0) packed.pop();
    return packed;
  }).filter((ring, index) => index === 0 || (ring.length >= 3 && area(ring) > 0));
}

function estimate(props, polygon) {
  const tag = String(props.height || '').trim().replace(',', '.');
  const metres = tag.match(/^(\d+(?:\.\d+)?)\s*(m|ft|feet|')?$/i);
  if (metres && Number(metres[1]) > 0) return [Number(metres[1]) * (metres[2] && metres[2] !== 'm' ? .3048 : 1), 1];
  const levels = Number(props['building:levels']);
  if (levels > 0) return [levels * 3.15, 2];
  const squareMetres = area(polygon[0].map(project)) * 1e6;
  const base = ({ hut:3, shed:3, garage:3.5, house:5.4, residential:7, apartments:13, office:13, hotel:15, commercial:10, industrial:7, warehouse:8, roof:4, temple:8, school:8 })[props.building] || 5.8;
  return [Math.max(3, Math.min(48, base + Math.sqrt(squareMetres) * (['industrial','warehouse','roof'].includes(props.building) ? .055 : .20))), 0];
}

function collectLine(coords, collection, type) {
  let chain = [];
  const flush = () => { if (chain.length > 1) collection.push([type, chain.map(point => point.map(value => +value.toFixed(5)))]); chain = []; };
  for (let index = 1; index < coords.length; index++) {
    const part = clipSegment(coords[index-1], coords[index]);
    if (!part) { flush(); continue; }
    if (!chain.length || distance(chain.at(-1), part[0]) > .00001) { flush(); chain.push(part[0]); }
    chain.push(part[1]);
  }
  flush();
}

for await (const { geometry, properties: props } of osmFeatures(args[0])) {
  featureCount++;
  if (!geometry || !props) continue;
  if (geometry.type === 'Point') {
    if (['station','halt'].includes(props.railway)) stationPoints.push({ point:project(geometry.coordinates), props });
    continue;
  }
  if (geometry.type === 'LineString') {
    const coords = geometry.coordinates;
    if (['rail','subway','light_rail','monorail'].includes(props.railway)) railWays.push({ coords:coords.map(project), props });
    if (!intersects(bbox(coords))) continue;
    if (['motorway','trunk','primary','secondary'].includes(props.highway)) collectLine(coords.map(project), roads, props.highway);
    if (['canal','river'].includes(props.waterway)) collectLine(coords.map(project), canals, props.waterway);
    continue;
  }
  const isBuilding = props.building && props.building !== 'no';
  const isWater = props.natural === 'water' || props.water || props.waterway === 'riverbank';
  const isPark = ['park','garden','golf_course','nature_reserve'].includes(props.leisure) || ['forest','recreation_ground','village_green','grass'].includes(props.landuse);
  if (!(isBuilding || isWater || isPark)) continue;
  for (const original of polygonsOf(geometry)) {
    for (const polygon of trimPolygon(original)) {
      if (isBuilding) {
        const packed = packPolygon(polygon);
        if (packed[0].length < 3 || !area(packed[0])) continue;
        const [metres, source] = estimate(props, original);
        const [east, south] = packed[0].reduce(([sumX,sumZ], point) => [sumX + point[0] / packed[0].length,sumZ + point[1] / packed[0].length], [0,0]);
        const tileIndex = Math.floor(south * grid / 65536) * grid + Math.floor(east * grid / 65536);
        tiles[tileIndex].push({ packed, east, south, metres, source });
        buildings++;
        if (source) measured++;
      } else {
        const projected = polygon.map(ring => ring.map(point => project(point).map(value => +value.toFixed(5))));
        if (area(projected[0]) < .000012) continue;
        (isWater ? water : parks).push(projected);
      }
    }
  }
}

const rail = makeRail(railWays, stationPoints);
await mkdir(`${output}/blocks`, { recursive:true });
const index = [];
let compressed = 0;
for (const [tileIndex, tile] of tiles.entries()) {
  const words = [tile.length];
  tile.sort((left,right) => Math.floor(left.south / 48) - Math.floor(right.south / 48) || left.east - right.east);
  for (const { packed, metres, source } of tile) {
    words.push((Math.min(16383, Math.round(metres * 8)) << 2) | source, packed.length);
    for (const ring of packed) {
      words.push(ring.length, ...ring[0]);
      for (let vertex = 1; vertex < ring.length; vertex++) words.push(ring[vertex][0] - ring[vertex-1][0], ring[vertex][1] - ring[vertex-1][1]);
    }
  }
  const bytes = Buffer.from(Uint16Array.from(words).buffer);
  compressed += gzipSync(bytes).length;
  await writeFile(`${output}/blocks/${tileIndex}.bin`, bytes);
  index.push(tile.length);
}
const city = { bounds, buildings, measured, featureCount, index, water, canals, parks, roads, ...rail };
const json = JSON.stringify(city);
await writeFile(`${output}/city.json`, json);
console.log(`${featureCount.toLocaleString()} features → ${buildings.toLocaleString()} buildings (${measured.toLocaleString()} tagged heights) · ${((compressed + gzipSync(json).length) / 1e6).toFixed(2)} MB gzip`);
