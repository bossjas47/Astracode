// GET /v1/agent/prompts: ข้อความระบบของ Agent ที่แก้จากหลังบ้าน ส่งให้แอปคอม โปรแกรมในเทอร์มินัล และเครื่องคลาวด์ (ฝั่งรับ: desktop/promptsync.js)
// ตารางเดิม (layers.js) มากับโปรแกรมแล้ว จึงส่งเฉพาะชิ้นที่ถูกแก้และใช้ในที่ "agent" · ชิ้นล็อกไม่มีทางถูกแก้ · ฉบับของสาย Uncen ส่งเมื่อเปิดสวิตช์แล้วเท่านั้น
import { sha } from './core.js';
import { pieceOf } from './layers.js';
import { loadPrompts } from './promptstore.js';

export async function agentPrompts(req, env, out) {
  const P = await loadPrompts(env), edits = {};
  for (const [key, e] of Object.entries(P.edits)) {
    const own = key.endsWith('@uncen'), p = pieceOf(own ? key.slice(0, -6) : key);
    if (p && !p.lock && p.at.includes('agent') && (!own || P.uncen)) edits[key] = e.off ? { off: 1 } : { text: e.text };
  }
  const d = { v: 1, uncen: P.uncen, edits }, etag = `"${(await sha(JSON.stringify(d))).slice(0, 24)}"`;
  // Cloudflare บีบอัดคำตอบแล้วเติม W/ หน้า etag: เทียบโดยไม่สน W/
  if ((req.headers.get('if-none-match') || '').replace(/^W\//, '') === etag) return new Response(null, { status: 304, headers: { etag } });
  return out(d, 200, { etag, 'cache-control': 'private, no-cache' });
}
