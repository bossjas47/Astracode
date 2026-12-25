import { project, distance, inModel, segmentPoint, clipSegment } from '../src/geo.js';

const span = (prefix, begin, end, pad = 0) => Array.from({ length: Math.abs(end - begin) + 1 }, (_, index) => prefix + String(begin + index * Math.sign(end - begin)).padStart(pad, '0'));
const catalog = [
  ['suk', 'สุขุมวิท', 'BTS Sukhumvit', '#72ab32', ['BTS Sukhumvit Line'], [...span('N', 12, 1), 'CEN', ...span('E', 1, 12)], 8, [6, 3, 5, 4, 7]],
  ['sil', 'สีลม', 'BTS Silom', '#00885f', ['BTS Silom Line'], [...span('S', 12, 1), 'CEN', 'W1'], 5, [7, 4, 6, 4, 8]],
  ['gold', 'สายสีทอง', 'Gold Line', '#c59530', ['Gold Line'], ['G1', 'G2', 'G3'], 2, [12, 8, 10, 8, 12]],
  ['blue', 'สายสีน้ำเงิน', 'MRT Blue', '#216db6', ['MRT Blue Line'], [...span('BL', 34, 32, 2), ...span('BL', 31, 11, 2), 'BL10', ...span('BL', 9, 1, 2)], 5, [8, 4, 6, 4, 8]],
  ['purple', 'สายสีม่วง', 'MRT Purple', '#8755a8', ['MRT Purple Line'], [...span('PP', 13, 16)], 18, [10, 6, 9, 6, 10]],
  ['yellow', 'สายสีเหลือง', 'MRT Yellow', '#dbb624', ['MRT Yellow Line'], [...span('YL', 1, 9, 2)], 3, [10, 5, 8, 5, 10]],
  ['pink', 'สายสีชมพู', 'MRT Pink', '#d76997', ['MRT Pink Line'], [], 0, [10, 5, 8, 5, 10]],
  ['arl', 'แอร์พอร์ต เรล ลิงก์', 'Airport Rail Link', '#b74248', ['AERA1 SkyTrain', 'Airport Rail Link'], [...span('A', 3, 8)], 9, [15, 10, 12, 10, 15]],
  ['red', 'สายสีแดงเข้ม', 'SRT Dark Red', '#8e292d', ['Dark Red Line'], ['RN01', 'RN02', 'RN03', 'RN04'], 1, [15, 10, 15, 10, 15]],
  ['lightred', 'สายสีแดงอ่อน', 'SRT Light Red', '#d37967', ['Light Red Line', 'Southern Line'], ['RW06', 'RW05', 'RW02', 'RN01'], 1, [20, 15, 20, 15, 20]],
];
const namedEnds = { suk:['คูคต','เคหะฯ'], sil:['บางหว้า','สนามกีฬาแห่งชาติ'], gold:['กรุงธนบุรี','คลองสาน'], blue:['หลักสอง','ท่าพระ'], purple:['คลองบางไผ่','เตาปูน'], yellow:['ลาดพร้าว','สำโรง'], arl:['สุวรรณภูมิ','พญาไท'], red:['กรุงเทพอภิวัฒน์','รังสิต'], lightred:['ตลิ่งชัน','กรุงเทพอภิวัฒน์'] };
const serviceWindow = { suk:[360,1440], sil:[360,1440], gold:[360,1440], blue:[360,1440], purple:[330,1440], yellow:[360,1440], arl:[330,1440], red:[330,1440], lightred:[330,1440] };

