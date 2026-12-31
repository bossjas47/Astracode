// /usage ใน Kyber CLI: ข้อมูลชุดเดียวกับหน้า /usage บนเว็บ (GET /v1/usage/summary ด้วย API key) แสดงเป็นหลอดตัวอักษร
const nf = n => n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(Math.round(n || 0));
const bar = (pct, w = 20) => { const f = Math.max(0, Math.min(1, (+pct || 0) / 100)) * w, full = Math.floor(f), part = ' ▏▎▍▌▋▊▉'[Math.round((f - full) * 8)] || ''; return ('█'.repeat(full) + (full < w ? part.trim() : '')).padEnd(w, '░'); };
const pad = (s, n) => { s = String(s); const w = [...s].filter(ch => !/[ัิ-ฺ็-๎]/.test(ch)).length; return s + ' '.repeat(Math.max(0, n - w)); }; // สระบน/ล่างภาษาไทยไม่กินช่อง
const left = t => { if (!t) return 'เริ่มนับเมื่อส่งข้อความแรก'; const ms = t - Date.now(); if (ms <= 0) return 'รีเซ็ตแล้ว'; const h = ms / 36e5; return h >= 48 ? `อีก ${Math.floor(h / 24)} วัน` : `อีก ${Math.floor(h)}ชม.${Math.floor(ms / 6e4) % 60}น.`; };

function formatUsage(d, c = {}) {
  const k = (fn, s) => (c[fn] || (x => x))(s), o = d.overview, q = d.quotas, rng = d.range === 'all' ? 'ทั้งหมด' : d.range + ' วัน', out = [];
  out.push(k('bold', `การใช้งาน · ${rng}`) + k('dim', '   (/usage 7 · /usage 30 · /usage all)'));
  out.push(`แชต/งาน ${k('bold', o.sessions)}  ข้อความ ${k('bold', o.messages.toLocaleString())}  Token ${k('bold', nf(o.tokens))}  Cache ${k('bold', o.cache_pct + '%')}  วันที่ใช้ ${k('bold', o.active_days)}${o.favorite ? `  ใช้บ่อย ${k('bold', o.favorite.name)}` : ''}`);
  out.push('', k('bold', 'ลิมิต'));
  const p = q.plan, rest = x => Math.max(0, Math.round(100 - (+x || 0))), col = r => r < 15 ? 'red' : r < 35 ? 'yellow' : 'blue';
  if (p) {
    // รอบที่แพลนนี้ใช้จริง สั้นไปยาว · แพลนเก่าไม่มีรอบสัปดาห์ (use7d)
    [p.use4h && ['4 ชม.', p.pct4h, p.reset4h], p.use7d && ['สัปดาห์', p.pct7d, p.reset7d], ['เดือน', p.pctMonth, p.resetMonth]].filter(Boolean)
      .forEach(([n, pct, at], i) => out.push(` ${pad(i ? '' : 'แพลน ' + p.name, 16)}${pad(n, 7)}${k(col(rest(pct)), bar(rest(pct)))}  เหลือ ${rest(pct)}% · ${left(at)}`));
  } else out.push(' ' + k('dim', 'ยังไม่มีแพลนที่เสียเงิน'));
  for (const x of q.packs) {
    const tok = x.tokens_total > 0, tot = tok ? x.tokens_total : x.amount, lf = tok ? x.tokens : x.left, r = tot > 0 ? lf / tot * 100 : 0;
    const used = Math.max(0, tot - lf), perDay = used / Math.max(1, (Date.now() - (x.created_at || Date.now())) / 864e5), lasts = perDay > 0 ? lf / perDay : Infinity, dl = Math.max(0, Math.ceil((x.expires_at - Date.now()) / 864e5));
    out.push(` ${pad(x.pack ? 'แพ็ก ' + x.pack : 'ยอดเฉพาะโมเดล', 23)}${k(col(r), bar(r))}  ${tok ? nf(lf) + '/' + nf(tot) : '฿' + lf + '/฿' + tot}${used > 0 && lasts < dl ? ' · ' + k('yellow', `พออีก ~${Math.max(1, Math.floor(lasts))} วัน`) : ` · หมดอายุอีก ${dl} วัน`}`);
  }
  out.push(` ${pad('เครดิต', 23)}฿${q.wallet.balance.toFixed(2)} · ใช้ไป 7 วัน ฿${q.wallet.spent7.toFixed(2)}`);
  const list = d.models.list;
  if (list.length) {
    out.push('', k('bold', 'โมเดล'));
    const top = list.slice(0, 3), restM = list.slice(3), w = Math.max(...top.map(m => [...m.name].length), 8);
    for (const m of top) out.push(` ${pad(m.name, w + 2)}${k('blue', bar(m.pct, 20))} ${String(m.pct).padStart(5)}%  ${k('dim', `${nf(m.tin)} in · ${nf(m.tout)} out · cache ${m.cache_pct}%`)}`);
    if (restM.length) out.push(` ${pad(`อื่นๆ (${restM.length})`, w + 2)}${k('blue', bar(restM.reduce((a, x) => a + x.pct, 0), 20))} ${String(Math.round(restM.reduce((a, x) => a + x.pct, 0) * 10) / 10).padStart(5)}%`);
  }
  if (q.status.length) out.push('', k('bold', 'สถานะ') + '  ' + q.status.map(s => `${s.name} ${s.state === 'ok' ? k('green', '✓') : s.state === 'partial' ? k('yellow', '! บางตัว') : k('red', '✕ ล่ม')}`).join('  '));
  return out.join('\n');
}
async function fetchUsage(site, key, range = '7') {
  const r = await fetch(`${site}/v1/usage/summary?range=${encodeURIComponent(range)}`, { headers: { authorization: 'Bearer ' + key } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || 'HTTP ' + r.status);
  return j;
}
module.exports = { formatUsage, fetchUsage, bar };
