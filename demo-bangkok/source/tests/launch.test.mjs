import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {distance,segmentPoint} from '../src/geo.js';
import {lineGeometry,strips,deckWidth} from '../src/ribbon.js';
import {prepare,carriages,findRoute,clock} from '../src/transit.js';
import {daylight,windowLevel,sunAt} from '../src/sun.js';

const city=prepare(JSON.parse(await readFile('data/compiled/city.json','utf8')));
const lines=Object.fromEntries(city.lines.map(line=>[line.id,line]));

test('rail, route, canal and road ribbons share both vertices at a capped mitre',()=>{
  const path=[[0,0,.1],[1,0,.1],[.02,.04,.1]];
  for(const geometry of [strips(path,.04,'track'),strips(path,.04,'route'),lineGeometry([['canal',path]],.04,.01)]){
    const positions=geometry.attributes.position;
    assert.equal(positions.count,6);
    const indices=geometry.index.array;
    assert.deepEqual([...new Set(indices.slice(0,6))].filter(index=>indices.slice(6).includes(index)),[2,3]);
    for(const index of [2,3])assert.ok(Math.hypot(positions.getX(index)-1,positions.getZ(index))<=.040001);
  }
});

test('shared corridors have one bridge width of clearance, including between vertices',()=>{
  for(const [first,second] of [[lines.suk,lines.sil],[lines.red,lines.lightred]]){
    const station=first.stops.find(stop=>stop.station?.match(/CEN|RN01/));
    const shared=first.path.filter((point,index)=>Math.abs(first.distances[index]-station.distance)<.27);
    assert.ok(shared.length>=3);
    for(const point of shared){
      const gap=Math.min(...second.path.slice(1).map((end,index)=>segmentPoint(point,second.path[index],end).error));
      assert.ok(Math.abs(gap-deckWidth)<.0002,`gap ${gap}`);
    }
  }
});

test('four cars occupy separate directional tracks and turn individually through the Siam curve',()=>{
  const line=lines.suk,station=line.stops.find(stop=>stop.station==='suk:CEN');
  for(const direction of [-1,1]){
    const cars=carriages(line,{direction,along:station.distance-.4});
    assert.equal(cars.length,4);
    assert.ok(Math.abs(cars[0].angle-cars.at(-1).angle)>.3);
    for(const [index,car] of cars.slice(1).entries())assert.ok(distance(cars[index].position,car.position)>.041);
  }
  const [forward,reverse]=[1,-1].map(direction=>carriages(line,{direction,along:station.distance}));
  assert.ok(distance(forward[0].position,reverse[3].position)>.024);
});

test('solar transition fades daylight and gradually enables independent building seeds',()=>{
  let previous=0;
  for(let step=0;step<=80;step++){
    const {lights}=daylight(2-step/10);
    const lit=Array.from({length:1000},(_,seed)=>windowLevel(seed/1000,lights)).filter(value=>value>.5).length;
    assert.ok(lit>=previous&&lit-previous<24);previous=lit;
  }
  assert.equal(previous,1000);
  const date=new Date('2026-12-25T10:00Z');
  for(let minute=1020;minute<=1110;minute++){
    const start=daylight(sunAt(minute,date).altitude),end=daylight(sunAt(minute+1,date).altitude);
    for(const key of Object.keys(start))assert.ok(Math.abs(start[key]-end[key])<.06);
  }
});

test('Siam to Bang Sue duration matches the visible clock minutes',()=>{
  const route=findRoute(city,'suk:CEN','blue:BL11',960.01);
  assert.equal(clock(route.arrival),'16:25');assert.equal(route.displayedMinutes,25);
});