function graphShortest(adjacency, start, end) {
  const costs = new Map([[start, 0]]), links = new Map(), queue = [[0, start]];
  while (queue.length) {
    queue.sort((left, right) => right[0] - left[0]);
    const [cost, node] = queue.pop();
    if (cost !== costs.get(node)) continue;
    if (node === end) {
      const path = [];
      for (let current = end; current !== start; ) { const link = links.get(current); path.push(link); current = link.from; }
      return path.reverse();
    }
    for (const edge of adjacency.get(node) || []) {
      const nextCost = cost + edge.weight;
      if (nextCost >= (costs.get(edge.to) ?? Infinity)) continue;
      costs.set(edge.to, nextCost); links.set(edge.to, edge); queue.push([nextCost, edge.to]);
    }
  }
}

function trackPath(segments, markers) {
  const adjacency = new Map(), nodes = new Map();
  function node(point) {
    const key = point.slice(0, 2).map(value => value.toFixed(5)).join(',');
    if (!nodes.has(key)) nodes.set(key, point);
    return key;
  }
  function add(from, to, height, weight = distance(nodes.get(from), nodes.get(to))) {
    if (from === to) return;
    if (!adjacency.has(from)) adjacency.set(from, []);
    if (!adjacency.has(to)) adjacency.set(to, []);
    adjacency.get(from).push({ from, to, height, weight });
    adjacency.get(to).push({ from: to, to: from, height, weight });
  }
  const graphSegments = segments.flatMap(({ coords, h }) => coords.slice(1).map((end, index) => ({ start:coords[index], end, h, cuts:[] })));
  const platformLinks = [];
  const snaps = markers.map(marker => {
    let nearest;
    for (const segment of graphSegments) {
      const candidate = segmentPoint(marker.raw, segment.start, segment.end);
      if (!nearest || candidate.error < nearest.error) nearest = { ...candidate, segment };
    }
    if (!nearest || nearest.error > (marker.virtual ? .42 : .23)) return null;
    const key = node(nearest.position);
    nearest.segment.cuts.push([nearest.fraction, key]);
    for (const segment of graphSegments) {
      if (segment === nearest.segment || segment.h !== nearest.segment.h) continue;
      const match = segmentPoint(nearest.position, segment.start, segment.end);
      if (match.error > .019 || match.fraction <= 0 || match.fraction >= 1) continue;
      const adjacent = node(match.position);
      segment.cuts.push([match.fraction, adjacent]);
      platformLinks.push([key, adjacent, segment.h]);
    }
    return { ...marker, key, error:nearest.error };
  }).filter(Boolean);
  for (const { start, end, h, cuts } of graphSegments) {
    const ordered = [[0,node(start)], ...cuts, [1,node(end)]].sort((left, right) => left[0] - right[0]);
    for (let index = 1; index < ordered.length; index++) add(ordered[index-1][1], ordered[index][1], h);
  }
  for (const [from,to,height] of platformLinks) add(from,to,height,distance(nodes.get(from),nodes.get(to)) + .025);
  const ends = [...adjacency].filter(([,edges]) => edges.length === 1).map(([key,edges]) => [key,edges[0].height]);
  for (const [key, height] of ends) {
    for (const [candidate, point] of nodes) {
      const gap = distance(nodes.get(key), point);
      if (gap > .0001 && gap < .024) add(key, candidate, height, gap + .03);
    }
  }
  const path = [], stops = [];
  for (let index = 1; index < snaps.length; index++) {
    const start = snaps[index - 1], end = snaps[index];
    const leg = graphShortest(adjacency, start.key, end.key);
    if (!leg) throw new Error(`OSM tracks disconnected between ${start.code} and ${end.code}`);
    if (!leg.length) continue;
    if (!path.length) {
      path.push([...nodes.get(start.key), leg[0].height]);
      stops.push({ ...start, index:0 });
    }
    for (const edge of leg) path.push([...nodes.get(edge.to), edge.height]);
    stops.push({ ...end, index:path.length - 1 });
  }
  return { path, stops };
}

