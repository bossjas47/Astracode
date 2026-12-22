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
// act = [ชนิด, ...ค่า] · el = ของที่อยู่ใต้จุดที่จะคลิก · focus = ช่องที่กำลังพิมพ์ · said = ที่ AI บอกเองว่าเป็นเรื่องสำคัญ
// คืน null = ทำได้เลย · { kind, what } = ต้องถามก่อน
function riskOf(act, { el = null, focus = null, said = null } = {}) {
  const [k, ...r] = act, told = KINDS[said] ? said : null, hit = (kind, what) => ({ kind, what: String(what || '').slice(0, 120) });
  if (k === 'CLICK' || k === 'DOUBLE' || k === 'NAME') {
    const name = el?.name || '';
    const kind = ofName(name, el?.type) || (el && GENERIC.test(name) && ['Button', 'Hyperlink', 'SplitButton'].includes(el.type) ? DIALOG.find(([, re]) => re.test(el.title || ''))?.[0] : null);
    if (kind) return hit(kind, `กด "${name}"${el.title ? ` ใน ${el.title}` : ''}`);
    if (told && told !== 'login') return hit(told, name ? `กด "${name}"${el?.title ? ` ใน ${el.title}` : ''}` : `คลิกใน ${el?.title || 'หน้าจอนี้'}`);
    return null;
  }
  if (k === 'TYPE') {
    const t = String(r[0] ?? '');
    if (focus?.password || told === 'login') return hit('login', `พิมพ์ในช่องรหัสผ่าน${focus?.title ? ` ของ ${focus.title}` : ''}`);
    if (cardIn(t)) return hit('pay', 'พิมพ์เลขบัตร');
    if (/[\r\n]\s*$/.test(t) && chatty(focus) && !SEARCHY.test(focus?.name || '')) return hit('send', `ส่งข้อความใน ${focus.title || focus.app}`);
    return told ? hit(told, 'พิมพ์ข้อความนี้') : null;
  }
  if (k === 'KEY') {
    const keys = String(r[0] ?? '').toLowerCase().replace(/\s/g, ''), editing = ['Edit', 'Document', 'ComboBox'].includes(focus?.type);
    if (/^(?:ctrl\+|control\+)?(?:enter|return)$/.test(keys) && chatty(focus) && !SEARCHY.test(focus?.name || '')) return hit('send', `กด Enter เพื่อส่งใน ${focus.title || focus.app}`);
    if (/^(?:ctrl|control)\+(?:enter|return)$/.test(keys) && told) return hit(told, `กด ${keys}`);
    if (/(?:^|\+)(?:delete|del)$/.test(keys) && (/shift\+/.test(keys) || !editing)) return hit('delete', `กดปุ่ม ${keys}${focus?.title ? ` ใน ${focus.title}` : ''}`);
    if (/^(?:enter|return|space)$/.test(keys)) { const n = ofName(focus?.name, focus?.type); if (n && ['Button', 'MenuItem', 'SplitButton'].includes(focus.type)) return hit(n, `กด "${focus.name}"${focus.title ? ` ใน ${focus.title}` : ''}`); }
    if (/^(?:win|meta|super)\+(?:r|x|l)$/.test(keys)) return hit('system', `กด ${keys} (เปิดช่องรันคำสั่งของ Windows)`);
    return told ? hit(told, `กด ${keys}`) : null;
  }
  if (k === 'DRAG' && (told || /recycle bin|ถังขยะ/i.test(el?.name || ''))) return hit(told || 'delete', 'ลากไปวาง');
  return null;
}
// เรื่องไหนกด "อนุญาตทั้งงานนี้" ได้: ส่งข้อความเท่านั้น · ลบ จ่าย ระบบ ถามทุกครั้ง
const canAllowAll = kind => kind === 'send';
module.exports = { riskOf, ofName, cardIn, canAllowAll, KINDS };
