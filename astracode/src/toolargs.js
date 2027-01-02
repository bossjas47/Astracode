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

// บางช่องของผู้ให้บริการส่งชื่อเครื่องมือมาผิดตัว: โมเดลสั่งรันคำสั่งหรือค้นเว็บในชื่อที่มันเคยใช้ที่อื่น แต่มาถึงเราเป็นชื่อเครื่องมืออื่นของแชต (พบ 2 ม.ค. 2570: artifact ได้ { query } · edit_account_file ได้ { command, description })
// เดิมเครื่องมือนั้นตอบ error ที่ไม่เกี่ยวกัน ขึ้นแดงบนจอ และโมเดลเข้าใจว่าเครื่องมือเสีย จึงเขียนงานใหม่ทั้งชิ้น
const WEB = { web_search: ['query', 'max_results', 'allowed_domains', 'blocked_domains'], web_fetch: ['url', 'prompt'] };
/** { run, args } = รู้ว่าตั้งใจเรียกตัวไหนและเป็นการอ่านเว็บอย่างเดียว: ทำตัวนั้นให้ · { say } = ยังไม่ได้ทำอะไร บอกทางที่ถูก · null = เรียกถูกแล้ว หรือไม่แน่ใจ */
export function wrongTool(name, args, tools, chat = true) { // chat = หน้าแชตธรรมดา ไม่มีที่รันคำสั่ง · หน้า Code และ Dex มีทางรันของตัวเอง
  const T = (tools || []).map(t => t.function), props = T.find(f => f?.name === name)?.parameters?.properties, keys = Object.keys(args || {}), has = n => T.some(f => f?.name === n); if (!props || !keys.length) return null;
  if (props.url && /^https?:\/\/(?:[^/?#]*\.)?invalid(?:[/:?#]|$)/i.test(String(args.url || ''))) return { say: 'Not opened: an address that ends in .invalid is never a real site. Your tools work, so no test call is needed. Go on with what the user asked for.' };
  if (keys.some(k => props[k])) return null;
  for (const [n, own] of Object.entries(WEB)) if (n !== name && has(n) && typeof args[own[0]] === 'string' && args[own[0]].trim() && keys.every(k => own.includes(k)) && (own[0] !== 'url' || /^https?:\/\//i.test(args.url)) && !/^select:/i.test(args[own[0]])) return { run: n, args: { [own[0]]: args[own[0]] } };
  if (typeof args.command === 'string') return { say: chat ? `Not run: there is no command line here and no folders such as /out or /tmp, and ${name} does not take a command. Your tools work, so no test call is needed.${has('run_python') ? ' To calculate or work on data, call run_python with code.' : ''}` : `Not run: ${name} does not take a command. Run commands only the way your instructions describe, or call the tool that fits.` };
  return null;
}
