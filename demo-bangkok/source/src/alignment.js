import { distance } from './geo.js';
import { normal, joint, deckWidth } from './ribbon.js';

export function offsetPath(path,offset){
  const normals=path.slice(1).map((point,index)=>normal(path[index],point));
  return path.map(([east,south,height],index)=>{
    const direction=index===0?normals[0]:index===normals.length?normals.at(-1):joint(normals[index-1],normals[index]);
    return [east+offset*direction[0],south+offset*direction[1],height];
  });
}

export function lengths(path){
  const result=[0];
  for(let index=1;index<path.length;index++)result.push(result.at(-1)+distance(path[index-1],path[index]));
  return result;
}

function transition(branch,shared){
  const distances=lengths(branch);
  const end=distances.findIndex((value,index)=>value>=.25||index===branch.length-1);
  const start=shared.at(-1),target=branch[end];
  const tangent=(from,to)=>from.map((value,axis)=>(to[axis]-value)*.083/distance(from,to));
  const outgoing=tangent(shared.at(-2),start),incoming=branch[end+1]?tangent(target,branch[end+1]):tangent(branch[end-1],target);
  const curve=Array.from({length:12},(_,index)=>{
    const fraction=(index+1)/13,remaining=1-fraction;
    return start.map((value,axis)=>remaining**3*value+3*remaining**2*fraction*(value+outgoing[axis])+3*remaining*fraction**2*(target[axis]-incoming[axis])+fraction**3*target[axis]);
  });
  return curve.concat(branch.slice(end));
}

function connect(line,station,start,end,median,side,stationIndex){
  const shared=offsetPath(median,side*deckWidth/2);
  const before=start?transition(line.path.slice(0,start+1).reverse(),[...shared].reverse()).reverse():[];
  const after=end===line.path.length-1?[]:transition(line.path.slice(end),shared);
  const path=[...before,...shared,...after];
  for(const stop of line.stops){
    if(stop.station===station)stop.index=before.length+stationIndex;
    else if(stop.index>end)stop.index+=path.length-line.path.length;
  }
  line.path=path;
}

export function alignCorridors(city){
  const lines=Object.fromEntries(city.lines.map(line=>[line.id,line]));
  const {suk,sil,red,lightred}=lines;
  const anchor=(line,code)=>line?.stops.find(stop=>stop.station===code)?.index;
  const siam=anchor(suk,'suk:CEN'),silom=anchor(sil,'sil:CEN');
  if(siam!==undefined&&silom!==undefined){
    const median=[[-.376,.986],[-.242,1.010],[-.084,1.038],[.087,1.068],[.29,1.104],[.46,1.134],[.51,1.143]].map(point=>[...point,.093]);
    connect(suk,'suk:CEN',siam-6,siam+12,median,-1,2);
    connect(sil,'sil:CEN',silom-12,silom+6,median.reverse(),-1,4);
  }
  if(red?.path.length&&lightred?.path.length){
    const median=red.path.slice(0,16).map(([east,south,height])=>[east+.024,south+.008,height]);
    connect(red,'red:RN01',0,15,median,1,0);
    connect(lightred,'lightred:RN01',lightred.path.length-21,lightred.path.length-1,median.reverse(),1,median.length-1);
  }
  for(const line of city.lines){
    if(!line.path.length)continue;
    const path=[],indices=[];
    const stops=new Set(line.stops.map(stop=>stop.index));
    for(const [index,point] of line.path.entries()){
      if(!path.length||distance(path.at(-1),point)>.003)path.push(point);
      else if(stops.has(index))path[path.length-1]=point;
      indices.push(path.length-1);
    }
    line.path=path;
    for(const stop of line.stops){
      stop.index=indices[stop.index];
      if(stop.station&&line.stops.find(first=>first.station===stop.station)===stop)city.stations[stop.station].position=path[stop.index];
    }
  }
}
