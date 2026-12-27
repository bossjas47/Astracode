// เครื่องหมายที่เซิร์ฟเวอร์และ AI ใส่ไว้ในข้อความ: ต้องแปลงเป็นการ์ดหรือปุ่ม ไม่แสดงดิบ · กติกาต้องตรงกับเว็บ (public/app.js, public/chat.js) มีเทสต์เทียบกับโค้ดจริง

export type Ask = { q: string; opts: string[] };
export type Option = { label: string; hint: string; best: boolean };
/** โน้ตความจำใต้คำตอบ: saved = จำแล้ว · gone = ลืมแล้ว · ask = เสนอให้จำ (id = เรื่องเดิมที่จะเขียนทับ) */
export type MemNote = { kind: 'saved' | 'gone' | 'ask'; id: number; text: string };
export type Card =
  | { kind: 'art'; id: number; v: number; title: string }
  | { kind: 'file'; id: number; v: number; title: string }
  | { kind: 'download'; title: string; body: string }
  | { kind: 'python'; code: string }
  | { kind: 'video'; id: number }
  /** ไฟล์ที่เครื่องมือทำเสร็จแล้ว (แบบฟอร์มที่กรอก ใบเสนอราคา รูปสินค้า สไลด์) · pic = ภาพตัวอย่าง */ | { kind: 'made'; id: string; title: string; pic: string }
  /** ชุดข้อสอบให้ตอบทีละข้อ */ | { kind: 'quiz'; id: string; title: string; n: number }
  | { kind: 'adult' }
  | { kind: 'task'; id: number; title: string }
  | { kind: 'tool'; id: number; v: number; title: string }
  | { kind: 'approve'; id: number; label: string };

const MEM_ASK = /```remember[ \t]*(\d*)[ \t]*\n([\s\S]*?)```/g;
const hideAsks = (t: string, live: boolean) => {
  t = t.replace(MEM_ASK, '').replace(/```remember[\s\S]*$/, '');
  return live ? t.replace(/`{1,3}(?:r(?:e(?:m(?:e(?:m(?:b(?:er?)?)?)?)?)?)?)?$/, '') : t;
};
/** ตัดเครื่องหมายออกจากข้อความที่จะแสดง · live = กำลังพิมพ์: ซ่อนอันที่ยังมาไม่ครบด้วย */
export function hideMarks(text: string, live = false): string {
  const t = hideAsks(text, live).replace(/\[([^\]\n]+)\]\((?:sandbox:|\/mnt\/data\/)[^)\n]*\)/g, '$1').replace(/\[\[(?:(?:bg|mem|memdel|tool|uf|art|vid|approve):\d[^\]\n]*|(?:dl|py|gf|qz):[^\]\n]*|adult-consent|[a-z]{2,12}:\d+\|[^\]\n]*)\]\]/g, ''); // ข้อสุดท้าย: การ์ดชนิดใหม่ที่เว็บมีแต่แอปรุ่นนี้ยังไม่รู้จัก ต้องไม่ขึ้นเป็นตัวหนังสือดิบ
  return live ? t.replace(/\[\[(?:(?:bg|mem|memdel|tool|uf|gf|qz|art|dl|py|vid|approve)(?::[^\]\n]*\]?)?|[a-z-]{0,13})$/, '') : t;
}

