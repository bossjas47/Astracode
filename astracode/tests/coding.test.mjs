// หน้า /coding ต้องบอกคำสั่งและข้อความเดียวกับสคริปต์ตั้งค่าจริง และทุกหน้าต้องไม่สัญญาว่าใช้ฟรี
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { INSTALL, setupPlan } from '../src/setup.js';
const read = f => fs.readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
const w = { PAGES: {} }; vm.runInNewContext(read('coding.js') + ';globalThis.CODING = CODING', w); const { TOOLS, said, slug, JOB, job } = w.CODING;

test('coding page: install commands and the lines in the sample terminal are the ones our setup script really prints', () => {
  const cli = Object.keys(TOOLS).filter(t => TOOLS[t].cli); assert.deepEqual(cli, Object.keys(INSTALL), 'every tool the setup command knows is on the page');
  for (const tool of cli) {
    const { bin, unix, win } = INSTALL[tool]; assert.deepEqual({ bin: TOOLS[tool].bin, unix: TOOLS[tool].unix, win: TOOLS[tool].win }, { bin, unix, win }, tool); assert.match(TOOLS[tool].doc, /^https:\/\//);
    for (const lang of ['th', 'en']) {
      const p = setupPlan({ tool, lang, site: 'https://s.test', key: 'k', model: 'claude-sonnet-5.5', models: ['claude-sonnet-5.5', 'claude-opus-5.5'] });
      assert.deepEqual([...said(tool, 'claude-sonnet-5.5', 'claude-opus-5.5', lang === 'th')], [p.ok, p.f + ['~', ...p.def, ...p.sub].join('/'), p.tips[0], p.tips[1]], `${tool} ${lang}`);
    }
  }
  for (const t of ['Cline', 'Cursor']) { const v = TOOLS[t].fields('https://s.test/v1', 'KEY', 'claude-sonnet-5.5').map(x => x[1]); for (const x of ['https://s.test/v1', 'KEY', 'claude-sonnet-5.5']) assert.ok(v.includes(x), t + ' needs ' + x); }
});
test('coding page: model names become the names the API takes, and the sample job counts cached reading at the cache price', async () => {
  const { modelSlug } = await import('../src/core.js').then(m => m.modelSlug ? m : import('../src/api.js')).catch(() => ({})); // มีฟังก์ชันกลางก็เทียบ ไม่มีก็ตรวจตามกติกา
  for (const n of ['Claude Sonnet 5.5', 'ChatGPT 6.2 Sol', 'DeepSeek 4.1 Flash 1214', 'Gemini 3.8 Flash']) { const s = slug(n); assert.match(s, /^[a-z0-9.]+(-[a-z0-9.]+)*$/); if (modelSlug) assert.equal(s, modelSlug(n)); }
  assert.equal(job({ in: 10, cache: 1, out: 100 }), (JOB.fresh * 10 + JOB.cached * 1 + JOB.out * 100) / 1e6);
});
test('no page promises free use: signing up is free, using the AI is not', () => {
  const bad = /โควต้า?ฟรี|เริ่มใช้ฟรี|เริ่มฟรี|ใช้ฟรีได้เลย|ใช้ฟรีทุกเดือน|ลองฟรี|สมัครฟรี|ของแพลน Free|free quota|start (for )?free|try (it )?(for )?free|free allowance|free every month|times Free|Free plan limit|free trial/i, hits = [];
  for (const f of ['home.html', 'plans.html', 'pricing.html', 'coding.html', 'developers.html', 'login.html', 'app.js', 'shop.js', 'v1.js', 'v1pages.js', 'coding.js', 'pages.js', 'chat.js', 'account.js']) read(f).split('\n').forEach((l, i) => { const m = l.match(bad); if (m && !/Kyber Cut|ทดลองฟรี 7 วัน/.test(l)) hits.push(`${f}:${i + 1} ${l.slice(Math.max(0, m.index - 40), m.index + 60)}`); });
  assert.deepEqual(hits, []);
});
