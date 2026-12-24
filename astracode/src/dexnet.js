// ทางออกเน็ตของ OpenDex ไปยัง API ภายนอกที่ผู้ใช้นำเข้า: เฉพาะ https สาธารณะ · ตรวจ DNS ทุกครั้งว่าเป็น IP สาธารณะ · ไม่ตาม redirect
// มี service binding DEX_EGRESS = ส่งผ่านตัวนั้น (ตรวจซ้ำและล็อก IP ได้) · ไม่มี = fetch ของ Worker หลังตรวจ DNS (Worker เข้า IP ภายในไม่ได้อยู่แล้ว)
export const OWN_HOSTS = /(^|\.)(hypatir\.dev|astracode\.panderx\.xyz|kyber\.test|workers\.dev|pages\.dev|cloudflare\.com|cloudflare-dns\.com)$/i;
const LOCAL = /(^|\.)(localhost|local|internal|lan|intranet|home|corp|localdomain|arpa|test|invalid|example)$/i;

export function publicUrl(s) {
  let u; try { u = new URL(String(s || '').trim()); } catch { return null; }
  const h = u.hostname.toLowerCase().replace(/\.$/, '');
  if (u.protocol !== 'https:' || (u.port && u.port !== '443') || u.username || u.password || u.hash) return null;
  if (!h.includes('.') || /^[\d.]+$/.test(h) || h.startsWith('[') || /^\d+$/.test(h.split('.').pop()) || LOCAL.test(h) || OWN_HOSTS.test(h)) return null;
  if (/%2f|%5c|%2e%2e/i.test(u.pathname)) return null;
  return u;
}

// IP สาธารณะเท่านั้น (ไม่ใช่ loopback, private, link-local, metadata, CGNAT, multicast, reserved, IPv4-mapped)
export function globalIp(ip) {
  const s = String(ip || '').toLowerCase();
  const v4 = s.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (v4) {
    const [a, b] = [+v4[1], +v4[2]];
    if ([v4[1], v4[2], v4[3], v4[4]].some(x => +x > 255)) return false;
    return !(a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
      (a === 192 && b === 0) || (a === 192 && b === 88) || (a === 198 && (b === 18 || b === 19)) || (a === 198 && b === 51) || (a === 203 && b === 0) || a >= 224);
  }
  if (!s.includes(':')) return false;
  if (s === '::' || s === '::1' || /^::ffff:/.test(s) || /^::(\d|$)/.test(s) || /^f[cd]/.test(s) || /^fe[89ab]/.test(s) || /^ff/.test(s) || /^2001:db8/.test(s) || /^2001:0?:/.test(s) || /^64:ff9b/.test(s) || /^100::/.test(s)) return false;
  return /^[23][0-9a-f]{3}:/.test(s);
}

// ถาม DNS ผ่าน DoH (A และ AAAA) · ตาม CNAME ได้ไม่เกิน 5 ชั้น · ไม่มีคำตอบ หรือมี IP ไม่สาธารณะแม้ตัวเดียว = ไม่ผ่าน
export async function resolvePublic(host, opt = {}) {
  const q = opt.resolve || (async (name, type) => {
    const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error('dns');
    return ((await r.json()).Answer || []).map(a => ({ type: a.type === 5 ? 'CNAME' : a.type === 28 ? 'AAAA' : a.type === 1 ? 'A' : String(a.type), data: String(a.data || '').replace(/\.$/, '') }));
  });
  const ips = [];
  for (const type of ['A', 'AAAA']) {
    let name = host;
    for (let hop = 0; hop < 6; hop++) {
      const ans = await q(name, type), direct = ans.filter(a => a.type === type), cname = ans.find(a => a.type === 'CNAME');
      if (direct.length) { ips.push(...direct.map(a => a.data)); break; }
      if (!cname) break;
      if (hop === 5) throw new Error('Too many DNS aliases');
      name = cname.data.toLowerCase();
      if (LOCAL.test(name) || OWN_HOSTS.test(name)) throw new Error('The host points to a private name');
    }
  }
  if (!ips.length) throw new Error('The host has no public address');
  if (ips.some(ip => !globalIp(ip))) throw new Error('The host resolves to a private address');
  return ips;
}

// ส่งคำขอไป API ภายนอก · ไม่มีคุกกี้ · ไม่ตาม redirect · ตัดเวลาและขนาดคำตอบ (นับหลังคลายบีบอัด) · คืนเฉพาะ status, content-type และเนื้อหา
export async function publicFetch(env, url, init = {}, opt = {}) {
  const u = publicUrl(url); if (!u) throw new Error('Blocked address');
  await resolvePublic(u.hostname, opt);
  // ร้านจำลองของเดโม่ (demo-shop/) อยู่ใต้ route ของ Kyber เอง: เรียกจาก Worker นี้ต้องผ่าน service binding ไม่งั้น Cloudflare ตอบ 522
  const demo = u.hostname === 'bakery-api.panderx.xyz' && env?.DEMO_SHOP?.fetch ? (a, b) => env.DEMO_SHOP.fetch(new Request(a, b)) : null;
  const send = opt.fetch || demo || (env?.DEX_EGRESS?.fetch ? env.DEX_EGRESS.fetch.bind(env.DEX_EGRESS) : (a, b) => fetch(a, b));
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(new Error('timeout')), opt.timeoutMs || 10e3);
  try {
    const r = await send(u.href, { method: init.method || 'GET', headers: init.headers || {}, body: init.body, redirect: 'manual', signal: ac.signal });
    if (r.status >= 300 && r.status < 400) { await r.body?.cancel?.().catch(() => {}); throw Object.assign(new Error('The API answered with a redirect, which is not followed'), { location: r.headers.get('location') || '' }); }
    opt.onHeaders?.(r.headers);
    const max = opt.maxBytes || 256 * 1024, rd = r.body?.getReader?.(), parts = []; let n = 0, cut = false;
    if (rd) for (;;) {
      const { done, value } = await rd.read(); if (done) break;
      n += value.length; if (n > max) { cut = true; await rd.cancel().catch(() => {}); break; }
      parts.push(value);
    }
    const all = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
    return { status: r.status, type: (r.headers.get('content-type') || '').split(';')[0].trim(), text: new TextDecoder().decode(all), cut };
  } finally { clearTimeout(timer); }
}
