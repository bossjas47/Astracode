import { createScene } from './scene.js';
import { fitLabels } from './ruler.js';
import { prepare,bangkokTime,clock,findRoute,trainsAt,departuresAt,trainAt } from './transit.js';
import { sunAt } from './sun.js';

const get = id => document.getElementById(id);
const escape = value => String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const sharedState = new URLSearchParams(location.search);
const sharedTime = sharedState.has('t') ? Number(sharedState.get('t')) : NaN;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touchScreen=matchMedia('(pointer: coarse)').matches;
const stage = get('stage'), labels = get('labels');
const stationsByField = {origin:null,destination:null};
const dismissPickers = {};
let city, scene, minute, currentRoute, selectedStation, lastClock, lastNight, ride;
let liveTime = !Number.isFinite(sharedTime), accelerated = false;
let timeBase = liveTime ? bangkokTime() : Math.min(1439,Math.max(0,sharedTime));
let timeStarted = performance.now(), needsTrains=true, routePending=false, lastTrainUpdate=0, lastSelectionMinute;
const stationLabels = new Map();
const lineNames = {suk:'สุขุมวิท',sil:'สีลม',gold:'ทอง',blue:'น้ำเงิน',purple:'ม่วง',yellow:'เหลือง',arl:'แอร์พอร์ต ลิงก์',red:'แดงเข้ม',lightred:'แดงอ่อน'};
const preferredLabels = ['suk:CEN','suk:E4','blue:BL31','suk:N8','sil:S6','blue:BL10','arl:A6','sil:S3','blue:BL15','blue:BL28','suk:N3','suk:E6','gold:G2','lightred:RW03','red:RN01','blue:BL05','blue:BL01','arl:A8'];