export function makeRail(railWays, stationPoints) {
  const candidates = new Map();
  for (const { point, props } of stationPoints) {
    const codes = (props.ref || '').split(';');
    if (props['name:en'] === 'Krung Thep Aphiwat') codes.push('RN01');
    for (const code of codes) {
      if (!code || !props['name:en'] || !(props['name:th'] || props.name)) continue;
      const next = { code, th:props['name:th'] || props.name, en:props['name:en'], raw:point, rank: props.railway === 'station' ? 2 : 1 };
      const previous = candidates.get(code);
      if (!previous || next.rank > previous.rank) candidates.set(code, next);
    }
  }
  const stations = {}, lines = [];
  for (const [id, th, en, color, names, refs, offset, intervals] of catalog) {
    const segments = railWays.filter(({ props, coords }) => {
      const name = props['name:en'] || props.name;
      if (!names.includes(name) || (props.service && props.service !== 'crossover')) return false;
      if (name === 'Southern Line') return props.electrified === 'contact_line' && coords.some(point => point[0] > -12 && point[0] < 1.15 && point[1] < -3.2 && point[1] > -8);
      return !props.service;
    }).map(({ coords, props }) => ({ coords, h:props.tunnel === 'yes' || Number(props.layer) < 0 ? -.085 : id === 'arl' ? .112 : id === 'red' || id === 'lightred' ? .073 : .093 }));
    const line = { id, th, en, color, intervals, ends:namedEnds[id], service:serviceWindow[id], offset, path:[], stops:[] };
    lines.push(line);
    if (!segments.some(segment => segment.coords.slice(1).some((point, index) => clipSegment(segment.coords[index], point)))) continue;
    let markers = refs.map(code => candidates.get(code)).filter(Boolean);
    if (id === 'blue') {
      const junction = candidates.get('BL01');
      markers.splice(markers.findIndex(marker => marker.code === 'BL32'), 0, { ...junction, code:'BL01', raw:project([100.4741, 13.72958]) });
      markers[markers.length - 1] = { ...junction, raw:project([100.47298,13.73135]) };
    }
    if (id === 'lightred') {
      const central = markers.findIndex(marker => marker.code === 'RN01');
      markers[central] = { ...markers[central], raw:project([100.54226, 13.80404]) };
    }
    const nearby = markers.map((marker,index) => Math.abs(marker.raw[0]) < 7.15 && Math.abs(marker.raw[1]) < 7.3 ? index : -1).filter(index => index !== -1);
    if (nearby.length) markers = markers.slice(Math.max(0,nearby[0]-1), nearby.at(-1)+2);
    const { path, stops } = trackPath(segments, markers);
    line.path = path.map(point => point.map(value => +value.toFixed(6)));
    for (const stop of stops) {
      const position = line.path[stop.index];
      const visible = inModel(stop.raw) && inModel(position);
      const code = stop.code === 'RW06' ? 'RW04' : stop.code === 'RW05' ? 'RW03' : stop.code;
      const station = `${id}:${code}`;
      line.stops.push({ station:visible ? station : undefined, index:stop.index });
      if (!visible) continue;
      if (!stations[station]) stations[station] = { id:station, code, th:stop.th, en:stop.en, line:id, position };
    }
    console.log(`${id}: ${line.stops.filter(stop => stop.station).length} stops, ${path.length} track points`);
  }
  const transfers = [
    ['suk:CEN','sil:CEN',2], ['suk:E4','blue:BL22',5], ['sil:S2','blue:BL26',5], ['sil:S7','gold:G1',4],
    ['suk:N2','arl:A8',4], ['blue:BL21','arl:A6',6], ['suk:N8','blue:BL13',4], ['suk:N9','blue:BL14',6],
    ['blue:BL10','purple:PP16',3], ['blue:BL15','yellow:YL01',5], ['blue:BL11','red:RN01',8],
    ['blue:BL11','lightred:RN01',8], ['red:RN01','lightred:RN01',5], ['purple:PP15','lightred:RW02',5],
  ].filter(([from,to]) => stations[from] && stations[to]);
  return { lines, stations, transfers };
}
