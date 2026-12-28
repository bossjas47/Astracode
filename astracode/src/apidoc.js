// เครื่องมือ api_docs บนเว็บ: อ่านเส้นทางจากโค้ด เรียกทุกเส้นในกล่องปิดของ try_api (ฐานข้อมูลใช้ครั้งเดียว) แล้วเขียนคู่มือกับ OpenAPI จากคำตอบจริง · ส่วนกลางอยู่ใน apidocs.js
import { reqsOf } from './apikit.js';
import { callAll, docsText, planOf, routesOf, writeDocs } from './apidocs.js';
import { openBox } from './tryapi.js';

export async function apiDocs(a, ctx) {
  const no = result => ({ ok: false, result, label: 'API manual' }), files = ctx.files; if (!files?.size) return no('Error: there are no project files here yet. Write the server first.');
  const only = String(a.only || '').trim(), routes = routesOf(files).filter(r => !only || r.path.startsWith('/' + only.replace(/^\/+/, ''))); if (!routes.length) return no(`Error: no route was found in the code${only ? ` under ${only}` : ''}. Routes are read from Express, Hono, Fastify, Koa, NestJS, Next.js, Workers, FastAPI, Flask, Django, Go and Laravel.`);
  const box = await openBox({ ...a, rows: a.rows ?? 5 }, ctx); if (box.why) return no(box.why); const plan = planOf(routes, files), own = reqsOf(a.requests); let r;
  try { r = await callAll(plan, box.send, { headers: a.headers && typeof a.headers === 'object' ? a.headers : {}, own, until: Date.now() + 45e3 }); } finally { await box.end(); } const first = r.out[0]?.a; if (r.out.every(x => x.a?.err && x.a.err === first?.err)) return no(`Error: ${first?.err || 'the server did not answer'}\n(${box.how()})${box.logs.length ? '\n\nOutput of the server:\n' + [...new Set(box.logs)].join('\n').slice(0, 2000) : ''}`);
  const d = writeDocs(routes, plan, r.out, { title: String(a.title || '').slice(0, 120), lang: a.lang === 'en' ? 'en' : a.lang === 'th' || /[ก-๙]/.test(String(a.title || '') + JSON.stringify(a.about || '')) ? 'th' : 'en', about: a.about && typeof a.about === 'object' ? a.about : {}, base: String(a.base_url || '').trim().replace(/\/+$/, '') || 'http://localhost:3000' }), at = String(a.save || 'docs/API.md').replace(/^\.?\/+/, '').replace(/\.\.\//g, '').replace(/(?:\.md)?$/i, '.md'), dir = at.includes('/') ? at.replace(/[^/]+$/, '') : '';
  const save = [{ path: at, text: d.md }, { path: dir + 'openapi.json', text: d.json }]; return { ok: true, result: docsText(routes, plan, d, { how: box.how(), logs: [...new Set(box.logs)].join('\n') }), label: `API manual: ${d.good} of ${routes.length} routes`, n: d.broken.length + d.gone.length, step: { of: routes.length, good: d.good }, save, md: d.md };
}
