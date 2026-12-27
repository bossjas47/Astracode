// แผ่นที่มีช่องพิมพ์ ตอนคีย์บอร์ดเปิดอยู่: หัวแผ่น ปุ่มปิด และช่องพิมพ์ต้องอยู่บนจอ เหนือคีย์บอร์ด · วางข้อความหลายบรรทัดแล้วช่องไม่ยืดจนผิดรูป
// มาจากบั๊กบนมือถือของเจ้าของ (27 ธ.ค.): แผ่นความจำสูงเท่าเดิมตอนคีย์บอร์ดขึ้น จึงถูกดันทะลุขอบบน เหลือบรรทัดเดียวบนจอ
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dump, launch, PKG, scrollTo, see, sh, shot, sleep, tap, until } from './device.mjs';

/** กรอบของชิ้นที่มี testID นี้ [ซ้าย บน ขวา ล่าง] เป็นพิกเซล · ไม่อยู่บนจอ = null */
const box = (xml, id) => { const m = xml.match(new RegExp(`<node [^>]*resource-id="${id}"[^>]*?bounds="\\[(-?\\d+),(-?\\d+)\\]\\[(-?\\d+),(-?\\d+)\\]"`)); return m ? m.slice(1).map(Number) : null; };
const shown = () => /mInputShown=true/.test(sh('dumpsys input_method'));
/** ขอบบนของคีย์บอร์ด: ระยะที่คีย์บอร์ดบอกนับจากขอบหน้าต่างของมันเอง ซึ่งเริ่มใต้แถบสถานะ */
const top = height => { const w = sh('dumpsys window InputMethod'), m = w.match(/mGivenContentInsets=\[\d+,(\d+)\]/), f = w.match(/\bm?[fF]rame=\[\d+,(\d+)\]\[\d+,(\d+)\]/), y = m && +m[1] ? +m[1] + (f && +f[1] < height * 0.2 ? +f[1] : 0) : 0; return y > height * 0.35 ? y : height * 0.65; };

export async function keys({ note, out }) {
  const [, height] = sh('wm size').match(/(\d+)x(\d+)/).slice(1).map(Number), dp = +sh('wm density').match(/(\d+)/)[1] / 160, bad = [];
  /** input = ช่องพิมพ์ · also = ของอื่นที่ต้องยังเห็นอยู่ */
  const check = async (name, input, also = ['sheet-close'], tall = 170) => {
    await until('คีย์บอร์ดขึ้น', shown, 12e3).catch(() => bad.push(name + ': คีย์บอร์ดไม่ขึ้น')); await sleep(1200); shot('k-' + name); const xml = dump(), edge = top(height), at = box(xml, input); writeFileSync(join(out, `k-${name}.xml`), xml);
    if (!at) bad.push(`${name}: ช่องพิมพ์ไม่อยู่บนจอ`); else if (at[1] < 24 * dp || at[3] > edge + 4) bad.push(`${name}: ช่องพิมพ์อยู่ที่ ${at[1]}–${at[3]} คีย์บอร์ดเริ่มที่ ${edge}`); else if (at[3] - at[1] > tall * dp) bad.push(`${name}: ช่องพิมพ์สูง ${Math.round((at[3] - at[1]) / dp)}dp`);
    for (const id of also) { const b = box(xml, id); if (!b || b[1] < 20 * dp || b[3] > edge + 4) bad.push(`${name}: ไม่เห็น ${id}${b ? ` (${b[1]}–${b[3]})` : ''}`); else if (id !== 'sheet-close' && b[3] - b[1] > 64 * dp) bad.push(`${name}: ${id} สูง ${Math.round((b[3] - b[1]) / dp)}dp`); }
  };
  const away = async (n = 1) => { for (let i = 0; i < n; i++) { sh('input keyevent KEYCODE_BACK'); await sleep(800); } };
  sh('am force-stop ' + PKG); launch(); await see('#composer', 40e3);
  // คำตอบหลายบรรทัดในคลิปบอร์ด ใช้วางในช่องบรรทัดเดียว
  await tap('#menu'); await tap('#chat-1'); await tap('#act-copy', 20e3); await sleep(1500);
  await tap('#limit'); await tap('#chat-options'); await tap('#chat-rename'); await see('#rename-input'); await check('rename', 'rename-input', ['sheet-close', 'rename-save']); await away(2);
  // ช่องข้อความยาว: วางคำตอบทั้งก้อนแล้วปุ่มข้างล่างต้องยังอยู่บนจอ
  const pen = dump().match(/resource-id="(edit-\d+)"/)?.[1]; if (!pen) bad.push('edit: ไม่เห็นปุ่มแก้ข้อความ'); else { await tap('#' + pen); await see('#edit-text'); await sleep(900); sh('input keyevent 279'); await check('edit', 'edit-text', ['sheet-close', 'edit-send'], 260); await away(2); }
  await tap('#limit'); await tap('#chat-options'); await tap('#chat-extra'); await see('#chat-rules', 12e3); await tap('#chat-rules'); await sleep(900); sh('input keyevent 279'); await check('rules', 'chat-rules', ['sheet-close', 'chat-rules-save'], 260); await away(2);
  await tap('#menu'); await tap('#menu-search'); await see('#chat-search'); await check('search', 'chat-search', ['menu-search']); sh('input keyevent 279'); await sleep(900); await check('search-paste', 'chat-search', ['menu-search'], 64); await away(2);
  if (!box(dump(), 'composer')) { sh('am force-stop ' + PKG); launch(); await see('#composer', 40e3); }
  await tap('#menu'); await tap('#nav-me'); await see('#topup', 20e3); await scrollTo('#memory', 10); await tap('#memory'); await see('#mem-add', 15e3); await sleep(1200); await tap('#mem-add'); await check('memory', 'mem-add', ['sheet-close', 'mem-save']);
  sh('input keyevent 279'); await sleep(1200); await check('memory-paste', 'mem-add', ['sheet-close', 'mem-save'], 150);
  note('แผ่นที่มีช่องพิมพ์: เห็นช่องพิมพ์ หัวแผ่น และปุ่มตอนคีย์บอร์ดเปิด · วางหลายบรรทัดแล้วช่องไม่ยืด', !bad.length, bad.join(' · ')); await away(3);
}