const fromB64 = (b: string) => { try { return new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0))); } catch { return ''; } };
/** การ์ดใต้คำตอบ เรียงตามที่ AI ทำ · ของชิ้นเดียวที่แก้หลายรอบเหลือการ์ดเดียว (รุ่นล่าสุด) */
export function cardsOf(content: string): Card[] {
  const out = new Map<string, Card>();
  for (const m of content.matchAll(/\[\[(?:(art|uf|tool):(\d+)\|(\d+)\|([^\]\n]{0,120})|(bg):(\d+)\|([^\]\n]{0,160})|(approve):(\d+)\|([^\]\n]{1,120})|(vid):(\d+)|(dl):([^|\]\n]{1,120})\|([A-Za-z0-9+/=]+)|(py):([A-Za-z0-9+/=]+)|(adult-consent)|(gf):([0-9a-f]{16})\|([^|\]\n]{1,120})\|([^\]\n]*)|(qz):([0-9a-f]{16})\|([^|\]\n]{0,80})\|(\d+))\]\]/g)) {
    const key = m[1] ? m[1] + m[2] : m[0];
    if (m[1]) { out.delete(key); out.set(key, { kind: m[1] === 'uf' ? 'file' : m[1] as 'art' | 'tool', id: +m[2]!, v: +m[3]!, title: m[4]! }); }
    else if (m[5]) out.set('bg' + m[6], { kind: 'task', id: +m[6]!, title: m[7]! });
    else if (m[8]) out.set('ap' + m[9], { kind: 'approve', id: +m[9]!, label: m[10]!.replace(/^My tools · /, '') });
    else if (m[11]) out.set('vid' + m[12], { kind: 'video', id: +m[12]! });
    else if (m[13]) out.set(key, { kind: 'download', title: m[14]!, body: fromB64(m[15]!) });
    else if (m[16]) out.set(key, { kind: 'python', code: fromB64(m[17]!) });
    else if (m[19]) { const k = 'gf' + m[21]; out.delete(k); out.set(k, { kind: 'made', id: m[20]!, title: m[21]!, pic: /^\/api\/img\/[\w/.-]+$/.test(m[22]!) ? m[22]! : '' }); } // ทำชื่อเดิมซ้ำในคำตอบเดียว = เอาฉบับล่าสุด
    else if (m[23]) out.set('qz' + m[24], { kind: 'quiz', id: m[24]!, title: m[25]!, n: +m[26]! });
    else out.set('adult', { kind: 'adult' });
  }
  return [...out.values()];
}

export function memNotesOf(content: string): MemNote[] {
  return [
    ...[...content.matchAll(/\[\[mem:(\d+)\|([^\]\n]{1,300})\]\]/g)].map((m): MemNote => ({ kind: 'saved', id: +m[1]!, text: m[2]! })),
    ...[...content.matchAll(/\[\[memdel:(\d+)\]\]/g)].map((m): MemNote => ({ kind: 'gone', id: +m[1]!, text: '' })),
    ...[...content.matchAll(MEM_ASK)].map((m): MemNote => ({ kind: 'ask', id: +(m[1] || 0), text: m[2]!.replace(/\s+/g, ' ').trim().slice(0, 300) })),
  ];
}

