// ด่านก่อนเรื่องสำคัญ: AI จะส่งข้อความ ลบของ จ่ายเงิน หรือแตะรหัสผ่าน ต้องให้ผู้ใช้กดยืนยันก่อนเสมอ (บังคับในโค้ด ไม่ใช่แค่บอกในคำสั่งของ AI)
// ดูจากของจริงที่จะกด: ชื่อปุ่มที่ Windows รายงาน · ช่องที่กำลังพิมพ์ · โปรแกรมที่อยู่หน้าสุด · บวกกับที่ AI บอกเอง (important)
// จับได้เฉพาะโปรแกรมที่บอกชื่อปุ่มกับ Windows: เกมหรือโปรแกรมที่วาดจอเองต้องพึ่ง AI บอกเอง
const KINDS = { send: 'ส่งหรือโพสต์', delete: 'ลบหรือล้างข้อมูล', pay: 'จ่ายเงินหรือสั่งซื้อ', login: 'รหัสผ่าน', system: 'เปลี่ยนระบบของเครื่อง' };
// ชื่อปุ่ม: ต้องขึ้นต้นด้วยคำเหล่านี้ (กันข้อความยาวที่แค่พูดถึงคำว่าลบ) · ภาษาอังกฤษต้องจบคำพอดี
const en = w => new RegExp(`^(?:${w})(?![a-z])`, 'i'), th = w => new RegExp(`^(?:${w})`);
const NAMES = [
  ['pay', en('pay|pay now|buy|buy now|purchase|place (?:your )?order|order now|confirm (?:payment|purchase|order|transfer)|complete (?:purchase|order)|checkout|check out|subscribe|transfer(?! files?)|withdraw|donate')],
  ['pay', th('ชำระ|จ่ายเงิน|ซื้อ|สั่งซื้อ|ยืนยันการ(?:ชำระ|จ่าย|โอน|สั่งซื้อ)|โอนเงิน|ถอนเงิน|สมัครแพ็กเกจ|เติมเงิน')],
  ['delete', en('delete|remove(?! (?:formatting|format|filters?|hyperlink|bold|link|highlight))|erase|discard|empty (?:the )?(?:recycle )?(?:bin|trash)|move to (?:trash|bin)|permanently|clear (?:all|history|data)|format(?: disk| drive|\\.\\.\\.)?$|uninstall|reset(?! (?:zoom|view|layout|filters?|window|position|size))|don[\'’]t save|overwrite|replace the file')],
  ['delete', th('ลบ|ล้าง(?!จาน)|ทิ้ง|ถอนการติดตั้ง|รีเซ็ต|ไม่บันทึก|ไม่ต้องบันทึก|เขียนทับ|ฟอร์แมต|ย้ายไปถังขยะ')],
  ['send', en('send|send now|send message|post|publish|tweet|submit|share now|reply all|schedule send|go live|merge|deploy|push|invite|call|join call|start call|video call')],
  ['send', th('ส่ง(?!ออก)|โพสต์|เผยแพร่|แชร์เลย|ทวีต|โทร|เชิญ')],
  ['system', en('shut ?down|restart|sign out|log ?out|turn off|disable|end task|run as administrator|install')],
  ['system', th('ปิดเครื่อง|รีสตาร์ท|เริ่มระบบใหม่|ออกจากระบบ|ลงชื่อออก|ปิดใช้งาน|สิ้นสุดงาน|ติดตั้ง')],
];
const CLICKY = new Set(['Button', 'MenuItem', 'SplitButton', 'Hyperlink', 'Image', 'Custom', 'Text', 'ListItem', 'Group', 'Pane']);
const GENERIC = /^(?:ok|yes|confirm|continue|proceed|apply|agree|accept|allow|ตกลง|ใช่|ยืนยัน|ดำเนินการต่อ|ยอมรับ|อนุญาต|&?yes to all)(?![a-z])/i;
// หน้าต่างถามยืนยัน: ปุ่ม OK/Yes เฉย ๆ บอกอะไรไม่ได้ ต้องดูชื่อหน้าต่าง
const DIALOG = [['delete', /delet|remove|erase|format|recycle|overwrite|replace|uninstall|ลบ|ล้าง|ถอน|แทนที่|เขียนทับ/i], ['pay', /payment|checkout|purchase|billing|transfer|ชำระ|จ่าย|โอน|สั่งซื้อ/i], ['send', /send|publish|submit|ส่ง|เผยแพร่/i], ['system', /user account control|shut ?down|restart|ควบคุมบัญชีผู้ใช้|ปิดเครื่อง/i]];
const CHAT_APP = /^(?:line|slack|discord|telegram|whatsapp|(?:ms-?)?teams|messenger|signal|skype|wechat|zalo|viber|outlook|olk|hxoutlook|thunderbird)/i;
const CHAT_TITLE = /(?:^|[\s\-|(·])(?:line|slack|discord|telegram|whatsapp|messenger|gmail|outlook|microsoft teams|instagram|facebook)(?:$|[\s\-|)·])/i;
const BROWSER = /^(?:chrome|msedge|firefox|brave|opera|vivaldi|arc|iexplore)/i, SEARCHY = /search|find|ค้นหา|address|url|ที่อยู่/i;
const luhn = d => { let s = 0; for (let i = 0; i < d.length; i++) { let n = +d[d.length - 1 - i]; if (i % 2) { n *= 2; if (n > 9) n -= 9; } s += n; } return s % 10 === 0; };
const cardIn = t => (String(t).match(/(?:\d[ -]?){13,19}/g) || []).map(x => x.replace(/\D/g, '')).some(d => d.length >= 13 && d.length <= 19 && luhn(d) && !/^(\d)\1+$/.test(d));
const chatty = f => CHAT_APP.test(f?.app || '') || (BROWSER.test(f?.app || '') && CHAT_TITLE.test(f?.title || ''));

