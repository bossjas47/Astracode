// ใช้ร่วมกันหลายไฟล์ทดสอบ: หาชื่อผู้ให้บริการในข้อความจากค่าแฮช (ไม่เขียนชื่อจริงลงใน repo)
import { createHash } from 'node:crypto';
import { sha } from '../src/core.js';
const h = s => createHash('sha256').update(s).digest('hex').slice(0, 16);
const HIDDEN = new Set(['28466014ac0a5bb9', 'b7a2179016d2a754', '4979f36a721fba75', 'b95c6ae5285740d9', 'cc8a50aa9c4dbef3', '3843c33fc4638239', '69ca3e4d9f7ce281', '544a812c3ba705ed', 'b74b84742bb4d8c7', 'f0f1aa1dc080ebb5']);
const seen = new Map(), hit = w => { let v = seen.get(w); if (v === undefined) seen.set(w, v = w.length > 3 && w.length < 20 && HIDDEN.has(h(w))); return v; };
/** คำ (แยกตัวใหญ่ตัวเล็กและขีดล่าง) และคำที่อยู่ติดกันสองคำ ที่ตรงกับชื่อซึ่งต้องไม่เปิดเผย · คืนตำแหน่ง ไม่คืนชื่อ */
export const hiddenIn = text => {
  text = String(text);
  const out = []; let prev = '', end = -9;
  for (const m of text.matchAll(/[A-Z]?[a-z0-9]+|[A-Z]+(?![a-z])/g)) { const w = m[0].toLowerCase(); if (hit(w) || (m.index - end <= 1 && !/[|,]/.test(text[end]) && hit(prev + w))) out.push(m.index); prev = w; end = m.index + m[0].length; }
  return out;
};
export async function newKey(t, u) {
  const key = 'astra-' + Math.random().toString(36).slice(2).padEnd(30, 'k');
  t.DB.raw.prepare('INSERT INTO api_keys (user_id,name,key_hash,prefix,created_at) VALUES (?,?,?,?,?)').run(u.id, 'k', await sha(key), key.slice(0, 14), Date.now());
  return key;
}
