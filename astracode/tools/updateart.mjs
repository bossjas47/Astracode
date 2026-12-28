// ถ่ายภาพการ์ดของหน้าต่างประกาศอัปเดต (public/updates-ui.js: TILE) เก็บเป็นไฟล์ให้แอปมือถือใช้: node tools/updateart.mjs [เวอร์ชัน]
// พื้นหลังโปร่ง (แอปใส่สีตามธีมเอง) · ภาพละสองภาษา · รันใหม่ทุกครั้งที่เปลี่ยน art ใน src/updates.js หรือหน้าตาการ์ด
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { UPDATES } from '../src/updates.js';
const { chromium } = createRequire(import.meta.url)('playwright'), pub = join(import.meta.dirname, '../public'), out = join(pub, 'img/up'), W = 612, H = 640;
mkdirSync(out, { recursive: true });
const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
for (const x of UPDATES.filter(u => u.art?.length && (!process.argv[2] || u.v === process.argv[2]))) for (const lang of ['th', 'en']) {
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2.5, reducedMotion: 'reduce' });
  await p.addInitScript(l => { localStorage.lang = l; localStorage.theme = 'light'; localStorage.kyberWhatsNew = 'v1'; localStorage.onb = '1'; }, lang);
  await p.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== 't.test') return r.abort(); if (u.pathname.startsWith('/api/')) return r.fulfill({ status: 401, contentType: 'application/json', body: '{}' }); const f = join(pub, u.pathname), hit = [f, f + '.html'].find(q => existsSync(q) && statSync(q).isFile()); return hit ? r.fulfill({ path: hit }) : r.fulfill({ status: 404, body: '' }); });
  await p.goto('http://t.test/terms'); await p.waitForFunction('typeof V1 === "object" && typeof DOTS === "object"', null, { timeout: 8000 }); await p.addScriptTag({ url: '/updates-ui.js' }); await p.waitForFunction('window.UPDW', null, { timeout: 8000 });
  await p.evaluate(([u, w, h]) => { document.body.innerHTML = window.UPDW.art(u); document.documentElement.style.cssText = 'background:none!important'; document.body.style.cssText = 'margin:0;background:none!important'; const a = document.querySelector('.v-ua'); a.style.cssText = `background:none;width:${w}px;height:${h}px`; a.querySelectorAll('.v-uac').forEach((c, i) => { c.style.marginTop = [0, 46, 18][i] + 'px'; }); }, [x, W, H]);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  const png = (await p.screenshot({ omitBackground: true })).toString('base64');
  const webp = await p.evaluate(async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', .84).split(',')[1]; }, png);
  const f = join(out, `${x.v}-${lang}.webp`); writeFileSync(f, Buffer.from(webp, 'base64')); console.log(f.slice(pub.length), Math.round(readFileSync(f).length / 1024) + ' KB'); await p.close();
}
await b.close();
