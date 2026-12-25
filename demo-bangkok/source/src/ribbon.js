import { BufferGeometry, Float32BufferAttribute } from 'three';
import { clipSegment, distance } from './geo.js';

export const deckWidth=.058, lane=.013;
export const railFade=[1.5,2.3];

export function railOpacity(pixels){
  const [lower,upper]=railFade;
  const amount=Math.max(0,Math.min(1,(pixels-lower)/(upper-lower)));
  return amount*amount*(3-2*amount);
}

export function fadeRails(steel){
  const geometry=steel.geometry;
  const sides=Float32Array.from({length:geometry.attributes.position.count},(_,index)=>index%2);
  geometry.setAttribute('railSide',new Float32BufferAttribute(sides,1));
  steel.material.transparent=true;
  steel.material.depthWrite=false;
  steel.material.forceSinglePass=true;
  steel.material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float railSide;varying float across;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      across=railSide;`);
    shader.fragmentShader='varying float across;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float pixels=1./max(length(vec2(dFdx(across),dFdy(across))),1e-6);
      diffuseColor.a*=smoothstep(${railFade.join(',')},pixels);
      #include <opaque_fragment>`);
  };
}

export function normal(start,end){
  const length=distance(start,end);
  return [(start[1]-end[1])/length,(end[0]-start[0])/length];
}

export function joint(before,after){
  const east=before[0]+after[0],south=before[1]+after[1];
  const length=Math.hypot(east,south);
  if(length<1e-6)return after;
  const scale=Math.min(2,2/length)/length;
  return [east*scale,south*scale];
}

export class Ribbon {
  positions=[];
  indices=[];
  add(path,left,right,leftLift=0,rightLift=leftLift){
    let previous,previousNormal;
    for(let index=1;index<path.length;index++){
      const start=path[index-1],end=path[index];
      if(distance(start,end)<1e-7)continue;
      const direction=normal(start,end);
      const edge=(point,offset)=>{
        for(const [side,lift] of [[left,leftLift],[right,rightLift]]){
          this.positions.push(point[0]+offset[0]*side,point[2]+lift,point[1]+offset[1]*side);
        }
      };
      edge(previous||start,previous?joint(previousNormal,direction):direction);
      const base=this.positions.length/3-2;
      this.indices.push(base,base+1,base+2,base+2,base+1,base+3);
      previous=end;previousNormal=direction;
    }
    if(previous)for(const [side,lift] of [[left,leftLift],[right,rightLift]]){
      this.positions.push(previous[0]+previousNormal[0]*side,previous[2]+lift,previous[1]+previousNormal[1]*side);
    }
    return this;
  }
  geometry(){
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(this.positions,3));
    geometry.setIndex(this.indices);geometry.computeVertexNormals();return geometry;
  }
}

export function lineGeometry(lines,width,height){
  const ribbon=new Ribbon();
  for(const [,path] of lines)ribbon.add(path.map(([east,south])=>[east,south,height]),-width/2,width/2);
  return ribbon.geometry();
}

export function strips(path,width,kind,lift=0,concrete,rails){
  const ribbon=new Ribbon(),half=width/2;
  let run=[];
  function finish(){
    if(run.length<2)return;
    ribbon.add(run,-half,half,lift);
    if(concrete){
      concrete.add(run,half,half,0,-.014).add(run,-half,-half,-.014,0).add(run,half,-half,-.014);
      for(const track of [-lane,lane])for(const gauge of [-.006,.006]){
        const axis=track+gauge;
        rails.add(run,axis-.00095,axis+.00095,.0012);
      }
    }
    run=[];
  }
  for(let index=1;index<path.length;index++){
    const start=path[index-1],end=path[index];
    const underground=start[2]<0||end[2]<0;
    const part=clipSegment(start,end);
    if(!part||(kind==='track'&&underground)||(kind==='tunnel'&&!underground)){finish();continue;}
    if(distance(...part)<1e-7)continue;
    const [from,to]=part.map(([east,south,height])=>[east,south,Math.max(.018,height+.009)]);
    if(run.length&&distance(run.at(-1),from)>1e-6)finish();
    if(!run.length)run.push(from);
    run.push(to);
  }
  finish();return ribbon.geometry();
}
