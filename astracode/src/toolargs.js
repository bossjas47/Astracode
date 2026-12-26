// อ่านอาร์กิวเมนต์ที่โมเดลส่งมาให้เครื่องมือ · บางโมเดลเขียน JSON พลาดเล็กน้อยตอนส่งโค้ดยาว (ขึ้นบรรทัดจริงในข้อความ หรือใส่ \ หน้าตัวอักษรที่ไม่ต้องใส่): แก้ให้แล้วทำต่อ
// แก้ไม่ได้หรือขาดท้าย = ไม่เดา บอกโมเดลตรง ๆ ว่า JSON เสียตรงไหน (เดิมเครื่องมือได้ {} แล้วตอบว่า "html is empty" โมเดลจึงเขียนใหม่ทั้งหน้าโดยไม่รู้สาเหตุ)
export function toolArgs(raw) {
  const s = String(raw ?? '').trim(), obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null; if (!s) return { args: {} };
  try { return { args: obj(JSON.parse(s)) || {} }; } catch { /* ลองแก้ */ }
  try { const v = obj(JSON.parse(mend(s))); if (v) return { args: v, mended: true }; } catch { /* บอกโมเดล */ }
  let why = '', at = -1; try { JSON.parse(mend(s)); } catch (e) { why = String(e.message); at = +(/position (\d+)/.exec(why)?.[1] ?? -1); }
  const cut = /unterminated|unexpected end/i.test(why);
  return { args: {}, bad: `Error: the arguments of this call are not valid JSON${cut ? ' (they stop before the end)' : at >= 0 ? `, near: ${JSON.stringify(mend(s).slice(Math.max(0, at - 40), at + 20))}` : ''}. Nothing was done. Send the call again${cut ? ' with less in it, for example fewer or shorter edits' : ': inside a string write " as \\" and a line break as \\n'}.` };
}
function mend(s) {
  let out = '', str = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (!str) { if (c === '"') str = true; if (c === ',' && /^\s*[}\]]/.test(s.slice(i + 1, i + 40))) continue; out += c; continue; }
    if (c === '\\') { const n = s[i + 1]; if (n && '"\\/bfnrt'.includes(n) || n === 'u' && /^[\da-f]{4}$/i.test(s.slice(i + 2, i + 6))) { out += c + n; i++; } else if (n === "'" || n === '`' || n === '$') { out += n; i++; } else out += '\\\\'; continue; }
    if (c === '"') { str = false; out += c; continue; }
    out += c === '\n' ? '\\n' : c === '\r' ? '\\r' : c === '\t' ? '\\t' : c < ' ' ? ' ' : c;
  }
  return out;
}
