// ทุกตัววาดในกรอบ 512×512 พื้นโปร่ง
export const C = { a: '#d8f5fe', b: '#b9ecf8', c: '#5fc3ea', cy: '#14b8d9', d: '#8f9bff', e: '#4b4fe0', f: '#2a2a94', g: '#d9409a', h: '#7c1f7d', k: '#120f33', o: '#ff885d', y: '#ffe59a', ink: '#191a18', paper: '#f1f1ee', tile: '#0e1116', white: '#eef0f6' };
let uid = 0;
const lg = (id, x1, y1, x2, y2, ...s) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${s.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const P = pts => 'M' + pts.map(p => p.join(' ')).join('L') + 'Z';
// มุมมนของรูปหลายเหลี่ยม
export const round = (pts, r) => { const n = pts.length, R = i => Array.isArray(r) ? r[i] : r; let d = ''; for (let i = 0; i < n; i++) { const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), q = Math.min(R(i), la / 2, lb / 2), s = [p[0] + (a[0] - p[0]) * q / la, p[1] + (a[1] - p[1]) * q / la], e = [p[0] + (b[0] - p[0]) * q / lb, p[1] + (b[1] - p[1]) * q / lb]; d += `${i ? 'L' : 'M'}${s.map(v => v.toFixed(1)).join(' ')}Q${p.join(' ')} ${e.map(v => v.toFixed(1)).join(' ')}`; } return d + 'Z'; };

const glow = (id, x, y, r) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${r}"><stop offset="0" stop-color="#fff0b8"/><stop offset=".22" stop-color="#ffc06a"/><stop offset=".45" stop-color="#ff7d5a"/><stop offset=".72" stop-color="#e0559f" stop-opacity=".7"/><stop offset="1" stop-color="#7a5af0" stop-opacity="0"/></radialGradient>`;
const eyesAt = (x, y, dx, w, h, col, glint) => [-1, 1].map(s => `<rect x="${x + s * dx - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${w / 2}" fill="${col}"/>`).join('') + (glint ? [-1, 1].map(s => `<circle cx="${x + s * dx - w * .12}" cy="${y - h * .24}" r="${w * .24}" fill="#fff"/>`).join('') : '');
const smile = (x, y, w, sw, col) => `<path d="M${x - w} ${y}Q${x} ${y + w * 1.15} ${x + w} ${y}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`;

// ---------- A: หน้าผลึก (มาสคอตเหลือแค่ตัวผลึกกับหน้า) ----------
const GEM = [[256, 26], [416, 186], [416, 344], [338, 482], [174, 482], [96, 344], [96, 186]], GEMR = [24, 30, 34, 34, 34, 34, 30];
const FRONT = [[256, 116], [356, 216], [356, 356], [304, 482], [208, 482], [156, 356], [156, 216]];
const arc = (x, y, w, h, sw) => `<path d="M${x - w} ${y}Q${x} ${y - h} ${x + w} ${y}" fill="none" stroke="${C.k}" stroke-width="${sw}" stroke-linecap="round"/>`;
export const MOOD = {
  think: eyesAt(250, 274, 47, 40, 80, C.k, false) + [-1, 1].map(s => `<circle cx="${250 + s * 47 - 6}" cy="250" r="10" fill="#fff"/>`).join('') + `<path d="M244 344H268" stroke="${C.k}" stroke-width="9" stroke-linecap="round"/>`,
  work: eyesAt(256, 296, 47, 42, 52, C.k, false) + [-1, 1].map(s => `<circle cx="${256 + s * 47 - 5}" cy="288" r="8.5" fill="#fff"/><path d="M${256 + s * 30} 255 ${256 + s * 66} 250" stroke="${C.k}" stroke-width="8" stroke-linecap="round"/>`).join('') + smile(256, 344, 11, 9, C.k),
  done: arc(209, 296, 22, 38, 13) + arc(303, 296, 22, 38, 13) + `<path d="M234 332H278Q276 364 256 364 236 364 234 332Z" fill="${C.k}"/><path d="M243 354Q256 344 269 354 264 364 256 364 248 364 243 354Z" fill="#ff8fb8"/>`,
  sleep: arc(209, 288, 22, -24, 11) + arc(303, 288, 22, -24, 11) + `<circle cx="256" cy="346" r="8" fill="${C.k}"/>`,
};
export function face({ mono = null, small = false, mouth = true, mood = 'idle', blink = 0 } = {}) {
  const i = 'a' + ++uid, body = round(GEM, GEMR);
  if (mono) return `<defs><mask id="${i}m"><path d="${body}" fill="#fff"/><path d="M256 0V116L156 216V356L210 488M256 116 356 216V356L302 488M80 182 156 216M432 182 356 216M80 342 156 356M432 342 356 356" stroke="#000" stroke-width="${small ? 0 : 12}" fill="none" stroke-linejoin="round"/>${eyesAt(256, small ? 290 : 286, small ? 50 : 47, small ? 50 : 40, small ? 90 : 80, '#000')}${small ? '' : smile(256, 346, 15, 11, '#000')}</mask></defs><rect width="512" height="512" fill="${mono}" mask="url(#${i}m)"/>`;
  return `<defs><clipPath id="${i}c"><path d="${body}"/></clipPath><clipPath id="${i}d"><path d="${P(FRONT)}"/></clipPath>${lg(i + 'f', 256, 116, 256, 490, [0, '#aab4ff'], [.38, '#7680f7'], [1, '#4b4fe0'])}${glow(i + 'g', 256, 500, 168)}</defs>
  <g clip-path="url(#${i}c)"><path d="M0 0H256V512H0Z" fill="#35bfe6"/><path d="M256 0H512V512H256Z" fill="${C.g}"/><path d="M256 0V116L156 216 80 182z" fill="#b6ecfa"/><path d="M256 0V116L356 216 432 182z" fill="#f58ac8"/><path d="M90 344 156 356 208 482H100z" fill="#128fbd"/><path d="M422 344 356 356 304 482H412z" fill="#8f2388"/><path d="${P(FRONT)}" fill="url(#${i}f)"/><g clip-path="url(#${i}d)"><circle cx="256" cy="500" r="168" fill="url(#${i}g)"${mood === 'sleep' ? ' opacity=".45"' : ''}/></g>${small ? '' : `<path d="M256 116 156 216V356L208 482M256 116 356 216V356L304 482" fill="none" stroke="#fff" stroke-opacity=".42" stroke-width="4" stroke-linejoin="round"/>`}</g>${mood !== 'idle' ? MOOD[mood] : eyesAt(256, small ? 290 : 286, small ? 50 : 47, small ? 50 : 40, (small ? 90 : 80) * Math.max(.13, 1 - blink), C.k, !small && blink < .3) + (mouth && !small ? smile(256, 344, 14, 9, C.k) : '')}`;
}