const OPT = /^(?:[-*•]|\d+[.)])\s+/;
/** คำถามของ AI (บล็อก ```ask หรือ JSON questions) → ปุ่มเลือก */
export function parseAsk(content: string, live = false): { text: string; asks: Ask[] } {
  let s = content;
  const asks: Ask[] = [];
  const block = (all: string, body: string) => {
    const lines = body.split('\n').map(x => x.trim()).filter(Boolean), q = lines.filter(x => !OPT.test(x)).join(' ').slice(0, 400);
    if (!q || asks.length >= 4) return all;
    asks.push({ q, opts: lines.filter(x => OPT.test(x)).map(x => x.replace(OPT, '').slice(0, 120)).slice(0, 8) });
    return '';
  };
  s = s.replace(/```ask[ \t]*\n([\s\S]*?)```/g, block);
  const open = s.search(/```ask[ \t]*(\n|$)/);
  if (open >= 0 && !s.slice(open + 6).includes('```')) {
    if (live) s = s.slice(0, open);
    else { const rest = s.slice(open).replace(/^```ask[ \t]*\n?/, ''); s = s.slice(0, open) + block(s.slice(open), rest); }
  }
  const i = s.search(/(```(?:json)?\s*)?\{\s*"questions?"\s*:/);
  if (i >= 0) {
    type Raw = { question?: unknown; options?: unknown[]; choices?: unknown[]; answers?: unknown[] };
    let o: Raw & { questions?: Raw[] };
    try { o = JSON.parse(s.slice(i).replace(/^```(?:json)?\s*/, '').replace(/\s*```\s*$/, '')); } catch { return { text: (live ? s.slice(0, i) : s).trim(), asks }; }
    const label = (x: unknown): string => typeof x === 'string' ? x : x && typeof x === 'object' ? String((x as Record<string, unknown>).label ?? (x as Record<string, unknown>).text ?? (x as Record<string, unknown>).value ?? (x as Record<string, unknown>).title ?? '') : '';
    const list = (Array.isArray(o.questions) ? o.questions : [o]).filter(q => q && typeof q.question === 'string');
    if (list.length) {
      for (const q of list) asks.push({ q: String(q.question), opts: (q.options ?? q.choices ?? q.answers ?? []).map(label).filter(Boolean).slice(0, 8) });
      s = s.slice(0, i);
    }
  }
  return { text: s.trim(), asks };
}
/** "ชื่อ (Recommended) — คำอธิบาย" */
export function optionOf(o: string): Option {
  let s = o.replace(/\*\*/g, '').trim();
  const best = /[([]\s*(recommended|แนะนำ)\s*[)\]]/i.test(s);
  s = s.replace(/\s*[([]\s*(recommended|แนะนำ)\s*[)\]]/i, '');
  const m = s.match(/^(.{1,60}?)\s+[—–]\s+(.+)$/) ?? s.match(/^(.{1,40}?)\s+-\s+(.+)$/) ?? s.match(/^([^:]{1,40}):\s+(.+)$/);
  return m ? { label: m[1]!.trim(), hint: m[2]!.trim(), best } : { label: s, hint: '', best };
}

/** ```followups: คำถามต่อท้ายคำตอบ → ปุ่มถามต่อ */
export function parseFollow(content: string, live = false): { text: string; follows: string[] } {
  let qs: string[] = [];
  let s = content.replace(/\n*```follow-?ups?[ \t]*\n([\s\S]*?)```[ \t]*/gi, (_, b: string) => {
    qs = b.split('\n').map(x => x.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, '').replace(/^["“]|["”]$/g, '').trim()).filter(x => x && x.length <= 160).slice(0, 4);
    return '';
  });
  const open = s.search(/```follow-?ups?[ \t]*(\n|$)/i);
  if (open >= 0) s = s.slice(0, open);
  return { text: s.replace(/\s+$/, ''), follows: live ? [] : qs };
}

/** บล็อก ```image ที่ AI สั่งสร้างรูป */
export const PICTURE = { sq: '1024x1024', land: '1536x1024', port: '1024x1536' } as const;
export type PictureSize = keyof typeof PICTURE;
export function parseImage(content: string, live = false): { text: string; prompt: string; size?: PictureSize } {
  let prompt = '', size: PictureSize | undefined;
  let s = content.replace(/```image[ \t]*(\w*)[ \t]*\n([\s\S]*?)```/g, (_, z: string, b: string) => { if (!prompt) { prompt = b.trim().slice(0, 1500); if (Object.hasOwn(PICTURE, z)) size = z as PictureSize; } return ''; });
  const open = s.search(/```image/);
  if (open >= 0) s = s.slice(0, open);
  else if (live) s = s.replace(/`{1,3}(?:i(?:m(?:a(?:g(?:e)?)?)?)?)?$/, '');
  return { text: s.trim(), prompt, ...(size ? { size } : {}) };
}
/** คำสั่งสร้างรูปสั้นแค่คำเดียวเป็นขยะจากโมเดล ไม่ใช่คำสั่งจริง (กติกาเดียวกับเว็บ) */
export const paintable = (prompt: string): boolean => prompt.length >= 12 && /\s/.test(prompt);

/** ผลของเครื่องมือที่ผู้ใช้เพิ่งอนุญาต ส่งกลับให้ AI ทำต่อ (ข้อความเดียวกับเว็บ) */
export const allowedText = (v: { server?: string; tool?: string; result?: unknown }): string => `${ALLOWED}\n${v.server} · ${v.tool}\n${String(v.result ?? '').slice(0, 8000)}`;

/** คำตอบยาวที่ขึ้นต้นด้วยสรุป: แสดงสรุป แล้วพับรายละเอียด */
export function splitSummary(text: string): { head: string; rest: string } | null {
  const m = text.match(/^\s*((?:>[^\n]*\n?)+)\n*/);
  if (!m || !/^>\s*\[!summary\]/i.test(m[1]!.trim()) || /```/.test(m[1]!)) return null;
  const rest = text.slice(m[0].length);
  return rest.replace(/\s/g, '').length >= 1400 ? { head: m[1]!, rest } : null;
}

// ---------- ข้อความของผู้ใช้ ----------
const FILE = /\n*\[\[file:([^\]\n]+)\]\]\n([\s\S]*?)\n\[\[\/file\]\]/g, PIC = /\n*!\[รูปที่แนบ\]\((\/api\/img\/\d+\/[\w-]+\.(?:png|jpg))\)/g, SOUND = /\n*\[แนบเสียง: ([^\]\n]{0,120})\]/g;
export const BG_RESULT = '[ผลงานเบื้องหลัง]', ALLOWED = '[ผลจากเครื่องมือที่อนุญาต]', PY_RESULT = '[ผลรัน Python]', PC_RESULT = '[ผลจากเครื่อง]', ANSWERS = '[คำตอบก่อนเริ่มงาน]';
export type Said = { text: string; pictures: string[]; files: { name: string; chars: number }[]; sounds: string[] };
export function saidOf(content: string, files: { name: string; chars: number }[] = []): Said {
  const names = [...files], pictures: string[] = [], sounds: string[] = [];
  const text = content.replace(FILE, (_, name: string, body: string) => { names.push({ name, chars: body.length }); return ''; })
    .replace(PIC, (_, url: string) => { pictures.push(url); return ''; }).replace(SOUND, (_, name: string) => { sounds.push(name); return ''; }).replace(/^🎨 /, '').trim();
  return { text, pictures, files: names, sounds };
}
/** ข้อความที่ระบบส่งแทนผู้ใช้ (ผลงานเบื้องหลัง ผลของเครื่องมือ) ไม่แสดงเป็นฟองของผู้ใช้ */
export const autoSaid = (content: string): 'tasks' | 'allowed' | 'python' | 'computer' | null =>
  content.startsWith(BG_RESULT) ? 'tasks' : content.startsWith(ALLOWED) ? 'allowed' : content.startsWith(PY_RESULT) ? 'python' : content.startsWith(PC_RESULT) ? 'computer' : null;

export type TaskResult = { id: number; status: string; secs: number; title: string; error: string; files: string; cut: boolean; text: string };
/** ข้อความ [ผลงานเบื้องหลัง] แยกงานละส่วน */
export function taskResults(content: string): TaskResult[] {
  const p = content.split(/^\[\[bgres:(\d+)\|(\w+)\|(\d+)\|([^\]\n]*)\]\]$/m), out: TaskResult[] = [];
  for (let k = 1; k < p.length; k += 5) {
    let error = '', files = '', cut = false;
    const text = p[k + 4]!.replace(/^\n/, '').replace(/^Problem: (.*)\n?/, (_, x: string) => { error = x; return ''; }).replace(/^Changed files: (.*)\n?/, (_, x: string) => { files = x; return ''; })
      .replace(/\n…\(cut; background check id=\d+ gives the full result\)/, () => { cut = true; return '…'; }).replace(/^\((?:stopped by the user|no result)\)/, '');
    out.push({ id: +p[k]!, status: p[k + 1]!, secs: +p[k + 2]!, title: p[k + 3]!, error, files, cut, text: hideMarks(text).trim() });
  }
  return out;
}

/** ข้อความล้วนสำหรับคัดลอก แชร์ และอ่านออกเสียง */
export function plainOf(content: string): string {
  let out = '';
  for (const p of hideMarks(content).split('\u2063\u2063')) out += (out.trim() && p.trim() && (out.match(/^```/gm)?.length ?? 0) % 2 === 0 ? '\n\n' : '') + p; // สองช่วงที่จอแสดงแยกกัน คัดลอกแล้วต้องไม่ติดกัน · กลางโค้ดไม่แตะ
  return out.replace(/\u2063/g, '').replace(/\n{3,}/g, '\n\n').trim();
}

export type Source = { title: string; url: string };
export type SourceRow = Source & { n: number; host: string; used: boolean };
const hostOf = (u: string) => /^https?:\/\/(?:www\.)?([^/?#:]+)/i.exec(u)?.[1]?.toLowerCase() ?? '';
/** แหล่งที่มา: หน้าที่คำตอบอ้างถึงจริงมาก่อน ที่เหลือคืออ่านแล้วไม่ได้ใช้ */
export function sourcesOf(content: string, sources: Source[]): SourceRow[] {
  const nums = new Set([...content.replace(/```[\s\S]*?```/g, '').matchAll(/\[(\d{1,2})\](?!\()/g)].map(x => +x[1]!));
  const seen = new Set<string>(); // หน้าที่ค้นเจอแล้วเปิดอ่านต่อ เซิร์ฟเวอร์ส่งมาสองครั้ง: เก็บเลขแรกที่โมเดลเห็น
  const rows = sources.map((x, k) => ({ ...x, n: k + 1, host: hostOf(x.url) })).filter(x => x.host && !seen.has(x.url) && !!seen.add(x.url))
    .map(x => ({ ...x, used: nums.has(x.n) || content.includes(x.url.replace(/\/$/, '')) || new RegExp(`(?:^|[^a-z0-9.-])(?:www\\.)?${x.host.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9-]|\\.[a-z0-9])`, 'i').test(content) }));
  return [...rows.filter(x => x.used), ...rows.filter(x => !x.used)];
}
