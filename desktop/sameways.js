// โค้ดเทียบเท่าของฟังก์ชันที่ภาษาเดิมทำไม่เหมือน JavaScript (ปัดเศษ ความยาวข้อความ ค่าว่าง ตัวคั่นหลักพัน)
// ให้เฉพาะตัวที่ไฟล์เดิมเรียกใช้จริง · ทุกตัวเทียบกับ PHP และ Python ของจริงใน test/sameways.test.js
// ที่มา: วัดจริง 31 ธ.ค. โมเดลเล็กใช้ 8 นาทีคิดเรื่อง round() ของ PHP แล้วไปโหลดซอร์สของ PHP มาอ่าน ทั้งที่คำตอบมีสามบรรทัด
const call = n => new RegExp(`(?<![\\w$>:.\\\\])\\\\?${n}\\s*\\(`, 'i');
const PHP = {
  round: { when: call('round'), needs: [], js: `// PHP round(): halves go away from zero, 1.005 and 2.675 go up
const phpRound = (v, p = 0) => { const f = 10 ** Math.abs(p), x = p < 0 ? v / f : v * f, r = Math.sign(x) * Math.round(+Math.abs(x).toPrecision(15)); return (p < 0 ? r * f : r / f) || 0; };` },
  number_format: { when: call('number_format'), needs: ['round'], js: `const numberFormat = (v, d = 0, point = '.', comma = ',') => { const [i, f] = Math.abs(phpRound(+v, d)).toFixed(d).split('.'), s = i.replace(/\\B(?=(\\d{3})+$)/g, comma) + (f ? point + f : ''); return v < 0 && /[1-9]/.test(s) ? '-' + s : s; };` },
  empty: { when: call('empty'), needs: [], js: `// empty(): '0' counts as empty, and so does an array or object without entries
const empty = v => !v || v === '0' || (typeof v === 'object' && !Object.keys(v).length);` },
  int: { when: /\(int(?:eger)?\)|(?<![\w$>:.])intval\s*\(/i, needs: [], js: `// (int) and intval(): cut towards zero, '12abc' is 12, text without a number is 0
const toInt = v => (v === true ? 1 : Math.trunc(typeof v === 'number' ? v : parseFloat(String(v ?? '').trim())) || 0);` },
  float: { when: /\((?:float|double)\)|(?<![\w$>:.])floatval\s*\(/i, needs: [], js: `const toFloat = v => (v === true ? 1 : (typeof v === 'number' ? v : parseFloat(String(v ?? '').trim())) || 0);` },
  strlen: { when: call('strlen'), needs: [], js: `// strlen() counts bytes: one Thai letter is 3
const strlen = s => Buffer.byteLength(String(s));` },
  substr: { when: call('substr'), needs: [], js: `// substr() counts bytes
const substr = (s, from, n) => { const b = Buffer.from(String(s)), a = from < 0 ? Math.max(0, b.length + from) : from; return b.subarray(a, n == null ? undefined : n < 0 ? Math.max(a, b.length + n) : a + n).toString(); };` },
  strtolower: { when: call('strtolower'), needs: [], js: `// strtolower() changes A to Z only
const strtolower = s => String(s).replace(/[A-Z]+/g, x => x.toLowerCase());` },
  strtoupper: { when: call('strtoupper'), needs: [], js: `// strtoupper() changes a to z only
const strtoupper = s => String(s).replace(/[a-z]+/g, x => x.toUpperCase());` },
  ucfirst: { when: call('ucfirst'), needs: [], js: `const ucfirst = s => String(s).replace(/^[a-z]/, x => x.toUpperCase());` },
  trim: { when: call('trim'), needs: [], js: `// trim(s, chars): without chars it takes space, tab, line ends, \\0 and \\v, not the other blanks JavaScript trims
const trim = (s, chars = ' \\n\\r\\t\\v\\0') => { let a = 0, b = String(s).length; s = String(s); while (a < b && chars.includes(s[a])) a++; while (b > a && chars.includes(s[b - 1])) b--; return s.slice(a, b); };` },
  htmlspecialchars: { when: call('htmlspecialchars'), needs: [], js: `const htmlspecialchars = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[c]);` },
  urlencode: { when: call('urlencode'), needs: [], js: `const urlencode = s => encodeURIComponent(String(s)).replace(/[!'()*~]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase()).replace(/%20/g, '+');` },
  json_encode: { when: s => call('json_encode').test(s) && !/JSON_UNESCAPED_SLASHES[^;]*JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_UNICODE[^;]*JSON_UNESCAPED_SLASHES/.test(s), needs: [], js: s => `// json_encode() with the flags of this file${/JSON_UNESCAPED_SLASHES/.test(s) ? '' : ': / becomes \\/'}${/JSON_UNESCAPED_UNICODE/.test(s) ? '' : `${/JSON_UNESCAPED_SLASHES/.test(s) ? ': ' : ', '}Thai becomes \\uXXXX`}
const jsonEncode = v => JSON.stringify(v)${/JSON_UNESCAPED_SLASHES/.test(s) ? '' : ".replace(/\\//g, '\\\\/')"}${/JSON_UNESCAPED_UNICODE/.test(s) ? '' : ".replace(/[\\u0080-\\uffff]/g, c => '\\\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))"};` },
};
const PY = {
  round: { when: call('round'), needs: [], js: `// Python round(): works on the exact stored value, a true half goes to the even number
const pyRound = (v, d = 0) => { const a = Math.abs(v), up = +a.toFixed(d), half = d >= 0 && /^50*$/.test(a.toFixed(d + 30).split('.')[1].slice(d)), n = Math.round(up * 10 ** d); return (half && n % 2 ? (n - 1) / 10 ** d : up) * Math.sign(v) || 0; };` },
  format: { when: /:,?\.\d+f\}|%\.\d+f|format\s*\([^)]*\.\d+f/, needs: ['round'], js: `// f'{v:.2f}' and, with commas, f'{v:,.2f}'
const fixed = (v, d = 2, commas = false) => { const [i, f] = Math.abs(pyRound(v, d)).toFixed(d).split('.'); return (v < 0 || Object.is(v, -0) ? '-' : '') + (commas ? i.replace(/\\B(?=(\\d{3})+$)/g, ',') : i) + (f ? '.' + f : ''); };` },
  floordiv: { when: s => /[\w)\]]\s*\/\/=?\s*[\w(]/.test(s), needs: [], js: `// a // b goes down, also for negative numbers
const floorDiv = (a, b) => Math.floor(a / b);` },
  mod: { when: s => /[\w)\]]\s%\s*[\w(]/.test(s), needs: [], js: `// a % b has the sign of b
const mod = (a, b) => ((a % b) + b) % b;` },
  len: { when: call('len'), needs: [], js: `// len() of text counts code points, .length counts an emoji as 2
const len = v => (typeof v === 'string' ? [...v].length : Array.isArray(v) ? v.length : Object.keys(v).length);` },
  sorted: { when: s => call('sorted').test(s) || /\.sort\s*\(/.test(s), needs: [], js: `// sorted(): numbers as numbers, text by code point (JavaScript sort() turns numbers into text)
const byValue = (a, b) => (a < b ? -1 : a > b ? 1 : 0);` },
  dumps: { when: s => /json\.dumps\s*\(/.test(s) && !/separators|indent/.test(s), needs: [], js: s => `// json.dumps(): a space after , and :${/ensure_ascii\s*=\s*False/.test(s) ? '' : ', other letters as \\uXXXX'}
const dumps = v => { const w = x => (x === null || x === undefined ? 'null' : Array.isArray(x) ? '[' + x.map(w).join(', ') + ']' : typeof x === 'object' ? '{' + Object.entries(x).map(([k, y]) => JSON.stringify(k) + ': ' + w(y)).join(', ') + '}' : JSON.stringify(x)); return w(v)${/ensure_ascii\s*=\s*False/.test(s) ? '' : ".replace(/[\\u007f-\\uffff]/g, c => '\\\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))"}; };` },
};
const NOTES = {
  php: [[/preg_\w+\s*\(\s*(['"])([/#~]).*?\2[a-tv-z]*\1/i, 'a pattern without the u flag works on bytes: a Thai letter is three "characters" for it'], [call('array_filter'), 'array_filter() keeps the old keys, so as JSON a list with gaps becomes an object'], [call('array_unique'), 'array_unique() keeps the old keys and compares as text'], [call('date'), "date() uses the server's time zone"], [/(?<![=!<>])==(?!=)/, '== compares loosely: "1" == 1, 0 == "" is false since PHP 8'], [call('(?:usort|sort|asort|arsort|ksort)'), 'numeric text is sorted as numbers']],
  py: [[/\bif\s+(?:not\s+)?\w+\s*[:&|]|\bor\b/, 'an empty list, dict or text counts as false, in JavaScript only the empty text does'], [/\bdatetime\b/, 'datetime without a zone is the time of the server'], [/\bstr\s*\(/, "str(True) is 'True', str(1.0) is '1.0', str(None) is 'None'"]],
};
const SETS = { php: PHP, py: PY };
/** ไฟล์เดิม → โค้ดเทียบเท่าของฟังก์ชันที่มันเรียก ('' = ไม่มีอะไรต้องเตือน) */
function waysFor(file, text) {
  const lang = /\.php$/i.test(file) ? 'php' : /\.py$/i.test(file) ? 'py' : ''; if (!lang) return '';
  const src = lang === 'php' ? text.replace(/\/\*[^]*?\*\//g, ' ').replace(/(^|\s)(?:\/\/|#(?!\[))[^\n]*/g, '$1') : text.replace(/("""|''')[^]*?\1/g, "''").replace(/(^|\s)#[^\n]*/g, '$1'), set = SETS[lang], hit = r => (typeof r === 'function' ? r(src) : r.test(src)), names = new Set();
  for (const [k, w] of Object.entries(set)) if (hit(w.when)) { for (const n of w.needs) names.add(n); names.add(k); }
  const code = Object.keys(set).filter(k => names.has(k)).map(k => (typeof set[k].js === 'function' ? set[k].js(src) : set[k].js)), notes = NOTES[lang].filter(([r]) => r.test(src)).map(([, t]) => '- ' + t);
  return [code.length && `If the new code is JavaScript or TypeScript, copy these as they are for what this file calls. They were checked against real ${lang === 'php' ? 'PHP 8' : 'Python 3'}, so there is nothing to work out:\n\`\`\`js\n${code.join('\n')}\n\`\`\``, notes.length && `Also different in ${lang === 'php' ? 'PHP' : 'Python'}:\n${notes.join('\n')}`].filter(Boolean).join('\n');
}
module.exports = { waysFor, _ways: { PHP, PY } };
