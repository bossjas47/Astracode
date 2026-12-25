import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createCanvas,loadImage } from '@napi-rs/canvas';
import { mkdir, rm } from 'node:fs/promises';
import { serve } from './server.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const virtualDisplay=process.platform==='linux' && existsSync('/usr/bin/xvfb-run');
if(virtualDisplay && !process.env.DISPLAY){
  execFileSync('xvfb-run',['-a','-s','-screen 0 1600x1100x24',process.execPath,process.argv[1]],{stdio:'inherit'});
  process.exit(0);
}
const server=await serve();
const browser=await chromium.launch(virtualDisplay?{
  headless:false,channel:'chromium',args:['--enable-gpu','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl']
}:{});
const finalDirectory='shots/final';
const shotNames=new Set();

async function waitForAtlas(page) {
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.waitForFunction(()=>window.atlasMetrics?.ready && document.fonts.status==='loaded',null,{timeout:120000});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const checks=await page.evaluate(()=>({
    ...window.atlasMetrics,
    overflow:document.documentElement.scrollWidth>innerWidth,
    night:document.documentElement.hasAttribute('data-night'),
    labels:document.querySelectorAll('.map-label:not([hidden])').length,
    credit:document.querySelector('.footer')?.getBoundingClientRect().bottom<=innerHeight,
  }));
  assert.equal(checks.overflow,false);
  assert.equal(checks.credit,true);
  assert.ok(checks.calls<=150,`draw calls ${checks.calls}`);
  if(await page.evaluate(()=>matchMedia('(pointer:coarse)').matches)){
    const small=await page.locator('button:visible,a:visible').evaluateAll(nodes=>nodes.filter(node=>node.offsetWidth<44||node.offsetHeight<44).map(node=>node.id||node.textContent));
    assert.deepEqual(small,[]);
  }
  assert.deepEqual(page.__errors,[]);
  return checks;
}

async function openPage(width,height,time,query='') {
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',isMobile:width<600,hasTouch:width<600});
  page.setDefaultTimeout(120000);page.__errors=[];
  page.on('pageerror',error=>page.__errors.push(error.message));
  page.on('console',message=>{if(['error','warning'].includes(message.type()))page.__errors.push(message.text());});
  page.on('request',request=>{if(new URL(request.url()).origin!==server.url)page.__errors.push(`External request: ${request.url()}`);});
  await page.goto(`${server.url}/?t=${time}&still=1${query}`);await waitForAtlas(page);return page;
}
async function capture(page,name) {
  await waitForAtlas(page);
  const names=await page.locator('.map-label:not([hidden])').allTextContents();
  assert.equal(new Set(names).size,names.length);
  await page.screenshot({path:`${finalDirectory}/${name}.png`});
  assert.deepEqual(page.__errors,[]);
  shotNames.add(name);console.log(name,await page.evaluate(()=>window.atlasMetrics));
}
async function checkContrast(page){
  const regions=await page.evaluate(()=>{
    const selectors=['.brand-hint','.station-detail h2','.station-detail p','.station-detail li','.journey-line','.route-summary strong','.route-details li','.route-actions button'];
    return [...document.querySelectorAll(selectors.join(','))].filter(node=>node.offsetWidth).map(node=>({
      rect:node.getBoundingClientRect().toJSON(),color:getComputedStyle(node).color.match(/\d+/g).map(Number)
    }));
  });
  const style=await page.addStyleTag({content:`canvas{visibility:hidden}.stage{background:white}.stage::after,.labels{display:none}
    .station-detail *,.route-panel *,.brand-hint{color:transparent!important;text-shadow:none!important;border-color:transparent!important}
    .station-detail li::before{visibility:hidden}`});
  const image=await loadImage(await page.screenshot());
  await style.evaluate(node=>node.remove());
  const context=createCanvas(image.width,image.height).getContext('2d');
  context.drawImage(image,0,0);
  const luminance=(red,green,blue)=>[red,green,blue].reduce((sum,value,index)=>sum+[.2126,.7152,.0722][index]*(value<=10?value/3294.6:((value/255+.055)/1.055)**2.4),0);
  let minimum=Infinity;
  for(const {rect,color} of regions){
    const {data}=context.getImageData(rect.x,rect.y,rect.width,rect.height);
    const foreground=luminance(...color);
    for(let index=0;index<data.length;index+=4){
      const background=luminance(data[index],data[index+1],data[index+2]);
      minimum=Math.min(minimum,(foreground+.05)/(background+.05));
    }
  }
  console.log('Minimum contrast on white:',minimum.toFixed(2));
  assert.ok(regions.length&&minimum>=4.5);
}
async function zoomAt(page,x,y,steps=5) {
  await page.mouse.move(x,y);await page.mouse.wheel(0,-steps*420);await page.waitForTimeout(250);await waitForAtlas(page);
}
async function chooseDestination(page,name) {
  await page.locator('#destination-link').click();
  assert.ok(await page.evaluate(()=>document.elementFromPoint(80,innerHeight-55).closest('.options')!==null));
  const input=page.locator('#destination');
  await assert.doesNotReject(input.fill(name));
  const option=page.locator('#destination-options .option', {hasText:name}).first();
  await option.waitFor();
  await option.click();
  await page.waitForFunction(expected=>document.querySelector('#destination-link').textContent.includes(expected),name);
}
async function dragTime(page,minute) {
  const ruler=page.locator('#time');
  const box=await ruler.boundingBox();
  assert.ok(box);
  const x=box.x+box.width*minute/1439;
  const y=box.y+box.height/2;
  await page.mouse.move(box.x+box.width*.5,y);
  await page.mouse.down();
  await page.mouse.move(x,y,{steps:8});
  await page.mouse.up();
  await page.waitForFunction(expected=>document.querySelector('#clock').textContent.startsWith(expected),minute===1200?'20:':'');
}

