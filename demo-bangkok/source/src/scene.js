import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { width,depth,grid,clipSegment,distance,inModel } from './geo.js';

const v3=(east,height,south)=>new T.Vector3(east,height,south);
const siam=v3(-.083,0,1.035);
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const still=new URLSearchParams(location.search).get('still')==='1';

function material(options={}) { return new T.MeshStandardMaterial({side:T.DoubleSide,...options}); }
function mesh(geometry,surface) { return new T.Mesh(geometry,surface); }
function strip(positions,start,end,span,yStart,yEnd) {
  const dx=end[0]-start[0],dz=end[1]-start[1],length=Math.hypot(dx,dz);
  if (length<.000001) return;
  const offsetX=-dz/length*span/2,offsetZ=dx/length*span/2;
  const corners=[[start[0]-offsetX,yStart,start[1]-offsetZ],[start[0]+offsetX,yStart,start[1]+offsetZ],[end[0]+offsetX,yEnd,end[1]+offsetZ],[end[0]-offsetX,yEnd,end[1]-offsetZ]];
  for (const index of [0,1,2,0,2,3]) positions.push(...corners[index]);
}
function strips(path,span,kind,yOffset=0) {
  const positions=[];
  for (let index=1;index<path.length;index++) {
    const from=path[index-1],to=path[index],part=clipSegment(from,to);
    if (!part||distance(...part)<.00001) continue;
    const [start,end]=part;
    if (kind==='track'&&(to[2]<0||from[2]<0)) continue;
    if (kind==='tunnel'&&to[2]>=0&&from[2]>=0) continue;
    const low=kind==='hidden'?from[2]:Math.max(.018,from[2]+.009),high=kind==='hidden'?to[2]:Math.max(.018,to[2]+.009);
    const lift=kind.startsWith('route')?.021:0;
    strip(positions,start,end,span,low+lift+yOffset,high+lift+yOffset);
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.computeVertexNormals();return geometry;
}
function polygonGeometry(shapes,y) {
  const positions=[];
  for (const rings of shapes) {
    if (!rings?.[0]||rings[0].length<3) continue;
    const contour=rings[0].map(([x,z])=>new T.Vector2(x,z)),holes=rings.slice(1).map(ring=>ring.map(([x,z])=>new T.Vector2(x,z)));
    const points=[...contour,...holes.flat()];
    for (const triangle of T.ShapeUtils.triangulateShape(contour,holes)) for (const index of triangle) { const point=points[index];positions.push(point.x,y,point.y); }
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.computeVertexNormals();return geometry;
}
function lineGeometry(lines,lineWidth,y) {
  const positions=[];
  for (const [,path] of lines) for (let index=1;index<path.length;index++) {
    const start=path[index-1],end=path[index],dx=end[0]-start[0],dz=end[1]-start[1],length=Math.hypot(dx,dz);
    if (length<.000001) continue;
    const ox=-dz/length*lineWidth/2,oz=dx/length*lineWidth/2;
    positions.push(start[0]-ox,y,start[1]-oz,start[0]+ox,y,start[1]+oz,end[0]+ox,y,end[1]+oz,start[0]-ox,y,start[1]-oz,end[0]+ox,y,end[1]+oz,end[0]-ox,y,end[1]-oz);
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.computeVertexNormals();return geometry;
}
function woodTexture() {
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;const context=canvas.getContext('2d');
  context.fillStyle='#a7aaa3';context.fillRect(0,0,512,512);
  for (let y=0;y<512;y++) { const wave=Math.sin(y*.075)+Math.sin(y*.021)*.6;context.strokeStyle=`rgba(45,49,45,${.035+Math.abs(wave)*.018})`;context.lineWidth=1+(y%17===0?1:0);context.beginPath();context.moveTo(0,y+wave*2);context.bezierCurveTo(130,y+wave*2+Math.sin(y*.11)*3,360,y+wave*2-Math.sin(y*.047)*3,512,y+wave*2);context.stroke(); }
  const texture=new T.CanvasTexture(canvas);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(2.5,2.5);texture.colorSpace=T.SRGBColorSpace;return texture;
}
function blur(data,radius) {
  const size=256,temp=new Uint8Array(data.length),diameter=radius*2+1;
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) { let sum=0;for(let offset=-radius;offset<=radius;offset++)sum+=data[y*size+clamp(x+offset,0,size-1)];temp[y*size+x]=sum/diameter; }
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) { let sum=0;for(let offset=-radius;offset<=radius;offset++)sum+=temp[clamp(y+offset,0,size-1)*size+x];data[y*size+x]=sum/diameter; }
}
function buildingMaterial(coverageTexture) {
  const surface=material({color:'#efe6d2',roughness:.83,metalness:0,envMapIntensity:.28});
  surface.onBeforeCompile=shader=>{
    shader.uniforms.uNight={value:0};shader.uniforms.uReveal={value:2.4};shader.uniforms.uCoverage={value:coverageTexture};
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 mark;\nvarying vec3 atlasMark;\nvarying vec3 atlasWorld;\nuniform float uReveal;').replace('#include <begin_vertex>','#include <begin_vertex>\natlasMark=mark;\nfloat atlasGrowth=smoothstep(0.0,.44,uReveal-distance(transformed.xz,vec2(-.083,1.035))*.105);\ntransformed.y*=atlasGrowth;\natlasWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 atlasMark;\nvarying vec3 atlasWorld;\nuniform float uNight;\nuniform sampler2D uCoverage;').replace('#include <color_fragment>','#include <color_fragment>\nfloat atlasOcclusion=texture2D(uCoverage,vec2(atlasWorld.x/'+width.toFixed(5)+'+.5,atlasWorld.z/'+depth.toFixed(5)+'+.5)).r;\ndiffuseColor.rgb*=mix(1.0,.74,atlasOcclusion);\ndiffuseColor.rgb*=atlasMark.y<0.0?1.10:.91;\ndiffuseColor.rgb*=mix(1.0,.5,uNight);').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nfloat atlasFacade=step(0.0,atlasMark.y);\nfloat atlasRow=fract(atlasWorld.y/.0069+atlasMark.z*.37);\nfloat atlasCol=fract((atlasWorld.x+atlasWorld.z*.37)/.0085+atlasMark.z*2.0);\nfloat atlasWindow=atlasFacade*step(.16,atlasRow)*step(atlasRow,.76)*step(.12,atlasCol)*step(.54,fract(atlasMark.z*19.0+floor(atlasWorld.y/.0069)*.31));\nvec3 atlasWarm=mix(vec3(1.0,.38,.12),vec3(1.0,.76,.34),fract(atlasMark.z*3.0));\nfloat atlasWindowCoverage=fwidth(atlasRow)+fwidth(atlasCol);\natlasWindow*=mix(1.0,.35,smoothstep(.01,.08,atlasWindowCoverage));\ntotalEmissiveRadiance+=atlasWindow*atlasWarm*uNight*3.0;');
    surface.userData.shader=shader;
  };
  return surface;
}
function depthMaterial() {
  const surface=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  surface.onBeforeCompile=shader=>{shader.uniforms.uReveal={value:2.4};shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float uReveal;').replace('#include <begin_vertex>','#include <begin_vertex>\nfloat atlasGrowth=smoothstep(0.0,.44,uReveal-distance(transformed.xz,vec2(-.083,1.035))*.105);\ntransformed.y*=atlasGrowth;');surface.userData.shader=shader;};
  return surface;
}

export async function createScene(canvas,city,onUpdate,onReady) {
  const stage=canvas.parentElement;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false});
  const requestedDpr=Number(new URLSearchParams(location.search).get('dpr'))||0;let pixelRatio=clamp(requestedDpr||devicePixelRatio,1,2);renderer.setPixelRatio(pixelRatio);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene();scene.background=new T.Color('#262822');scene.environmentIntensity=.2;
  const camera=new T.PerspectiveCamera(26,1,.05,100);
  const composer=new EffectComposer(renderer);composer.setPixelRatio(pixelRatio);const renderPass=new RenderPass(scene,camera);const bloomPass=new UnrealBloomPass(new T.Vector2(1,1),.35,.45,.9);const outputPass=new OutputPass();composer.addPass(renderPass);composer.addPass(bloomPass);composer.addPass(outputPass);bloomPass.enabled=false;
  const pmrem=new T.PMREMGenerator(renderer),gallery=new RoomEnvironment();
  const windowMaterial=new T.MeshBasicMaterial({color:'#fff0c9',side:T.DoubleSide});const galleryWindow=mesh(new T.PlaneGeometry(12,7),windowMaterial);galleryWindow.position.set(0,9,-12);gallery.add(galleryWindow);scene.environment=pmrem.fromScene(gallery).texture;pmrem.dispose();
  const sun=new T.DirectionalLight('#ffd9a8',4.6);sun.castShadow=true;sun.shadow.mapSize.set(innerWidth<600?2048:4096,innerWidth<600?2048:4096);sun.shadow.camera.left=-5.6;sun.shadow.camera.right=5.6;sun.shadow.camera.top=3.6;sun.shadow.camera.bottom=-3.6;sun.shadow.camera.near=4;sun.shadow.camera.far=24;sun.shadow.normalBias=.006;sun.shadow.bias=-.0004;scene.add(sun,sun.target);const sky=new T.HemisphereLight('#a9bdd8','#5a5040',.6);scene.add(sky);const galleryFill=new T.PointLight('#ffe4b4',.12,22,2);galleryFill.position.set(-1,4,2);scene.add(galleryFill);
  const coverageData=new Uint8Array(256*256),coverageTexture=new T.DataTexture(coverageData,256,256,T.RedFormat,T.UnsignedByteType);coverageTexture.needsUpdate=true;coverageTexture.flipY=false;
  const wood=woodTexture();const board=mesh(new T.BoxGeometry(width,.40,depth),material({map:wood,roughness:.72,metalness:0}));board.position.y=-.26;board.receiveShadow=true;scene.add(board);
  const table=mesh(new T.PlaneGeometry(120,120),material({color:'#22241f',roughness:.94,metalness:0}));table.rotation.x=-Math.PI/2;table.position.y=-.43;table.receiveShadow=true;scene.add(table);
  const groundMaterial=material({color:'#b99f78',roughness:.92,aoMap:coverageTexture,aoMapIntensity:.72});const parksMaterial=material({color:'#6f7f4c',roughness:.98});const roadMaterial=material({color:'#d9c6a2',roughness:.88,emissive:'#ff9a45',emissiveIntensity:0});
  const ground=mesh(new T.PlaneGeometry(width,depth),groundMaterial);ground.rotation.x=-Math.PI/2;ground.position.y=-.010;ground.receiveShadow=true;scene.add(ground);
  const parks=mesh(polygonGeometry(city.parks,.003),parksMaterial),roads=mesh(lineGeometry(city.roads,.018,.006),roadMaterial);parks.receiveShadow=roads.receiveShadow=true;scene.add(parks,roads);
  const waterMaterial=material({color:'#0b4b42',roughness:.22,metalness:0,envMapIntensity:.9});const water=mesh(polygonGeometry(city.water,-.063),waterMaterial),canals=mesh(lineGeometry(city.canals,.028,-.062),waterMaterial);water.receiveShadow=canals.receiveShadow=true;scene.add(water,canals);
  const railLayers=[],pillars=[],stations=Object.values(city.stations),lineMaterials=[];
  for (const line of city.lines) {
    if (!line.path.length) continue;
    const trackMaterial=material({color:line.color,roughness:.36,metalness:.2,emissive:line.color,emissiveIntensity:.035}),tunnelMaterial=material({color:line.color,roughness:.5,metalness:.15,emissive:line.color,emissiveIntensity:.03});lineMaterials.push({line,trackMaterial,tunnelMaterial});
    const track=mesh(strips(line.path,.052,'track'),trackMaterial),tunnel=mesh(strips(line.path,.037,'tunnel'),tunnelMaterial);track.receiveShadow=tunnel.receiveShadow=true;scene.add(track,tunnel);railLayers.push({line,trackMaterial,tunnelMaterial});
    let stationDistance=0;for(let index=1;index<line.path.length;index++){const start=line.path[index-1],end=line.path[index],length=distance(start,end);if(!length)continue;for(;stationDistance<length;stationDistance+=.20){const fraction=stationDistance/length,point=start.map((value,axis)=>value+(end[axis]-value)*fraction);if(point[2]>.02&&inModel(point))pillars.push(point);}stationDistance-=length;}
  }
  const pinMaterial=material({color:'#b9b29d',roughness:.55,metalness:.1}),pinGeometry=new T.CylinderGeometry(.010,.015,1,5),pins=new T.InstancedMesh(pinGeometry,pinMaterial,pillars.length),dummy=new T.Object3D();
  for(const [index,[east,south,height]] of pillars.entries()){dummy.position.set(east,height/2,south);dummy.scale.set(1,height,1);dummy.updateMatrix();pins.setMatrixAt(index,dummy.matrix);}pins.castShadow=pins.receiveShadow=true;scene.add(pins);
  const stationMaterial=material({color:'#f4ead2',roughness:.35,metalness:.25,emissive:'#f4c27b',emissiveIntensity:.12}),stationGeometry=new T.CylinderGeometry(.050,.050,.012,12),stationDots=new T.InstancedMesh(stationGeometry,stationMaterial,stations.length),stationCenters=new T.InstancedMesh(new T.CylinderGeometry(.033,.033,.014,12),material({color:'#ffffff',roughness:.28,metalness:.2}),stations.length);
  for(const [index,station] of stations.entries()){const [east,south,height]=station.position;dummy.position.set(east,Math.max(.021,height+.015),south);dummy.updateMatrix();stationDots.setMatrixAt(index,dummy.matrix);stationCenters.setMatrixAt(index,dummy.matrix);stationCenters.setColorAt(index,new T.Color(city.lines.find(line=>line.id===station.line)?.color||'#ffffff'));}scene.add(stationDots,stationCenters);
  const selectedRing=mesh(new T.RingGeometry(.065,.075,24),material({color:'#ffd18b',roughness:.25,metalness:.15,emissive:'#ff9d52',emissiveIntensity:.4}));selectedRing.rotation.x=-Math.PI/2;selectedRing.visible=false;scene.add(selectedRing);
  const headlights=[];for(const [kind,path] of city.roads){if(!['primary','trunk','tertiary'].includes(kind))continue;for(let index=1;index<path.length;index++){const start=path[index-1],end=path[index],length=distance(start,end);for(let along=.10;along<length;along+=.22){const fraction=along/length;headlights.push([start[0]+(end[0]-start[0])*fraction,.018,start[1]+(end[1]-start[1])*fraction]);}}}const headlightMesh=new T.InstancedMesh(new T.SphereGeometry(.012,6,4),material({color:'#ffb55e',roughness:.2,emissive:'#ff7b28',emissiveIntensity:0}),Math.max(1,headlights.length));for(const [index,position] of headlights.entries()){dummy.position.set(...position);dummy.updateMatrix();headlightMesh.setMatrixAt(index,dummy.matrix);}headlightMesh.visible=false;scene.add(headlightMesh);
  const bodyMaterial=material({color:'#f4ead6',roughness:.3,metalness:.12,emissive:'#ffe0a4',emissiveIntensity:.03}),beltMaterial=material({color:'#ffffff',roughness:.28,metalness:.1,emissive:'#ffbd68',emissiveIntensity:.08});const body=new T.InstancedMesh(new RoundedBoxGeometry(.173,.034,.029,1,.013),bodyMaterial,300),belt=new T.InstancedMesh(new RoundedBoxGeometry(.151,.010,.031,1,.004),beltMaterial,300);body.frustumCulled=belt.frustumCulled=false;body.count=belt.count=0;scene.add(body,belt);
  const routeGroup=new T.Group();scene.add(routeGroup);const buildingsMaterial=buildingMaterial(coverageTexture),depthSurface=depthMaterial();const tiles=new Map(),queued=new Set(),messages=[];const tileCount=city.index.filter(Boolean).length;const initialCount=Math.min(18,tileCount);let workerBusy=0,expanding=false,ready=false,introStart=null,viewChanged=true,lightDirty=true,night=false,currentSun,minute=0,follow=false,lastShadowUpdate=0,slowFrames=0;const dprLocked=new URLSearchParams(location.search).has('dpr');const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;const worker=new Worker(new URL('./mesh-worker.js',import.meta.url),{type:'module'});
  worker.onmessage=({data})=>{workerBusy--;queued.delete(data.tile);if(data.error)console.error(data.error);else{const existing=tiles.get(data.tile);if(existing){scene.remove(existing.building);existing.building.geometry.dispose();}const geometry=new T.BufferGeometry(),buffer=new T.InterleavedBuffer(data.vertices,6);geometry.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));geometry.setAttribute('mark',new T.InterleavedBufferAttribute(buffer,3,3));geometry.setIndex(new T.BufferAttribute(data.faces,1));geometry.computeVertexNormals();const building=mesh(geometry,buildingsMaterial);building.castShadow=true;building.receiveShadow=true;building.customDepthMaterial=depthSurface;building.userData.features=data.features;scene.add(building);tiles.set(data.tile,{building,detail:data.detail});const tileX=data.tile%8,tileY=Math.floor(data.tile/8);for(let z=0;z<32;z++)for(let x=0;x<32;x++)coverageData[(tileY*32+z)*256+tileX*32+x]=Math.max(coverageData[(tileY*32+z)*256+tileX*32+x],data.coverage[z*32+x]);coverageTexture.needsUpdate=true;lightDirty=true;invalidate();}pump();};
  function pump(){while(workerBusy<3&&messages.length){const [tile,detail]=messages.shift();if(queued.has(tile)||tiles.get(tile)?.detail>=detail)continue;queued.add(tile);workerBusy++;worker.postMessage({tile,detail});}}
  function locationOfTile(index){return[((index%grid+.5)/grid-.5)*width,((Math.floor(index/grid)+.5)/grid-.5)*depth];}
  const center=v3(siam.x,0,siam.z),raycaster=new T.Raycaster();let angle=.18,pitch=.33,zoom=1,angleTarget=angle,pitchTarget=pitch,sceneWidth=1,sceneHeight=1,scheduled=0;
  function loadNear(){const target=follow?[center.x,center.z]:[siam.x,siam.z];messages.length=0;const sorted=city.index.flatMap((count,tile)=>count?[[tile,distance(target,locationOfTile(tile))]]:[]).sort((left,right)=>left[1]-right[1]);const visible=expanding?sorted:sorted.slice(0,initialCount);for(const [tile,dist] of visible)messages.push([tile,+(dist<4.2||zoom>1.55)]);pump();}
  function resize(){sceneWidth=stage.clientWidth;sceneHeight=stage.clientHeight;renderer.setSize(sceneWidth,sceneHeight,false);composer.setSize(sceneWidth,sceneHeight);camera.aspect=sceneWidth/sceneHeight;camera.updateProjectionMatrix();viewChanged=true;invalidate();}
  function cameraUpdate(){const mobile=sceneWidth<550;const distanceFromTarget=(follow?1.35:(mobile?7.6:5.9))/zoom;const target=follow?new T.Vector3(center.x,center.y+.10,center.z-.25):new T.Vector3(center.x,center.y+.07,center.z-(mobile?.20:.35));const currentPitch=follow?.10:(mobile?.42:pitch);camera.position.set(center.x+Math.sin(angle)*Math.cos(currentPitch)*distanceFromTarget,center.y+Math.sin(currentPitch)*distanceFromTarget,center.z+Math.cos(angle)*Math.cos(currentPitch)*distanceFromTarget);camera.lookAt(target);camera.updateMatrixWorld();}
  function projectToScreen(east,height,south){const point=v3(east,height,south).project(camera);return[(point.x+1)*.5*sceneWidth,(1-point.y)*.5*sceneHeight];}
  function applyCoverage(){blur(coverageData,2);blur(coverageData,5);coverageTexture.needsUpdate=true;}
  function render(now=performance.now()){scheduled=0;const start=performance.now();if(viewChanged){cameraUpdate();viewChanged=false;}if(!expanding&&tiles.size>=initialCount){expanding=true;setTimeout(loadNear,120);}if(tiles.size>=tileCount&&!ready){applyCoverage();ready=true;introStart=still||reduced?0:now;lightDirty=true;onReady?.();}const reveal=still||reduced?2.4:introStart===null?0:clamp((now-introStart)/1250,0,2.4);if(buildingsMaterial.userData.shader){buildingsMaterial.userData.shader.uniforms.uReveal.value=reveal;buildingsMaterial.userData.shader.uniforms.uNight.value=+night;}if(depthSurface.userData.shader)depthSurface.userData.shader.uniforms.uReveal.value=reveal;if(lightDirty&&(lastShadowUpdate===0||now-lastShadowUpdate>=100)){renderer.shadowMap.needsUpdate=true;lightDirty=false;lastShadowUpdate=now;}if(!still){angle+=(angleTarget-angle)*.18;pitch+=(pitchTarget-pitch)*.18;viewChanged=true;}bloomPass.enabled=night;composer.render();const jsMs=performance.now()-start;if(!dprLocked&&jsMs>40){slowFrames++;if(slowFrames>=3&&pixelRatio>1){pixelRatio=Math.max(1,pixelRatio-.25);renderer.setPixelRatio(pixelRatio);composer.setPixelRatio(pixelRatio);slowFrames=0;}}else slowFrames=0;const metrics={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,jsMs:+jsMs.toFixed(1),tiles:tiles.size,ready:ready&&(still||reduced||reveal>=2.4),initial:tiles.size>=initialCount,follow};onUpdate?.({project:projectToScreen,zoom,mobile:sceneWidth<550,metrics,changed:viewChanged,north:angle,follow});if(!still&&(viewChanged||!metrics.ready||introStart!==null&&reveal<2.4))invalidate();}
  function invalidate(){if(!scheduled)scheduled=requestAnimationFrame(render);}
  function colors(sunInfo,time){currentSun=sunInfo;minute=time;const vector=sunInfo.vector;sun.position.set(vector[0]*14,vector[1]*14,vector[2]*14);sun.target.position.set(center.x,0,center.z);night=sunInfo.night;sun.visible=!night;sun.intensity=night?0:4.6;sky.color.set(night?'#6f8bc0':'#a9bdd8');sky.groundColor.set(night?'#4a3420':'#5a5040');sky.intensity=night?.45:.6;galleryFill.intensity=night?.055:.12;scene.environmentIntensity=night?.04:.2;roadMaterial.emissiveIntensity=night?.45:0;headlightMesh.visible=night;headlightMesh.material.emissiveIntensity=night?2.8:0;for(const item of lineMaterials){item.trackMaterial.emissiveIntensity=night?.72:.035;item.tunnelMaterial.emissiveIntensity=night?.55:.025;}bodyMaterial.emissiveIntensity=night?.35:.03;beltMaterial.emissiveIntensity=night?1.1:.08;lightDirty=true;invalidate();}
  function trains(entries){let count=0;for(const train of entries){if(count>=body.instanceMatrix.count)break;const [east,south,height]=train.position;if(height<0)continue;dummy.position.set(east,height+.028,south);dummy.rotation.y=-train.angle;dummy.updateMatrix();body.setMatrixAt(count,dummy.matrix);dummy.position.y=height+.023;dummy.updateMatrix();belt.setMatrixAt(count,dummy.matrix);belt.setColorAt(count,new T.Color(train.color));count++;}body.count=belt.count=count;body.instanceMatrix.needsUpdate=belt.instanceMatrix.needsUpdate=true;if(belt.instanceColor)belt.instanceColor.needsUpdate=true;invalidate();}
  function route(result){for(const previous of [...routeGroup.children]){previous.geometry.dispose();previous.material.dispose();routeGroup.remove(previous);}for(const leg of result?.legs||[]){if(!leg.line)continue;const line=city.lines.find(item=>item.id===leg.line),segment=line.path.slice(Math.min(leg.first,leg.last),Math.max(leg.first,leg.last)+1);routeGroup.add(mesh(strips(segment,.108,'route'),material({color:'#f6e5bd',roughness:.3,metalness:.1,emissive:'#ffd18b',emissiveIntensity:night?.8:.08})));routeGroup.add(mesh(strips(segment.map(([east,south,height])=>[east,south,height+.003]),.069,'route-inner'),material({color:line.color,roughness:.3,metalness:.1,emissive:line.color,emissiveIntensity:night?.9:.08})));}invalidate();}
  function rotate(dx,dy){angleTarget-=dx*.004;pitchTarget=clamp(pitchTarget+dy*.003,-.02,.85);if(still){angle=angleTarget;pitch=pitchTarget;}viewChanged=true;invalidate();}
  function moveScale(factor){zoom=clamp(zoom*factor,.62,3.8);loadNear();viewChanged=true;invalidate();}
  function pan(dx,dy){const step=.007/zoom;center.x=clamp(center.x+(dx*Math.cos(angle)+dy*Math.sin(angle))*step,-width/2,width/2);center.z=clamp(center.z+(-dx*Math.sin(angle)+dy*Math.cos(angle))*step,-depth/2,depth/2);loadNear();viewChanged=true;invalidate();}
  function reset(){angle=angleTarget=.18;pitch=pitchTarget=.33;zoom=1;follow=false;center.set(siam.x,0,siam.z);loadNear();viewChanged=true;invalidate();}
  function track(train){if(!train)return;if(!follow){zoom=1.8;pitch=.10;pitchTarget=.10;angle=angleTarget=-train.angle+Math.PI;follow=true;}center.set(train.position[0],Math.max(0,train.position[2]),train.position[1]);loadNear();viewChanged=true;invalidate();}
  function select(station){if(station){selectedRing.position.set(station.position[0],Math.max(.027,station.position[2]+.025),station.position[1]);selectedRing.visible=true;}else selectedRing.visible=false;invalidate();}
  function pick(clientX,clientY){const rect=stage.getBoundingClientRect(),east=clientX-rect.left,south=clientY-rect.top;let best=sceneWidth<550?20:15,nearest=null;for(const station of stations){const [x,z,h]=station.position,[px,py]=projectToScreen(x,Math.max(.021,h+.025),z),gap=Math.hypot(px-east,py-south);if(gap<best){best=gap;nearest=station;}}if(nearest)return{station:nearest};raycaster.setFromCamera(new T.Vector2(2*east/sceneWidth-1,1-2*south/sceneHeight),camera);const hit=raycaster.intersectObjects([...tiles.values()].map(({building})=>building),false)[0];if(hit){const entries=hit.object.userData.features;let low=0,high=entries.length/3;while(low+1<high){const middle=(low+high)>>1;if(entries[middle*3]<=hit.faceIndex)low=middle;else high=middle;}return{building:{metres:entries[low*3+1],source:entries[low*3+2]}};}return null;}
  new ResizeObserver(resize).observe(stage);resize();loadNear();invalidate();
  return{colors,trains,route,rotate,moveScale,pan,reset,track,pick,select,invalidate,refreshView:resize};
}
