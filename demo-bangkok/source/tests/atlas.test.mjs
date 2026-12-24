import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import polygonClipping from 'polygon-clipping';
import { osmFeatures } from '../scripts/osm.mjs';
import { decodeBlocks } from '../src/blocks.js';
import { bounds, inModel } from '../src/geo.js';
import { bangkokTime, clock, departuresAt, findRoute, prepare, trainAt } from '../src/transit.js';
import { sunAt } from '../src/sun.js';

const city = prepare(JSON.parse(await readFile('data/compiled/city.json', 'utf8')));

test('all 16-bit tiles match an independent count of raw in-bounds footprints', async () => {
  const [west,south,east,north] = bounds;
  const window = [[[west,south],[east,south],[east,north],[west,north],[west,south]]];
  let raw = 0, tiny = 0;
  for await (const { properties, geometry } of osmFeatures()) {
    if (!properties?.building || properties.building === 'no') continue;
    const polygons = geometry?.type === 'Polygon' ? [geometry.coordinates] : geometry?.type === 'MultiPolygon' ? geometry.coordinates : [];
    for (const polygon of polygons) {
      const outer=polygon[0];
      if (!outer?.length || outer.every(point=>point[0]<west) || outer.every(point=>point[0]>east) || outer.every(point=>point[1]<south) || outer.every(point=>point[1]>north)) continue;
      const parts=outer.every(([x,y])=>x>=west && x<=east && y>=south && y<=north) ? [polygon] : polygonClipping.intersection(polygon,window);
      for (const [ring] of parts) {
        const points=ring.map(([x,y])=>[Math.round((x-west)/(east-west)*65535),Math.round((north-y)/(north-south)*65535)]);
        const doubledArea=points.reduce((sum,[x,y],index)=>{
          const [nextX,nextY]=points[(index+1)%points.length];
          return sum+x*nextY-y*nextX;
        },0);
        if (doubledArea) raw++;
        else tiny++;
      }
    }
  }
  assert.equal(raw,city.buildings,`${tiny} zero-area quantized footprints`);
  let decoded=0;
  const sources=[0,0,0];
  for (const [index,count] of city.index.entries()) {
    const bytes=await readFile(`data/compiled/blocks/${index}.bin`);
    const buildings=decodeBlocks(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
    assert.equal(buildings.length,count);
    decoded+=buildings.length;
    for (const {metres,source,rings} of buildings) {
      assert.ok(metres>0 && source>=0 && source<=2);
      sources[source]++;
      for (const ring of rings) assert.ok(ring.length>=3 && ring.every(point=>point.every(Number.isFinite) && inModel(point)));
    }
  }
  assert.equal(decoded,raw);
  assert.equal(sources[1]+sources[2],city.measured);
  assert.ok(sources.every(Boolean));
});

test('stations have one identity per line and sit on that line’s actual path', () => {
  const seen=new Set();
  for (const line of city.lines) {
    let previous=-1;
    for (const point of line.path) assert.ok(point.length===3 && point.every(Number.isFinite));
    for (const {index,station:stationId} of line.stops) {
      assert.ok(index>previous && index<line.path.length);
      previous=index;
      if (!stationId) continue;
      const station=city.stations[stationId];
      assert.equal(station.id,`${line.id}:${station.code}`);
      assert.equal(station.line,line.id);
      assert.match(station.th,/\p{Script=Thai}/u);
      assert.match(station.en,/[a-z]/i);
      assert.ok(inModel(station.position));
      if (!seen.has(stationId)) assert.deepEqual(station.position,line.path[index]);
      else assert.equal(stationId,'blue:BL01');
      seen.add(stationId);
    }
  }
  assert.equal(seen.size,Object.keys(city.stations).length);
  assert.ok(city.lines.find(line=>line.id==='blue').path.some(point=>point[2]<0));
  assert.equal(city.lines.find(line=>line.id==='pink').path.length,0);
});

const cases = [
  ['suk:CEN','suk:E8',0,8,14], ['blue:BL29','arl:A7',1,9,33], ['gold:G2','arl:A7',3,11,50],
  ['lightred:RW03','blue:BL27',1,18,71], ['yellow:YL03','sil:S5',2,16,55], ['sil:S6','gold:G3',1,3,17],
  ['purple:PP16','blue:BL14',1,4,14], ['red:RN01','blue:BL27',1,16,41], ['blue:BL30','blue:BL10',0,12,36],
  ['arl:A6','arl:A8',0,2,10], ['suk:N8','sil:S3',1,10,29], ['yellow:YL03','yellow:YL01',0,2,12],
];

for (const [from,to,transfers,stops,duration] of cases) test(`15:00 route ${from} → ${to}`, () => {
  const route=findRoute(city,from,to,900);
  assert.ok(route);
  assert.equal(route.transfers.length,transfers);
  assert.equal(route.stops,stops);
  assert.equal(Math.ceil(route.duration),duration);
  let previous={to:from,arrival:900};
  for (const leg of route.legs) {
    assert.equal(leg.from,previous.to);
    assert.ok(leg.departure>=previous.arrival && leg.arrival>leg.departure);
    if (leg.walk) assert.equal(leg.arrival-leg.departure,leg.walk);
    else assert.ok(leg.service.departures.includes(leg.start));
    previous=leg;
  }
  assert.equal(previous.to,to);
  assert.equal(previous.arrival,route.arrival);
  const early=findRoute(city,from,to,120);
  assert.ok(early?.legs.find(leg=>leg.line)?.departure>=330);
});

test('weekday simulation keeps trains apart on each directional track and within service hours', () => {
  let minimum=Infinity;
  for (const line of city.lines) for (const service of line.directions || []) {
    for (const start of service.departures) {
      assert.ok(start>=line.service[0] && start+service.duration<=line.service[1]);
      assert.equal(trainAt(line,service,start,line.service[1]),null);
      assert.equal(trainAt(line,service,start,line.service[0]-.01),null);
    }
    for (const [index,start] of service.departures.entries()) {
      if (!index) continue;
      const previous=service.departures[index-1];
      const breakpoints=service.times.flat().flatMap(offset=>[start+offset,previous+offset]);
      for (const time of breakpoints) {
        const leading=trainAt(line,service,previous,time), trailing=trainAt(line,service,start,time);
        if (leading && trailing) minimum=Math.min(minimum,(leading.along-trailing.along)*service.direction);
      }
    }
  }
  assert.ok(minimum>.173,`closest separation ${minimum} km`);
  assert.equal(departuresAt(city,'suk:CEN',900).length,2);
  assert.ok(departuresAt(city,'suk:CEN',1439).every(({wait})=>wait===null));
});

test('Bangkok clock and afternoon sun are independent of host timezone', () => {
  const afternoon=new Date('2026-12-24T08:00:00Z');
  assert.equal(clock(bangkokTime(afternoon)),'15:00');
  const sun=sunAt(900,afternoon);
  assert.ok(sun.altitude>25 && sun.altitude<45 && sun.vector[0]<0 && !sun.night);
  assert.ok(sunAt(1170,afternoon).night);
  assert.equal(clock(bangkokTime(new Date('2026-12-24T17:05:00Z'))),'00:05');
});
