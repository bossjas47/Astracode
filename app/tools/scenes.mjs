// ภาพนิ่งของฉากหลังแชต 10 แบบ จากโค้ดวาดของเว็บเอง (astracode/public/bg.js) → assets/bg/*.jpg · แอปแสดงภาพนิ่ง ไม่วาดสด (ประหยัดแบต)
// node tools/scenes.mjs · รันใหม่เมื่อ bg.js เปลี่ยนวิธีวาด
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';

const { chromium } = createRequire('/')('playwright'), out = new URL('../assets/bg/', import.meta.url), code = readFileSync(new URL('../../astracode/public/bg.js', import.meta.url), 'utf8');
const ids = [...code.matchAll(/(\w+): \['(preset|3d)', '/g)].map(m => [m[1], m[2]]);
mkdirSync(out, { recursive: true });
const srv = createServer((q, s) => { s.setHeader('content-type', q.url === '/bg.js' ? 'text/javascript' : 'text/html'); s.end(q.url === '/bg.js' ? code : '<!doctype html><body style="margin:0;background:#000"><script src="/bg.js"></script>'); }).listen(0);
const b = await chromium.launch(), at = `http://localhost:${srv.address().port}/chat`;
await Promise.all(ids.map(async ([id, kind]) => {
  const p = await (await b.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 1.5, reducedMotion: 'reduce' })).newPage();
  await p.addInitScript(g => { localStorage.setItem('kbg', JSON.stringify(g)); }, { kind, id, dim: 0, blur: 0 });
  await p.goto(at); await p.evaluate(g => window.kbg?.mount?.(g) ?? window.kbg?.set?.(g) ?? window.kbg?.(g), { kind, id, dim: 0, blur: 0 }).catch(() => {});
  await p.waitForSelector('#kbg canvas'); await p.waitForTimeout(2500);
  const f = new URL(id + '.jpg', out).pathname; await p.screenshot({ path: f, type: 'jpeg', quality: 72 }); console.log(id, Math.round(statSync(f).size / 1024) + ' KB');
}));
await b.close(); srv.close();