try {
  await rm(finalDirectory,{recursive:true,force:true});await mkdir(finalDirectory,{recursive:true});

  const desktopDay=await openPage(1440,900,960);await capture(desktopDay,'desktop-1600');await desktopDay.close();
  const desktopNight=await openPage(1440,900,1200);await capture(desktopNight,'desktop-2000');await desktopNight.close();
  const mobileDay=await openPage(405,720,960);await capture(mobileDay,'mobile-1600');await mobileDay.close();
  const narrow=await openPage(390,844,960);await capture(narrow,'mobile-390');await narrow.close();
  const mobileNight=await openPage(405,720,1200);await capture(mobileNight,'mobile-2000');await mobileNight.close();

  const siamDay=await openPage(1440,900,960);await zoomAt(siamDay,675,470,2.55);await capture(siamDay,'zoom-siam-1600');
  await zoomAt(siamDay,730,510,2);await capture(siamDay,'siam-track-detail');await siamDay.close();
  const siamNight=await openPage(1440,900,1200);await zoomAt(siamNight,675,470,2.55);await capture(siamNight,'zoom-siam-2000');await siamNight.close();
  const river=await openPage(1440,900,960);
  for(const button of ['right','left']){
    if(button==='left')await river.keyboard.down('Shift');
    await river.mouse.move(152,565);await river.mouse.down({button});
    await river.mouse.move(720,471);await river.mouse.up({button});
    if(button==='left')await river.keyboard.up('Shift');
  }
  await zoomAt(river,720,471,1);await capture(river,'zoom-river-bend');await river.close();

  const station=await openPage(1440,900,960);await station.locator('.map-label', {hasText:'สยาม'}).first().click();await pageWait(station,()=>!document.querySelector('#selection').hidden);await capture(station,'station-siam');await checkContrast(station);await station.close();

  const route=await openPage(1440,900,960);
  await chooseDestination(route,'บางซื่อ');
  await route.locator('#journey').evaluate(form=>form.requestSubmit());await route.waitForSelector('.route-summary');
  assert.match(await route.locator('.route-summary').innerText(),/นาที/);await capture(route,'route-siam-bang-sue');await checkContrast(route);await route.close();

  for(const time of [960,1200]){
  const ride=await openPage(1440,900,time,'&from=suk:CEN&to=blue:BL11');
  assert.ok(await ride.locator('.route-summary').isVisible());
  await ride.locator('#ride').click();await ride.waitForFunction(()=>window.atlasMetrics?.follow);
  assert.match(await ride.locator('#ride-status').innerText(),/สถานีถัดไป.*ถึง/);
  assert.notEqual(await ride.locator('#clock').textContent(),'16:00');
  await capture(ride,time===960?'ride-along':'ride-night');await ride.locator('#stop-ride').click();
  await ride.waitForFunction(()=>!window.atlasMetrics?.follow);assert.deepEqual(ride.__errors,[]);await ride.close();

  }
  const mobileJourney=await openPage(405,720,960);
  await chooseDestination(mobileJourney,'ทองหล่อ');
  assert.equal(await mobileJourney.locator('#destination-link').textContent(),'ทองหล่อ');
  await mobileJourney.locator('#journey').evaluate(form=>form.requestSubmit());
  await mobileJourney.waitForSelector('.route-summary');
  await checkContrast(mobileJourney);
  await mobileJourney.locator('#ride').click();
  await mobileJourney.waitForFunction(()=>window.atlasMetrics?.follow);
  await mobileJourney.locator('#stop-ride').click();
  await mobileJourney.waitForFunction(()=>document.querySelector('#stop-ride').hidden);
  await dragTime(mobileJourney,1200);
  assert.equal(await mobileJourney.locator('#time-mode').textContent(),'ตั้งเอง');
  assert.deepEqual(mobileJourney.__errors,[]);
  await mobileJourney.close();

  for(const [time,label] of [[1040,'1720'],[1050,'1730'],[1065,'1745'],[1085,'1805']]){
    const dusk=await openPage(1440,900,time);await capture(dusk,`dusk-${label}`);await dusk.close();
  }
  const cover=await openPage(1200,630,1083.32,'&cover=1');
  await cover.addStyleTag({content:`.stage>:not(canvas,.brand,.edge-shade),.brand-hint{display:none!important}
    .brand{font-size:66px;font-weight:600;top:32px;left:42px}.edge-shade{background:linear-gradient(#080c1399,transparent 39%)}`});
  await cover.evaluate(()=>document.fonts.ready);
  await cover.screenshot({path:'public/cover.jpg',type:'jpeg',quality:92});
  assert.deepEqual(cover.__errors,[]);await cover.close();
  assert.equal(shotNames.size,17);
  console.log(`Captured ${shotNames.size} final shots in ${finalDirectory}`);
} finally { await browser.close();await server.close(); }

async function pageWait(page,condition) { await page.waitForFunction(condition); }
