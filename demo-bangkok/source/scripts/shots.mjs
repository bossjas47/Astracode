import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, rm } from 'node:fs/promises';
import { serve } from './server.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const server=await serve();
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const finalDirectory='shots/final';
const shotNames=new Set();

async function waitForAtlas(page) {
  await page.waitForFunction(()=>window.atlasMetrics?.ready && document.fonts.status==='loaded',null,{timeout:60000});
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
  assert.deepEqual(page.__errors,[]);
  return checks;
}

async function openPage(width,height,time) {
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',isMobile:width<600,hasTouch:width<600});
  page.setDefaultTimeout(20000);page.__errors=[];
  page.on('pageerror',error=>page.__errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error')page.__errors.push(message.text());});
  page.on('request',request=>{if(new URL(request.url()).origin!==server.url)page.__errors.push(`External request: ${request.url()}`);});
  await page.goto(`${server.url}/?t=${time}&still=1`);await waitForAtlas(page);return page;
}
async function capture(page,name) {
  await waitForAtlas(page);await page.screenshot({path:`${finalDirectory}/${name}.png`});shotNames.add(name);console.log(name,await page.evaluate(()=>window.atlasMetrics));
}
async function zoomAt(page,x,y,steps=5) {
  await page.mouse.move(x,y);await page.mouse.wheel(0,-steps*420);await page.waitForTimeout(250);await waitForAtlas(page);
}
async function chooseDestination(page,name) {
  await page.locator('#destination-link').click();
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
  const mobileNight=await openPage(405,720,1200);await capture(mobileNight,'mobile-2000');await mobileNight.close();

  const siamDay=await openPage(1440,900,960);await zoomAt(siamDay,675,470,5);await capture(siamDay,'zoom-siam-1600');await siamDay.close();
  const siamNight=await openPage(1440,900,1200);await zoomAt(siamNight,675,470,5);await capture(siamNight,'zoom-siam-2000');await siamNight.close();
  const river=await openPage(1440,900,960);await zoomAt(river,355,370,4);await capture(river,'zoom-river-bend');await river.close();

  const station=await openPage(1440,900,960);await station.locator('.map-label', {hasText:'สยาม'}).first().click();await pageWait(station,()=>!document.querySelector('#selection').hidden);await capture(station,'station-siam');await station.close();

  const route=await openPage(1440,900,960);
  await chooseDestination(route,'บางซื่อ');
  await route.locator('#journey').evaluate(form=>form.requestSubmit());await route.waitForSelector('.route-summary');
  assert.match(await route.locator('.route-summary').innerText(),/นาที/);await capture(route,'route-siam-bang-sue');await route.close();

  const ride=await openPage(1440,900,960);
  await chooseDestination(ride,'บางซื่อ');await ride.locator('#ride').click();await ride.waitForFunction(()=>window.atlasMetrics?.follow);await capture(ride,'ride-along');await ride.locator('#stop-ride').click();await ride.waitForFunction(()=>document.querySelector('#stop-ride').hidden);await ride.close();

  const mobileJourney=await openPage(405,720,960);
  await chooseDestination(mobileJourney,'ทองหล่อ');
  assert.equal(await mobileJourney.locator('#destination-link').textContent(),'ทองหล่อ');
  await mobileJourney.locator('#journey').evaluate(form=>form.requestSubmit());
  await mobileJourney.waitForSelector('.route-summary');
  await mobileJourney.locator('#ride').click();
  await mobileJourney.waitForFunction(()=>window.atlasMetrics?.follow);
  await mobileJourney.locator('#stop-ride').click();
  await mobileJourney.waitForFunction(()=>document.querySelector('#stop-ride').hidden);
  await dragTime(mobileJourney,1200);
  assert.equal(await mobileJourney.locator('#time-mode').textContent(),'ตั้งเอง');
  await mobileJourney.close();

  assert.equal(shotNames.size,10);
  console.log(`Captured ${shotNames.size} final shots in ${finalDirectory}`);
} finally { await browser.close();await server.close(); }

async function pageWait(page,condition) { await page.waitForFunction(condition); }
