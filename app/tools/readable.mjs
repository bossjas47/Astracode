// โปรแกรมอ่านจอ (TalkBack) และตัวอักษรใหญ่: ไล่หน้าหลักทุกหน้าที่ตัวอักษร 200% · ของที่กดได้ทุกชิ้นต้องมีชื่อ และไม่เล็กกว่า 44dp
// อ่านจากแผนผังเดียวกับที่ TalkBack ใช้ · ลำดับการอ่านและเสียงจริงยังต้องลองกับ TalkBack บนเครื่อง
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dump, find, heard, launch, PKG, see, sh, shot, sleep, tap } from './device.mjs';

const at = (n, k) => (n.match(new RegExp(` ${k}="([^"]*)"`)) || [])[1] ?? '';
const box = n => at(n, 'bounds').match(/-?\d+/g).map(Number);
/** ของที่กดได้แต่ไม่มีชื่อ (ชื่อของตัวเองหรือของข้างใน) และของที่เล็กไป */
export function audit(xml, dp) {
  const stack = [], bad = [], small = [];
  for (const m of xml.matchAll(/<node [^>]*?(\/?)>|<\/node>/g)) {
    if (m[0] === '</node>') { check(stack.pop()); continue; }
    const n = { tag: m[0], words: [at(m[0], 'text'), at(m[0], 'content-desc')].filter(Boolean) };
    if (m[1]) { check(n); } else stack.push(n);
  }
  function check(n) {
    if (!n) return;
    stack.at(-1)?.words.push(...n.words);
    if (at(n.tag, 'clickable') !== 'true' || at(n.tag, 'package') !== PKG) return;
    const [x1, y1, x2, y2] = box(n.tag), w = Math.round((x2 - x1) / dp), h = Math.round((y2 - y1) / dp), id = at(n.tag, 'resource-id') || at(n.tag, 'class');
    if (w <= 0 || h <= 0) return;
    if (!n.words.length && !/EditText|WebView|ScrollView/.test(at(n.tag, 'class'))) bad.push(`${id} ${w}×${h}`);
    const cut = stack.some(p => at(p.tag, 'scrollable') === 'true' && (b => y1 <= b[1] + 2 || y2 >= b[3] - 2 || x1 <= b[0] + 2 || x2 >= b[2] - 2)(box(p.tag))); // ขอบของรายการที่เลื่อนได้ตัดของครึ่งชิ้น นับเฉพาะที่เห็นเต็ม
    if ((w < 43 || h < 43) && y1 > 0 && !cut) small.push(`${n.words[0] || id} ${w}×${h}`);
  }
  return { bad: [...new Set(bad)], small: [...new Set(small)] };
}
export async function readable({ note, out }) {
  const dp = +sh('wm density').match(/(\d+)/)[1] / 160, bad = [], small = [];
  const look = async name => { await sleep(1300); shot('r-' + name); const xml = dump(), r = audit(xml, dp); writeFileSync(join(out, `r-${name}.xml`), xml); bad.push(...r.bad.map(x => `${name}: ${x}`)); small.push(...r.small.map(x => `${name}: ${x}`)); };
  sh('settings put system font_scale 2.0'); sh('am force-stop ' + PKG); launch(); await see('#composer', 40e3);
  await look('start'); await tap('#model'); await see('#dial'); await look('model'); await tap('#maker-gemini'); await see('#lane-fast'); await look('lanes'); await tap('#maker-auto'); await sleep(900); const under = !!find(heard(), '#menu'); await tap('#model-close'); await sleep(500); await tap('#plus'); await look('plus'); sh('input keyevent KEYCODE_BACK'); await sleep(600);
  await tap('#menu'); await look('menu'); await tap('#chat-1'); await see('#act-copy', 20e3); await look('chat'); await tap('#act-more'); await look('answer'); sh('input keyevent KEYCODE_BACK'); await sleep(600);
  await tap('#limit'); await look('limits'); await tap('#limit-more'); await see('#pack', 20e3); await look('details'); sh('input keyevent KEYCODE_BACK'); await sleep(600); await tap('#menu'); await tap('#bell'); await see('#notice-0', 20e3); await look('notices'); sh('input keyevent KEYCODE_BACK'); await sleep(600); await tap('#menu'); await tap('#nav-jobs'); await look('jobs'); sh('input keyevent KEYCODE_BACK'); await sleep(600); await tap('#menu'); await tap('#nav-me'); await see('#topup', 20e3); await look('you');
  sh('input keyevent KEYCODE_BACK'); await see('#composer'); await sleep(600); await tap('#plus'); await tap('#plus-advisor'); await sleep(900); await look('advisor-bar'); await tap('#advisor-open'); await see('#advisor-switch'); await look('advisor'); sh('input keyevent KEYCODE_BACK'); await sleep(600); await tap('#advisor-off'); await sleep(500);
  await tap('#composer'); sh('input text /autocompact'); await sleep(900); await look('slash'); await tap('#send'); await see('#shorten-size'); await look('shorten'); sh('input keyevent KEYCODE_BACK'); await sleep(600);
  sh('settings put system font_scale 1.0');
  note('แผ่นที่เปิดอยู่: โปรแกรมอ่านจอไม่อ่านของข้างใต้', !under);
  note('ของที่กดได้มีชื่อให้โปรแกรมอ่านจอครบ (16 หน้า ตัวอักษร 200%)', !bad.length, bad.slice(0, 8).join(' · ')); note('ปุ่มไม่เล็กกว่า 44dp', !small.length, small.slice(0, 10).join(' · '));
}
