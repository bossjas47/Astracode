import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { carriages } from './transit.js';

const surface=(color,emissive='#000000')=>new THREE.MeshStandardMaterial({color,emissive,roughness:.55});
const box=(width,height,depth,east=0,up=0,south=0)=>new THREE.BoxGeometry(width,height,depth).translate(east,up,south);

export function addPlatforms(scene,city){
  const platforms=[],canopies=[],columns=[],trim=[];
  for(const line of city.lines)for(const stop of line.stops){
    if(!stop.station)continue;
    const [east,south,level]=line.path[stop.index];
    if(level<0)continue;
    const start=line.path[Math.max(0,stop.index-1)],end=line.path[Math.min(line.path.length-1,stop.index+1)];
    const yaw=-Math.atan2(end[1]-start[1],end[0]-start[0]);
    for(const side of stop.station.endsWith(':CEN')?[-1]:[-1,1]){
      const place=geometry=>geometry.rotateY(yaw).translate(east,level,south);
      platforms.push(place(box(.15,.012,.019,0,.010,side*.036)));
      trim.push(place(box(.15,.0008,.002,0,.0164,side*.028)));
      canopies.push(place(box(.15,.0028,.020,0,.044,side*.036)));
      for(const offset of [-.064,-.032,0,.032,.064])columns.push(place(box(.0025,.028,.0025,offset,.03,side*.04)));
    }
  }
  for(const [parts,color] of [[platforms,'#aca69b'],[canopies,'#80969c'],[columns,'#52575c'],[trim,'#ffbe43']]){
    const object=new THREE.Mesh(mergeGeometries(parts),surface(color,color));
    object.material.emissiveIntensity=.13;object.receiveShadow=true;scene.add(object);
  }
}

export function createRollingStock(scene,city){
  const lines=new Map(city.lines.map(line=>[line.id,line]));
  const pieces=[],transform=new THREE.Object3D();
  function part(geometry,material,capacity=1200){
    const object=new THREE.InstancedMesh(geometry,material,capacity);
    object.frustumCulled=false;scene.add(object);pieces.push(object);return object;
  }
  const body=part(new RoundedBoxGeometry(.041,.020,.024,1,.003),surface('#e4e3dd'));
  const band=part(box(.039,.003,.0243,0,-.004),surface('#ffffff'));
  band.material.onBeforeCompile=shader=>{
    shader.uniforms.stripeGlow={value:band.userData.glow};
    shader.fragmentShader='uniform float stripeGlow;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*stripeGlow;');
    band.userData.uniform=shader.uniforms.stripeGlow;
  };
  const glass=part(box(.036,.006,.0244,0,.002),surface('#142533','#ffdfa3'));
  const windshield=part(box(.001,.007,.018,.0203,.002),surface('#112533','#527090'),300);
  const lamps=part(mergeGeometries([-.007,.007].map(side=>box(.001,.002,.003,.0206,-.004,side))),surface('#ffffff','#fff2ce'),300);
  const fittings=part(mergeGeometries([
    box(.023,.002,.012,0,.0105),box(.031,.003,.018,0,-.011),
    ...[-.011,0,.011].map(offset=>box(.001,.006,.0246,offset,.002))
  ]),surface('#737d84','#586476'));
  function light(amount){
    body.material.color.set('#e4e3dd').lerp(new THREE.Color('#8f9eb2'),amount);
    band.userData.glow=.04+amount*.68;
    if(band.userData.uniform)band.userData.uniform.value=band.userData.glow;
    glass.material.emissiveIntensity=amount*.92;
    windshield.material.emissiveIntensity=amount*.32;
    lamps.material.emissiveIntensity=amount*1.8;lamps.visible=amount>0;
    fittings.material.emissiveIntensity=amount*.04;
  }
  function update(entries,ridden){
    for(const piece of pieces)piece.count=0;
    for(const train of entries){
      const aboard=ridden&&train.line===ridden.line&&train.start===ridden.start&&train.direction===ridden.direction;
      if(!aboard&&train.position[2]<0)continue;
      const color=new THREE.Color(train.color);
      for(const [index,car] of carriages(lines.get(train.line),train).entries()){
        const [east,south,height]=car.position;
        transform.position.set(east,Math.max(.009,height)+.023,south);
        transform.rotation.y=-car.angle;transform.updateMatrix();
        band.setColorAt(band.count,color);
        for(const piece of [body,band,glass,fittings])piece.setMatrixAt(piece.count++,transform.matrix);
        if(!index)for(const piece of [windshield,lamps])piece.setMatrixAt(piece.count++,transform.matrix);
      }
    }
    for(const piece of pieces)piece.instanceMatrix.needsUpdate=true;
    if(band.instanceColor)band.instanceColor.needsUpdate=true;
  }
  return {light,update};
}
