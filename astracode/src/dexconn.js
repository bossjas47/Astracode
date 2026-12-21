import { publicFetch, publicUrl } from './dexnet.js';
import { looksSecret } from './dexvault.js';

// URL ที่เก็บในบัญชีต้องไม่มีคีย์ ให้ใช้ช่อง token แยก
export function connectionAddress(url, name, token) {
  const u = publicUrl(url);
  if (!u) return false;
  const text = [name, decodeURIComponent(u.pathname), ...u.searchParams.values()].join(' ');
  return !looksSecret(text).length && ![...u.searchParams.keys()].some(k => /key|token|secret|password|signature|^auth$|^sig$/i.test(k)) &&
    (!token || (!text.includes(token) && !url.includes(token)));
}

// ใช้ OAuth และ MCP ชุดเดิม แต่ตรวจ DNS ทุกคำขอ และส่งต่อเฉพาะหัวที่โปรโตคอลต้องใช้
export function connectorFetch(env) {
  return async (url, init) => {
    const headers = new Headers();
    const r = await publicFetch(env, url, init, { timeoutMs: 60000, maxBytes: 1024 * 1024, onHeaders(h) {
      for (const k of ['www-authenticate','mcp-session-id']) if (h.has(k)) headers.set(k, h.get(k));
    } });
    if (r.cut) throw new Error('Connector response too large');
    headers.set('content-type', r.type);
    // ไม่ส่งข้อมูลที่ปลายทางสะท้อนกลับไปในข้อความผิดพลาดหรือเครื่องมือ
    const token = init.headers?.authorization?.replace(/^Bearer /i, '');
    if (token && r.text.includes(token)) throw new Error('Unsafe connector response');
    return new Response(r.status >= 400 || r.status === 204 || r.status === 205 ? null : r.text, { status: r.status, headers });
  };
}