function ofName(name, type) {
  const n = String(name || '').replace(/^[^\p{L}\p{N}]+/u, '').trim(); if (!n || n.length > 60) return null;
  if (type && !CLICKY.has(type)) return null;
  const long = ['Text', 'ListItem', 'Group', 'Pane', 'Hyperlink', 'Custom', 'Image'].includes(type) && n.length > 24; // ข้อความ/ลิงก์ยาว = หัวข้อข่าวหรือชื่อไฟล์ ไม่ใช่ปุ่ม
  if (long) return null;
  for (const [k, re] of NAMES) if (re.test(n)) return k;
  return null;
}
// โปรแกรมเขียนเอกสาร ตาราง และโค้ด: ปุ่ม Delete คือลบตัวอักษร ไม่ใช่ลบไฟล์
const WRITERS = /^(?:soffice(?:\.bin)?|winword|excel|powerpnt|wps|et|wpp|notepad(?:\+\+)?|wordpad|onenote|code|cursor|sublime_text|photoshop|illustrator|figma|blender|premiere|canva)$/i;
// act = [ชนิด, ...ค่า] · el = ของที่อยู่ใต้จุดที่จะคลิก · focus = ช่องที่กำลังพิมพ์ · said = ที่ AI บอกเองว่าเป็นเรื่องสำคัญ
// คืน null = ทำได้เลย · { kind, what } = ต้องถามก่อน
// คำอธิบายสองภาษา: what (ไทย) ใช้ในหน้าต่างถามและมือถือ · en ใช้ในแถบสั่งงานเมื่อผู้ใช้เลือกอังกฤษ
function riskOf(act, { el = null, focus = null, said = null } = {}) {
  const [k, ...r] = act, told = Object.hasOwn(KINDS, String(said)) ? said : null, cut = s => String(s || '').slice(0, 140), hit = (kind, th, en) => ({ kind, what: cut(th), en: cut(en) });
  const inn = o => { const w = o?.title || o?.app || ''; return [w ? ` ใน ${w}` : '', w ? ` in ${w}` : '']; };
  if (k === 'CLICK' || k === 'DOUBLE' || k === 'NAME') {
    const name = el?.name || '', [t, e] = inn(el);
    const kind = ofName(name, el?.type) || (el && GENERIC.test(name) && ['Button', 'Hyperlink', 'SplitButton'].includes(el.type) ? DIALOG.find(([, re]) => re.test(el.title || ''))?.[0] : null);
    if (kind) return hit(kind, `กด "${name}"${t}`, `Press "${name}"${e}`);
    if (told && told !== 'login') return name ? hit(told, `กด "${name}"${t}`, `Press "${name}"${e}`) : hit(told, `คลิก${t || 'ในหน้าจอนี้'}`, `Click${e || ' on this screen'}`);
    return null;
  }
  const [t, e] = inn(focus);
  if (k === 'TYPE') {
    const s = String(r[0] ?? '');
    if (focus?.password || told === 'login') return hit('login', `พิมพ์ในช่องรหัสผ่าน${t}`, `Type into a password field${e}`);
    if (cardIn(s)) return hit('pay', `พิมพ์เลขบัตร${t}`, `Type a card number${e}`);
    if (/[\r\n]\s*$/.test(s) && chatty(focus) && !SEARCHY.test(focus?.name || '')) return hit('send', `ส่งข้อความ${t}`, `Send a message${e}`);
    return told ? hit(told, `พิมพ์ข้อความนี้${t}`, `Type this${e}`) : null;
  }
  if (k === 'KEY') {
    const keys = String(r[0] ?? '').toLowerCase().replace(/\s/g, ''), editing = ['Edit', 'Document', 'ComboBox'].includes(focus?.type) || WRITERS.test(focus?.app || ''), press = kind => hit(kind, `กดปุ่ม ${keys}${t}`, `Press ${keys}${e}`);
    if (/^(?:ctrl\+|control\+)?(?:enter|return)$/.test(keys) && chatty(focus) && !SEARCHY.test(focus?.name || '')) return hit('send', `กด Enter เพื่อส่ง${t}`, `Press Enter to send${e}`);
    if (/(?:^|\+)(?:delete|del)$/.test(keys) && !editing) return press('delete'); // ลบตัวอักษรในเอกสารไม่ต้องถาม (กด ctrl+z ได้) · ลบไฟล์/อีเมลในรายการต้องถาม
    if (/^(?:enter|return|space)$/.test(keys)) { const n = ofName(focus?.name, focus?.type); if (n && ['Button', 'MenuItem', 'SplitButton'].includes(focus.type)) return hit(n, `กด "${focus.name}"${t}`, `Press "${focus.name}"${e}`); }
    if (/^(?:win|meta|super)\+(?:r|x|l)$/.test(keys)) return hit('system', `กด ${keys} (เปิดช่องรันคำสั่งของ Windows)`, `Press ${keys} (opens a Windows command box)`);
    return told ? press(told) : null;
  }
  if (k === 'DRAG' && (told || /recycle bin|ถังขยะ/i.test(el?.name || ''))) { const n = el?.name || ''; return hit(told || 'delete', n ? `ลากไปวางที่ "${n}"` : 'ลากไปวาง', n ? `Drag to "${n}"` : 'Drag and drop'); }
  return null;
}
// เรื่องไหนกด "อนุญาตทั้งงานนี้" ได้: ส่งข้อความเท่านั้น · ลบ จ่าย ระบบ ถามทุกครั้ง
const canAllowAll = kind => kind === 'send';
module.exports = { riskOf, ofName, cardIn, canAllowAll, KINDS };
