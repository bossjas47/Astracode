import { inModel } from './geo.js';
import { alignCorridors, lengths, offsetPath } from './alignment.js';
import { lane } from './ribbon.js';

const speeds = { gold:.4, arl:1.05, red:1.18, lightred:1.16 };
const bands = [420,540,960,1140,1440];
export const bangkokTime = (date = new Date()) => ((date.getTime() / 60000 + 420) % 1440 + 1440) % 1440;
export const clock = minute => `${String(Math.floor(minute / 60)).padStart(2,'0')}:${String(Math.floor(minute % 60)).padStart(2,'0')}`;

export function prepare(city) {
  if(city.platforms)return city;
  alignCorridors(city);
  const platforms = new Map();
  for (const line of city.lines) {
    if (!line.stops.length) continue;
    line.distances=lengths(line.path);
    line.tracks={};
    for(const direction of [1,-1]){
      const path=offsetPath(line.path,direction*lane);
      line.tracks[direction]={path,distances:lengths(path)};
    }
    line.stops.forEach((stop,index) => {
      stop.distance = line.distances[stop.index];
      if (!stop.station) return;
      if (!platforms.has(stop.station)) platforms.set(stop.station, []);
      platforms.get(stop.station).push({ line, index });
    });
    line.directions = [1,-1].map(direction => {
      const order = line.stops.map((_,index) => index);
      if (direction < 0) order.reverse();
      let time = 0;
      const times = [];
      for (const [index,stop] of order.entries()) {
        if (index) time += Math.max(.65,Math.abs(line.stops[stop].distance - line.stops[order[index-1]].distance) / (speeds[line.id] || .65));
        times[stop] = [time, time + .28];
        time += .28;
      }
      const departures = [];
      for (let minute = line.service[0] + line.offset + (direction < 0 ? 1.5 : 0); minute + time < line.service[1]; ) {
        departures.push(minute);
        minute += line.intervals[bands.findIndex(limit => minute < limit)];
      }
      return { direction, order, times, departures, duration:time };
    });
  }
  return { ...city, platforms };
}

export function nextTrain(service, index, minute) {
  if (service.order.at(-1) === index) return null;
  const start = service.departures.find(departure => departure + service.times[index][1] >= minute);
  return start === undefined ? null : { start, departure:start + service.times[index][1] };
}

function sample(line,along){
  let low = 0, high = line.distances.length - 1;
  while (low + 1 < high) { const middle = (low + high) >> 1; if (line.distances[middle] <= along) low = middle; else high = middle; }
  const start = line.path[low], end = line.path[high];
  const fraction = (along - line.distances[low]) / (line.distances[high] - line.distances[low] || 1);
  const angle = Math.atan2(end[1]-start[1],end[0]-start[0]);
  const position = start.map((value,index) => value + (end[index]-value)*fraction);
  return {position,angle,low,fraction};
}

function trackDistance(line,along,direction){
  const {low,fraction}=sample(line,along);
  const distances=line.tracks[direction].distances;
  return distances[low]+fraction*(distances[low+1]-distances[low]);
}

export function positionAt(line,along,direction=1){
  const {position,angle}=sample(line.tracks[direction],trackDistance(line,along,direction));
  return {position,angle:direction===1?angle:angle+Math.PI};
}

export function carriages(line,{along,direction}){
  const track=line.tracks[direction],middle=trackDistance(line,along,direction);
  return Array.from({length:4},(_,index)=>{
    const at=middle+direction*(1.5-index)*.044;
    const front=sample(track,at+.016*direction).position,back=sample(track,at-.016*direction).position;
    return {position:sample(track,at).position,angle:Math.atan2(front[1]-back[1],front[0]-back[0])};
  });
}

export const displayedDuration=(departure,arrival)=>Math.floor(arrival)-Math.floor(departure);

export function trainAt(line, service, start, minute) {
  const time = minute - start;
  if (time < 0 || time >= service.duration) return null;
  let along = 0;
  for (const [index, stop] of service.order.entries()) {
    const [arrival, departure] = service.times[stop];
    if (time >= arrival) { along = line.stops[stop].distance; if (time <= departure) break; }
    else {
      const last = service.times[service.order[index-1]][1];
      along += (line.stops[stop].distance-along) * (time-last)/(arrival-last);
      break;
    }
  }
  return { line:line.id, color:line.color, direction:service.direction, start, along, ...positionAt(line,along,service.direction) };
}

export const trainsAt = (city, minute) => city.lines.flatMap(line => (line.directions || []).flatMap(service => service.departures.filter(start => start <= minute && minute < start + service.duration).map(start => trainAt(line,service,start,minute)).filter(train => inModel(train.position))));

export function departuresAt(city, station, minute) {
  const results = [];
  for (const { line,index } of city.platforms.get(station) || []) for (const service of line.directions) {
    const target = line.ends[service.direction > 0 ? 1 : 0];
    const next = nextTrain(service,index,minute);
    if (!results.some(result => result.target === target)) results.push({ target, wait:next ? Math.max(0, next.departure-minute) : null });
  }
  return results;
}

export function findRoute(city, from, to, minute) {
  if (!city.platforms.has(from) || !city.platforms.has(to) || from === to) return null;
  const times = new Map([[from,minute]]), queue = [[from,minute]], previous = new Map();
  const relax = (station, arrival, leg) => {
    if (arrival >= (times.get(station) ?? Infinity)) return;
    times.set(station,arrival); previous.set(station,leg); queue.push([station,arrival]);
  };
  while (queue.length) {
    queue.sort((left,right) => right[1]-left[1]);
    const [station,time] = queue.pop();
    if (time !== times.get(station)) continue;
    if (station === to) {
      const legs = [];
      for (let at = to; at !== from; ) { const leg = previous.get(at); legs.unshift(leg); at = leg.from; }
      return { from, to, legs, duration:time-minute, displayedMinutes:displayedDuration(minute,time), arrival:time, stops:legs.reduce((sum,leg) => sum + (leg.stops || 0),0), transfers:legs.filter(leg => !leg.line) };
    }
    for (const [left,right,walk] of city.transfers) {
      const other = station === left ? right : station === right ? left : null;
      if (other) relax(other,time+walk,{ from:station, to:other, walk, departure:time, arrival:time+walk });
    }
    for (const { line,index } of city.platforms.get(station)) for (const service of line.directions) {
      const next = nextTrain(service,index,time);
      if (!next) continue;
      for (let stop = index + service.direction; stop >= 0 && stop < line.stops.length; stop += service.direction) {
        const target = line.stops[stop].station;
        if (!target || target === station) continue;
        const arrival = next.start + service.times[stop][0];
        relax(target,arrival,{ from:station, to:target, line:line.id, service, start:next.start, departure:next.departure, arrival, first:line.stops[index].index, last:line.stops[stop].index, stops:Math.abs(index-stop) });
      }
    }
  }
  return null;
}
