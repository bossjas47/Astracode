// ทดสอบโมเดลก่อนเปิดให้ลูกค้าใช้ (หลังบ้าน → โมเดล → ทดสอบ): ใช้ได้แม้โมเดลยังปิดอยู่ · ส่งคำขอเล็ก ๆ 4 แบบผ่านเส้นทางจริง
// ข้อความธรรมดา · ภาษาไทย · เรียกเครื่องมือ · โหมดคิด (ถ้าโมเดลรองรับ) · ต้นทุนบันทึกเป็นงานระบบ (ไม่หักลิมิตใคร)
import { callModel, logUsage } from './ai.js';

const TOOL = { type: 'function', function: { name: 'get_weather', description: 'Get the current weather for a city', parameters: { type: 'object', properties: { city: { type: 'string' } }, required: ['city'] } } };
export const CHECKS = [
  { name: 'ข้อความธรรมดา', msgs: [{ role: 'user', content: 'Reply with exactly the word OK and nothing else.' }], pass: r => /\bOK\b/i.test(r.text) },
  { name: 'ภาษาไทย', msgs: [{ role: 'user', content: 'ตอบเป็นตัวเลขอย่างเดียว: 17 + 25 เท่ากับเท่าไร' }], pass: r => /42/.test(r.text) },
  { name: 'เรียกเครื่องมือ', msgs: [{ role: 'user', content: 'What is the weather in Bangkok right now? Use the tool.' }], tools: [TOOL], pass: r => r.calls.some(c => c.name === 'get_weather' && /bangkok/i.test(c.args)) },
  { name: 'โหมดคิด', effort: 'on', when: m => m.effort && m.effort !== 'none', msgs: [{ role: 'user', content: 'A bat and a ball cost 1.10 in total. The bat costs 1.00 more than the ball. How much is the ball? Answer with the number only.' }], pass: r => /0?\.05|5 ?(cents|สตางค์)/i.test(r.text) },
];

export async function testModel(env, m, uid, { timeout = 90e3 } = {}) {
  const out = []; let cost = 0;
  for (const c of CHECKS) {
    if (c.when && !c.when(m)) continue;
    const t0 = Date.now(), r = { text: '', calls: [], th: 0 }, calls = new Map(); let usage = null, err = null;
    try {
      for await (const e of callModel(env, m, c.msgs, { system: '', tools: c.tools, effort: c.effort || null, maxTokens: c.effort ? 2000 : 300, signal: AbortSignal.timeout(timeout) })) {
        if (e.back) r.text = ''; if (e.t) r.text += e.t; if (e.th) r.th += e.th.length; if (e.usage) usage = e.usage;
        for (const d of e.tc || []) { const k = d.index ?? 0, x = calls.get(k) || { name: '', args: '' }; if (d.function?.name) x.name += d.function.name; if (d.function?.arguments) x.args += d.function.arguments; calls.set(k, x); }
        if (e.tc_start) calls.set('a' + e.tc_start.index, { name: e.tc_start.name, args: '' });
        if (e.tc_delta) { const x = calls.get('a' + e.tc_delta.index); if (x) x.args += e.tc_delta.args; }
      }
    } catch (x) { err = String(x.message || x).slice(0, 300); }
    r.calls = [...calls.values()];
    if (usage) { cost += (usage.fresh * (m.cost_in || 0) + (usage.read || 0) * (m.cost_cache || 0) + (usage.write || 0) * (m.cost_cache_write || 0) + usage.out * (m.cost_out || 0)) / 1e6; if (uid) await logUsage(env, uid, m, usage, { units: false, src: 'system' }).catch(() => {}); }
    out.push({ name: c.name, ok: !err && c.pass(r), ms: Date.now() - t0, err, out: (r.text || r.calls.map(x => `${x.name}(${x.args})`).join(' ')).slice(0, 160), think: r.th || 0 });
  }
  return { id: m.id, name: m.name, ok: out.every(x => x.ok), checks: out, cost: Math.round(cost * 1e4) / 1e4, at: Date.now() };
}

// รันจากรอบ cron: แอดมิน (หรือ workflow) ตั้ง settings.model_probe = "83,77" ไว้ → ทดสอบแล้วเก็บผลใน settings.model_probe_result แล้วลบคิว
export async function probeQueued(env) {
  const q = await env.DB.prepare("SELECT value FROM settings WHERE key='model_probe'").first().catch(() => null);
  if (!q?.value) return null;
  await env.DB.prepare("DELETE FROM settings WHERE key='model_probe'").run();
  const ids = String(q.value).split(',').map(Number).filter(Boolean).slice(0, 5);
  const adm = await env.DB.prepare("SELECT id FROM users WHERE role='admin' ORDER BY id LIMIT 1").first().catch(() => null);
  const res = [];
  for (const id of ids) { const m = await env.DB.prepare('SELECT * FROM models WHERE id=?').bind(id).first(); if (m) res.push(await testModel(env, m, adm?.id || null).catch(x => ({ id, ok: false, err: String(x.message || x) }))); }
  await env.DB.prepare("INSERT OR REPLACE INTO settings (key,value) VALUES ('model_probe_result',?)").bind(JSON.stringify(res)).run();
  return res;
}