function timeNow() {
  if (liveTime) return bangkokTime();
  const rate=accelerated ? 60 : 1;
  return (timeBase + (performance.now()-timeStarted)/60000*rate)%1440;
}
function urlForState() {
  const url=new URL(location.href);url.searchParams.set('t',Math.floor(minute ?? timeNow()));
  for (const [key,field] of [['from','origin'],['to','destination']]) {
    if (stationsByField[field]) url.searchParams.set(key,stationsByField[field]);
    else url.searchParams.delete(key);
  }
  return url;
}
function store() { history.replaceState(null,'',urlForState()); }
function setTime(value,isLive=false) {
  liveTime=isLive;accelerated=false;timeBase=value;timeStarted=performance.now();needsTrains=true;tick(true);
  if (routePending) calculateRoute(false);
  if (isLive) { const url=urlForState();url.searchParams.delete('t');history.replaceState(null,'',url); }
  else store();
}
function toggleSpeed() {
  if (liveTime) { liveTime=false;accelerated=true;timeBase=minute;timeStarted=performance.now(); }
  else { liveTime=true;accelerated=false;timeBase=bangkokTime();timeStarted=performance.now(); }
  get('time-mode').textContent=ride?'บนขบวน':liveTime?'เวลาจริง':accelerated?'เร็ว 60 เท่า':'ตั้งเอง';needsTrains=true;tick(true);
}
function setNight(altitude) {
  const level=Math.max(0,Math.min(1,(2-altitude)/8));
  const mix=(day,night)=>Math.round(day+(night-day)*level);
  const root=document.documentElement;
  root.removeAttribute('data-night');
  root.style.setProperty('--ivory',`rgb(${mix(243,238)} ${mix(234,227)} ${mix(210,199)})`);
  root.style.setProperty('--soft',`rgb(${mix(213,202)} ${mix(202,190)} ${mix(178,157)})`);
  root.style.setProperty('--line',`rgba(${mix(243,238)} ${mix(234,227)} ${mix(210,199)} / ${.54-.06*level})`);
  root.style.setProperty('--warm',`rgb(${mix(217,237)} ${mix(154,155)} ${mix(98,83)})`);
  lastNight=level;
}
function updateRuler() {
  const ticks=get('ruler-ticks'), names=get('ruler-labels');
  if (!ticks.children.length) {
    for (let value=0;value<1440;value+=10) {
      const tickNode=document.createElement('span');tickNode.className=`ruler-tick${value%60===0?' hour':''}`;tickNode.style.left=`${value/1440*100}%`;ticks.append(tickNode);
      if (value%180===0) { const label=document.createElement('span');label.className='ruler-label';label.style.left=`${value/1440*100}%`;label.textContent=clock(value);names.append(label); }
    }
    fitLabels(names);
  }
  const start=360,end=1440;get('service-band').style.left=`${start/1440*100}%`;get('service-band').style.width=`${(end-start)/1440*100}%`;
  const percent=Math.max(0,Math.min(100,minute/1440*100));get('time-needle').style.left=`${percent}%`;get('time-readout')?.style.setProperty('--needle',`${percent}%`);get('time').value=Math.floor(minute);
}
function showTime(value,force=false) {
  minute=value;const displayed=clock(minute);
  get('time-mode').textContent=ride?'บนขบวน':liveTime?'เวลาจริง':accelerated?'เร็ว 60 เท่า':'ตั้งเอง';
  if (force || displayed!==lastClock) {
    const sun=sunAt(minute);setNight(sun.altitude);get('clock').textContent=displayed;get('time').setAttribute('aria-valuetext',displayed);scene?.colors(sun,minute);lastClock=displayed;
  }
  updateRuler();
}
function tick(force=false){
  const now=performance.now();
  showTime(timeNow(),force);
  if (scene && city && (needsTrains || (liveTime || accelerated || !reducedMotion) && now-lastTrainUpdate>(reducedMotion?2400:650))) {
    scene.trains(trainsAt(city,minute));needsTrains=false;lastTrainUpdate=now;
  }
  if (selectedStation && Math.floor(minute*6)!==lastSelectionMinute) { updateDepartures();lastSelectionMinute=Math.floor(minute*6); }
}
function updateLabels({project,zoom,mobile,metrics,changed,north,follow}) {
  window.atlasMetrics=metrics;
  if (metrics.ready && !stage.dataset.ready) { get('loading').hidden=true;stage.dataset.ready='true'; }
  const journeyStops=currentRoute?[currentRoute.from,...currentRoute.legs.map(leg=>leg.to)].filter(Boolean):[];
  const ids=new Set((follow?journeyStops.slice(1,3):[selectedStation,currentRoute?.from,currentRoute?.to,...preferredLabels,...(zoom>1.55 ? Object.keys(city.stations) : [])]).filter(Boolean));
  for (const button of stationLabels.values()) button.hidden=true;
  const names=new Set(),placed=[];
  const viewportWidth=stage.clientWidth;
  let visible=0;
  for (const id of ids) {
    const station=city.stations[id];if (!station) continue;
    const [x,y]=project(station.position[0],Math.max(.02,station.position[2]+.025),station.position[1]);
    const on=x>-30&&x<stage.clientWidth+30&&y>(touchScreen?62:23)&&y<stage.clientHeight-94;if (!on) continue;
    if(names.has(station.th))continue;
    let button=stationLabels.get(id);
    if (!button) { button=document.createElement('button');button.className='map-label';button.type='button';button.dataset.station=id;const caption=document.createElement('span');caption.textContent=station.th;button.append(caption);button.addEventListener('click',()=>selectStation(station));stationLabels.set(id,button);labels.append(button); }
    button.hidden=false;
    const halfWidth=button.offsetWidth/2;
    if(x-halfWidth<5||x+halfWidth>viewportWidth-5||placed.some(other=>Math.abs(other.x-x)<other.halfWidth+halfWidth+4&&Math.abs(other.y-y)<(touchScreen?44:23))){
      button.hidden=true;continue;
    }
    names.add(station.th);placed.push({x,y,halfWidth});
    button.classList.toggle('active',selectedStation===id);button.style.setProperty('--position',`translate(${x}px,${y}px) translate(-50%,-100%)`);visible++;
  }
  if (metrics) { metrics.labels=visible;metrics.north=north;metrics.follow=follow;window.atlasMetrics=metrics; }
}
function updateLegend() {}
function stationText(field) { return stationsByField[field] ? city.stations[stationsByField[field]].th : field==='origin'?'สยาม':'ที่ไหนดี'; }
function syncJourney() {
  get('origin-link').textContent=stationText('origin');get('destination-link').textContent=stationText('destination');
  if (document.activeElement!==get('origin')) get('origin').value=stationText('origin');
  if (document.activeElement!==get('destination')) get('destination').value=stationsByField.destination?stationText('destination'):'';
}
function setStation(field,id) {
  stationsByField[field]=id && city.stations[id] ? id : null;syncJourney();
}
function openPicker(field,reset=false) {
  const input=get(field), list=get(`${field}-options`), fields=input.closest('.station-fields');fields.dataset.picker=field;fields.style.opacity='1';fields.style.pointerEvents='auto';
  if (reset) input.value='';
  input.focus();const query=input.value.trim().toLowerCase();const all=Object.values(city.stations);
  const matches=all.filter(station=>`${station.th} ${station.en} ${station.code}`.toLowerCase().includes(query)).slice(0,30);
  list.innerHTML=matches.length?matches.map((station,index)=>`<button type="button" role="option" aria-selected="false" class="option" data-index="${index}"><span><b>${escape(station.th)}</b><small>${escape(station.en)}</small></span><span class="station-code">${escape(station.code)}</span></button>`).join(''):'<div class="option">ไม่พบสถานีในขอบเขตโมเดล</div>';
  list.hidden=false;input.setAttribute('aria-expanded','true');
  const select=index=>{ const station=matches[index];if (!station) return;setStation(field,station.id);input.value=station.th;closePicker(field);if (field==='destination') calculateRoute(); };
  [...list.querySelectorAll('[data-index]')].forEach(node=>node.addEventListener('click',()=>select(Number(node.dataset.index))));
  input.oninput=()=>{stationsByField[field]=null;openPicker(field);};
  input.onkeydown=event=>{if(event.key==='Escape') closePicker(field);if(event.key==='Enter'){const node=list.querySelector('[data-index]');if(node){event.preventDefault();select(Number(node.dataset.index));}}};
  dismissPickers[field]=()=>closePicker(field);
}
function closePicker(field) { const input=get(field),list=get(`${field}-options`),fields=input.closest('.station-fields');list.hidden=true;input.setAttribute('aria-expanded','false');fields.removeAttribute('data-picker');fields.style.opacity='0';fields.style.pointerEvents='none'; }
function setupPicker(field) { get(`${field}-link`).onclick=()=>openPicker(field,true);get(field).addEventListener('blur',()=>setTimeout(()=>closePicker(field),150)); }
function displayRoute(route) {
  currentRoute=route;scene?.route(route);const result=get('route-result');result.hidden=!route;
  if (!route) { result.replaceChildren();return; }
  const details=route.legs.map(leg=>{const origin=city.stations[leg.from],destination=city.stations[leg.to];if(!leg.line)return `<li>เปลี่ยนสายที่ <b>${escape(origin.th)}</b>${origin.th!==destination.th?` → ${escape(destination.th)}`:''} · เดิน ${leg.walk} นาที</li>`;const line=city.lines.find(item=>item.id===leg.line);return `<li style="--line:${line.color}"><b>${escape(line.th)}</b> · ${escape(destination.th)} <span>(${clock(leg.departure)}–${clock(leg.arrival)})</span></li>`;}).join('');
  result.innerHTML=`<p class="route-summary"><strong>${route.displayedMinutes}</strong> นาที · ${route.stops} สถานี · เปลี่ยน ${route.transfers.length} ครั้ง</p><ol class="route-details">${details}</ol><div class="route-actions"><button id="ride">นั่งไปด้วย</button><button id="share-route">แชร์เส้นทาง</button></div>`;
  get('ride').disabled=!scene||!route.legs.some(leg=>leg.line);get('ride').onclick=startRide;get('share-route').onclick=async()=>{try{await navigator.clipboard.writeText(urlForState().href);get('route-message').textContent='คัดลอกลิงก์แล้ว';}catch{const field=document.createElement('input');field.className='share-url';field.readOnly=true;field.value=urlForState().href;result.append(field);field.focus();field.select();}};
}
function calculateRoute(updateUrl=true) {
  if (ride) endRide();const from=stationsByField.origin,to=stationsByField.destination;let message='',result=null;routePending=Boolean(from&&to&&from!==to);
  if(!from||!to) message=from?'เลือกปลายทางจากรายชื่อ':'เลือกสถานีต้นทางและปลายทางจากรายชื่อ';else if(from===to)message='ต้นทางและปลายทางต้องเป็นคนละสถานี';else{result=findRoute(city,from,to,minute);if(!result)message='ไม่พบขบวนที่เดินทางได้ในเวลานี้ ลองเปลี่ยนเวลา';}
  get('route-message').textContent=message;displayRoute(result);if(updateUrl)store();
}
function updateDepartures() {
  if (!selectedStation) return;const station=city.stations[selectedStation], departures=departuresAt(city,selectedStation,minute);const detail=get('selection');detail.hidden=false;detail.innerHTML=`<h2>${escape(station.th)}</h2><p>${escape(station.en)} · ${escape(lineNames[station.line]||station.line)}</p><ul>${departures.slice(0,2).map(departure=>`<li>ไป ${escape(departure.target)} · ${departure.wait===null?'หมดบริการ':`อีก ${Math.ceil(departure.wait)} นาที`}</li>`).join('')}</ul>`;
}
function selectStation(station) { selectedStation=station.id;updateDepartures();scene?.select(station); }
function selectBuilding(building) { const detail=get('selection');detail.hidden=false;detail.innerHTML=`<h2>อาคาร</h2><p>สูง ${building.metres} เมตร · ${building.source===1?'จากข้อมูลจริง':'ค่าประมาณจากผัง'}</p>`; }
function setRideMode(active){
  stage.classList.toggle('riding',active);
  get('stop-ride').hidden=get('ride-status').hidden=!active;
  get('clock').disabled=get('time').disabled=active;
}
function startRide(){
  if(!currentRoute||!scene||ride)return;
  const legs=currentRoute.legs.filter(leg=>leg.line);
  if(!legs.length)return;
  ride={legs,index:0,offset:0,last:performance.now()};
  setRideMode(true);stage.focus({preventScroll:true});
  ride.frame=requestAnimationFrame(animateRide);
}
function animateRide(now){
  const leg=ride.legs[ride.index],line=city.lines.find(candidate=>candidate.id===leg.line);
  ride.offset+=Math.max(0,Math.min(100,now-ride.last))/1200;
  ride.last=now;
  const at=Math.min(leg.arrival,leg.departure+ride.offset);
  const train=trainAt(line,leg.service,leg.start,at);
  scene.track(train);scene.trains(trainsAt(city,at),train);
  showTime(at);
  const next=leg.service.order.find(index=>line.stops[index].station && leg.start+leg.service.times[index][0]>at);
  if(next!==undefined){
    const station=city.stations[line.stops[next].station];
    const status=`สถานีถัดไป ${station.th} · ถึง ${clock(leg.start+leg.service.times[next][0])}`;
    if(get('ride-status').textContent!==status)get('ride-status').textContent=status;
  }
  if(at===leg.arrival){
    ride.offset=0;ride.index++;
    if(ride.index===ride.legs.length){endRide();return;}
  }
  ride.frame=requestAnimationFrame(animateRide);
}
function endRide(){
  cancelAnimationFrame(ride.frame);ride=null;setRideMode(false);
  scene.reset();needsTrains=true;tick(true);
}
function controls() {
  const hint=document.querySelector('.brand-hint');
  const touch=touchScreen;
  hint.textContent=touch?'สองนิ้วเพื่อซูม · ลากเพื่อหมุน':'ล้อเพื่อซูม · ลากเพื่อหมุน';
  const dismissHint=()=>stage.classList.add('explored');
  let moved=false,panning=false;
  const touches=new Map();
  stage.addEventListener('pointerdown',event=>{
    if(ride||event.target.closest('button,input,.options'))return;
    moved=touches.size>0;
    panning=event.button===2||event.shiftKey;
    touches.set(event.pointerId,[event.clientX,event.clientY]);
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove',event=>{
    const last=touches.get(event.pointerId);
    if(!last||ride)return;
    const x=event.clientX,y=event.clientY,dx=x-last[0],dy=y-last[1];
    if(!moved&&Math.abs(dx)+Math.abs(dy)<=2)return;
    moved=true;dismissHint();touches.set(event.pointerId,[x,y]);
    if(touches.size===2){
      const [otherX,otherY]=[...touches.entries()].find(([id])=>id!==event.pointerId)[1];
      const before=Math.hypot(last[0]-otherX,last[1]-otherY);
      const after=Math.hypot(x-otherX,y-otherY);
      scene?.pan(dx/2,dy/2,(x+otherX)/2,(y+otherY)/2,before&&after?after/before:1);
    }else if(touches.size===1){
      if(panning||event.shiftKey)scene?.pan(dx,dy,x,y);
      else scene?.rotate(dx,dy);
    }
  });
  function release(event){if(!touches.delete(event.pointerId))return;if(ride||panning||event.type==='pointercancel'||moved||touches.size)return;const result=scene?.pick(event.clientX,event.clientY);if(result?.station)selectStation(result.station);else if(result?.building)selectBuilding(result.building);}
  stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);stage.addEventListener('contextmenu',event=>event.preventDefault());stage.addEventListener('wheel',event=>{if(ride||event.target.closest('.options'))return;event.preventDefault();dismissHint();scene?.moveScale(Math.exp(-event.deltaY*.00125),event.clientX,event.clientY);},{passive:false});
  stage.addEventListener('keydown',event=>{if(event.target!==stage)return;if(ride){if(event.key==='Escape')endRide();return;}const motion={ArrowLeft:[-28,0],ArrowRight:[28,0],ArrowUp:[0,-23],ArrowDown:[0,23]}[event.key];if(motion||['+','=','-'].includes(event.key))dismissHint();if(motion){event.preventDefault();scene?.rotate(...motion);}if(event.key==='+'||event.key==='=')scene?.moveScale(1.3);if(event.key==='-')scene?.moveScale(1/1.3);});
  get('clock').onclick=toggleSpeed;get('time').oninput=()=>setTime(Number(get('time').value));get('stop-ride').onclick=endRide;
}

try {
  const response=await fetch('./city.json');if(!response.ok)throw new Error(`City data: ${response.status}`);city=prepare(await response.json());
  setStation('origin',sharedState.get('from')||'suk:CEN');setStation('destination',sharedState.get('to'));setupPicker('origin');setupPicker('destination');get('journey').onsubmit=event=>{event.preventDefault();calculateRoute();};controls();
  try{scene=await createScene(get('city-view'),city,updateLabels,()=>{get('loading').hidden=true;});}catch(error){console.error(error);get('loading').textContent='อุปกรณ์นี้ไม่สามารถเปิดโมเดล 3 มิติได้';}
  tick(true);
  if(stationsByField.origin&&stationsByField.destination)calculateRoute(false);document.fonts.ready.then(()=>scene?.refreshView());setInterval(()=>{if(!ride&&!document.hidden)tick();},250);
}catch(error){console.error(error);get('loading').textContent='โหลดข้อมูลไม่สำเร็จ กรุณาลองเปิดหน้านี้ใหม่';}