// ตัวเต็ม: เพิ่มมือกับเท้า · viewBox -70 -30 652 620
export function full({ mood = 'idle', wave = false, blink = 0, lift = 0, sway = 0, up = 0, jump = 0 } = {}) {
  const hand = (x, y, r, c, d) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="${round([[0, -46], [30, -14], [18, 44], [-18, 44], [-30, -14]], 12)}" fill="${c}"/><path d="M0 -38 24 -14Q28 -9 27 -3L19 34Q17 44 8 44H0Z" fill="${d}" opacity=".6"/></g>`;
  const foot = (x, c) => `<path d="${round([[x - 38, 500], [x + 38, 500], [x + 46, 536], [x - 46, 536]], [10, 10, 14, 14])}" fill="${c}"/>`;
  return `<g transform="translate(0 ${-jump * .72})">` + foot(196, '#3a3fc4') + foot(316, '#7c1f7d') + '</g>' + `<g transform="translate(0 ${-lift})">` + face({ mood, blink }) + hand(38, wave ? 210 : 366 - up + sway, wave ? -24 : 12 - up * .22, '#7fdcf3', '#35bfe6') + hand(474, 366 - up - sway, -12 + up * .22, '#ee6fb4', C.g) + '</g>';
}

// ---------- B: K มีชีวิต (ผลึก = ก้าน แขนกับขา = เส้นเฉียงของตัว K) ----------
export function kay({ mono = null, small = false, arm = 'color' } = {}) {
  const i = 'b' + ++uid, X = 158, st = [[X, 30], [X + 104, 134], [X + 104, 392], [X + 58, 482], [X - 58, 482], [X - 104, 392], [X - 104, 134]], fr = [[X, 92], [X + 62, 154], [X + 62, 400], [X + 34, 482], [X - 34, 482], [X - 62, 400], [X - 62, 154]];
  const U = round([[284, 290], [284, 188], [408, 64], [510, 64]], [12, 18, 18, 12]), D = round([[304, 310], [362, 252], [515, 482], [419, 482]], [14, 14, 12, 18]);
  const ex = small ? 34 : 31, ew = small ? 36 : 29, eh = small ? 74 : 60, ey = 214;
  if (mono) return `<defs><mask id="${i}m"><rect width="512" height="512" fill="#fff"/>${eyesAt(X, ey, ex, ew, eh, '#000')}${small ? '' : smile(X, 262, 11, 8, '#000')}</mask></defs><g fill="${mono}" mask="url(#${i}m)"><path d="${round(st, [18, 22, 26, 26, 26, 26, 22])}"/><path d="${U}"/><path d="${D}"/></g>`;
  const au = arm === 'color' ? `url(#${i}u)` : arm, ad = arm === 'color' ? `url(#${i}v)` : arm;
  return `<defs><clipPath id="${i}c"><path d="${round(st, [18, 22, 26, 26, 26, 26, 22])}"/></clipPath><clipPath id="${i}d"><path d="${P(fr)}"/></clipPath>${lg(i + 'f', X, 92, X, 490, [0, '#aab4ff'], [.4, '#7680f7'], [1, '#4b4fe0'])}${lg(i + 'u', 282, 270, 490, 64, [0, '#7680f7'], [1, C.g])}${lg(i + 'v', 320, 290, 460, 482, [0, '#4b4fe0'], [1, '#35bfe6'])}${glow(i + 'g', X, 498, 140)}</defs>
  <path d="${U}" fill="${au}"/><path d="${D}" fill="${ad}"/><g clip-path="url(#${i}c)"><path d="M0 0H${X}V512H0Z" fill="#35bfe6"/><path d="M${X} 0H512V512H${X}Z" fill="${C.g}"/><path d="M${X} 0V92L${X - 62} 154 ${X - 120} 128z" fill="#b6ecfa"/><path d="M${X} 0V92L${X + 62} 154 ${X + 120} 128z" fill="#f58ac8"/><path d="M${X - 110} 390 ${X - 62} 400 ${X - 34} 482H40z" fill="#128fbd"/><path d="M${X + 110} 390 ${X + 62} 400 ${X + 34} 482H280z" fill="#8f2388"/><path d="${P(fr)}" fill="url(#${i}f)"/><g clip-path="url(#${i}d)"><circle cx="${X}" cy="498" r="140" fill="url(#${i}g)"/></g></g>${eyesAt(X, ey, ex, ew, eh, C.k, !small)}${small ? '' : smile(X, 260, 11, 7, C.k)}`;
}

// ---------- C: ผลึกจุดไฟ 16 ช่อง (มาสคอตตัวจริงย่อให้ลงตารางไอคอนพอดี) ----------
export const PIX = [
  '.......bG.......',
  '......bbGG......',
  '.....bcddGg.....',
  '....bcddddGg....',
  '...bcddddddGg...',
  '..bcddddddddGg..',
  '..bcddddddddgg..',
  '..bcdkkddkkdgg..',
  '..ccdkkddkkdgg..',
  '..ccdkkddkkdgg..',
  '..ccrddkkddrgg..',
  '..ccddddddddgg..',
  '..ccddddddddgg..',
  '...cddyyyyddg...',
  '...cdyyyyyydg...',
  '....yyyyyyyy....'];
const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mx = (a, b, t) => { const A = hx(a), B = hx(b); t = Math.max(0, Math.min(1, t)); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export function pixel({ mono = null, gap = .1, glint = true } = {}) {
  const u = 512 / 17, off = .5, g = gap * u; let s = '';
  const col = (ch, x, y) => ch === 'b' ? mx('#e2f8ff', '#a9e6f8', y / 7) : ch === 'c' ? mx('#6fd3f1', '#128fbd', (y - 2) / 12) : ch === 'G' ? mx('#ffc0e2', '#f07abf', y / 6) : ch === 'g' ? mx('#e8559f', '#7c1f7d', (y - 3) / 11) : ch === 'd' ? mx('#bcc4ff', y > 10 ? '#4b4fe0' : '#7f88fa', y > 10 ? .55 + (y - 11) * .15 : (y - 2) / 9) : ch === 'k' ? C.k : ch === 'r' ? '#ffa9cf' : mx(mx('#fff0b8', '#ffb765', Math.abs(x - 7.5) / 4), '#ff7d5a', (15 - y) / 2);
  PIX.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '.' || (mono && ch === 'k')) return; const f = mono || (glint && y === 7 && (x === 5 || x === 9) ? '#fff' : col(ch, x, y)); s += `<rect x="${((x + off) * u + g / 2).toFixed(2)}" y="${((y + off) * u + g / 2).toFixed(2)}" width="${(u - g).toFixed(2)}" height="${(u - g).toFixed(2)}" rx="${(gap * 14).toFixed(1)}" fill="${f}"/>`; })); return s;
}
export const svg = (inner, s = 512, bg = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${s}" height="${s}">${bg}${inner}</svg>`;
export const tile = (inner, fill = C.tile, k = .74, r = 116) => `<rect width="512" height="512" rx="${r}" fill="${fill}"/><g transform="translate(256 256) scale(${k}) translate(-256 -256)">${inner}</g>`;

import { readFileSync } from 'node:fs'; const GL = JSON.parse(readFileSync(new URL('./glyphs.json', import.meta.url)));
// ตัวหนังสือ: วางฐานที่ y=0 สูงตัวใหญ่ = cap · คืน { d, w } หน่วย 1000
export function word(txt, track = -18) { let x = 0, d = ''; for (const c of txt) { d += `<path transform="translate(${x} 0)" d="${GL[c].d}"/>`; x += GL[c].w + track; } return { d, w: x - track, cap: GL.cap, x: GL.x }; }
