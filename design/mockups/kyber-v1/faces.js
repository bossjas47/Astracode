// ใบหน้า Dex ของ V1 · แบบเดียวกับเว็บปัจจุบัน (dots.js): วาดครึ่งซ้าย 8 ช่อง สะท้อนเป็นขวา · o = ตัว (หรี่) + = กลาง # = สว่าง · [ชื่อ, มุมบนซ้ายของตาซ้าย 3×3, ภาพ]
// ใช้สองขนาด: face() = เม็ดแก้วเล็ก (SVG) · FACE32() = จุดของโฮโลแกรมใหญ่ (holo.js)
'use strict';
const FACES = {
  crystal: ['Crystal', [4, 6], '.......+|......+o|.....+oo|....+ooo|...+oooo|..+ooooo|.+oooooo|+ooooooo|.+oooooo|..+ooooo|...+oooo|....+ooo|.....+oo|......+o|.......+|........'],
  cat: ['Cat', [3, 6], '........|.+......|.++.....|.+o+..++|.+oo++oo|.+oooooo|+ooooooo|+ooooooo|+ooooooo|+ooooooo|+oooooo#|.+ooooo+|.+oooooo|..++oooo|....++++|........'],
  fox: ['Fox', [3, 6], '+.......|++......|+o+.....|+oo+..++|+ooo++oo|+ooooooo|+ooooooo|+ooooooo|.+oooooo|.+++oooo|..+++ooo|...+++oo|....+++o|.....++#|......+#|........'],
  rabbit: ['Rabbit', [3, 7], '..++....|.+oo+...|.+oo+...|.+oo+...|.+oo+...|.+oo+...|..+oo+++|.+oooooo|.+oooooo|+ooooooo|+ooooooo|+oooooo#|.+ooooo+|.+oooooo|..++++++|........'],
  owl: ['Owl', [3, 5], '.+......|.++.....|.+o+++++|.+oooooo|+o++++oo|+o+...+o|+o+...+o|+o+...+o|+o++++oo|+oooooo#|+oooooo#|+oo+oo+o|.+oooooo|.+oo+oo+|..+ooooo|...+++++'],
  bear: ['Bear', [3, 6], '..++....|.+oo+...|.+ooo+++|.+oooooo|..+ooooo|.+oooooo|.+oooooo|+ooooooo|+ooooooo|+ooooo++|+oooo++#|+oooo+++|.+oooo++|.+oooooo|..++oooo|....++++'],
  panda: ['Panda', [2, 6], '.##.....|####....|####.+++|.##+++++|..++++++|.+++++++|.+ooo+++|+oooo+++|+oooo+++|+ooo++++|++++++##|+++++++#|.+++++++|..++++++|....++++|........'],
  frog: ['Frog', [2, 2], '........|..+++...|.+ooo+..|.+ooo+..|.+ooo+++|.+oooooo|+ooooooo|+ooooooo|+ooooooo|+o#ooooo|+oo#####|.+oooooo|..+ooooo|...+++++|........|........'],
  penguin: ['Penguin', [3, 5], '....++++|..++oooo|.+oooooo|.+oo++oo|.+o++++o|.+o+++++|.+o+++++|.+o+++++|.+o+++##|.+o++++#|+oo+++++|+oo+++++|+oo+++++|.+oo++++|..++++++|...##...'],
  octopus: ['Octopus', [3, 5], '....++++|..++oooo|.+oooooo|.+oooooo|+ooooooo|+ooooooo|+ooooooo|+ooooooo|.+oooooo|.+oooooo|..+ooooo|.+oo+oo+|+o++.+o.|+o+.+oo.|.++.+o+.|....++..'],
  ghost: ['Ghost', [3, 5], '....++++|..++oooo|.+oooooo|.+oooooo|+ooooooo|+ooooooo|+ooooooo|+ooooooo|+ooooooo|+ooooooo|+ooooooo|+ooooooo|+ooooooo|+oo+oo+o|++..++.+|+....+..'],
  dragon: ['Dragon', [3, 6], '#.......|##......|.##...++|.+o+++oo|..+ooooo|.+oooooo|+ooooooo|+ooooooo|+ooooooo|.+oooooo|..+ooooo|..+ooooo|..+oo#oo|...+oooo|...#+#+#|........'],
  robot: ['Robot', [3, 6], '.......#|.......+|..++++++|.+oooooo|.+o+++++|#+o+....|#+o+....|#+o+....|#+o+....|.+o+....|.+o+++++|.+oooooo|.+oo#o#o|.+oooooo|..++++++|........'],
  cyclops: ['Cyclops', [6, 5], '........|..#.....|..++++++|.+oooooo|+oooo+++|+ooo+...|+ooo+...|+ooo+...|+oooo+++|+ooooooo|+ooooooo|+oo#####|.+oooooo|..++++++|...++...|...++...'],
  screen: ['Screen', [3, 4], '........|++++++++|+ooooooo|+o......|+o......|+o......|+o......|+o......|+o......|+ooooooo|++++++#+|.....+oo|.....+oo|..++++++|........|........'],
  astronaut: ['Astronaut', [4, 5], '....++++|..++oooo|.+oo++++|.+o+....|+oo+....|+o+.....|+o+.....|+o+.....|+oo+....|.+o+....|.+oo++++|..++oooo|.+oo++++|+oooooo#|+ooo##o#|+ooooooo'],
  knight: ['Knight', [3, 6], '......##|.....###|...++oo#|..+ooooo|.+oooooo|.+++++++|.+......|.+......|.+......|.+++++++|.+o+o+oo|.+o+o+oo|.+o+o+oo|..+ooooo|...+++++|........'],
  wizard: ['Wizard', [4, 8], '......++|.....+oo|.....+oo|....+o#o|....+ooo|...+oooo|.+++++++|+ooooooo|..+.....|..+.....|..+.....|..++++++|..+++++#|...+++++|....++++|......++'],
};
const EYES = { open: '.##.##.##', wide: '######.##', shut: '....##...', low: '...###...', happy: '.#.#.#...', x: '#.#.#.#.#', half: '....##.##', L: '##.##....', R: '.##.##...', U: '.##......', D: '...##.##.' };
const TONES = { '#ff7a45': '#b55031', '#f5b73b': '#926731', '#a6e14c': '#5c7a1e', '#3fd6a0': '#347469', '#58b7ff': '#386f87', '#8f8bff': '#526697', '#d98cff': '#855890', '#ff7aa2': '#a54e6b' }; // สีสว่าง → สีเข้มคู่กัน
const TNAME = { '#ff7a45': 'Ember', '#f5b73b': 'Amber', '#a6e14c': 'Lime', '#3fd6a0': 'Mint', '#58b7ff': 'Sky', '#8f8bff': 'Iris', '#d98cff': 'Orchid', '#ff7aa2': 'Rose' };
const fullRows = id => FACES[id][2].split('|').map(r => r + [...r].reverse().join(''));
const eyeCells = (id, k, same) => { const [x, y] = FACES[id][1], out = []; for (let i = 0; i < 9; i++) if (EYES[k][i] === '#') { const cx = i % 3, cy = i / 3 | 0; out.push([x + cx, y + cy]); if (id === 'cyclops') { if (cx) out.push([15 - x - cx, y + cy]); } else out.push([same ? 13 - x + cx : 15 - x - cx, y + cy]); } return out; };
const run1 = (x, y, n) => `M${x} ${y}h${n}v1h-${n}z`, fcut = {};
const fcells = (rows, ch) => rows.map((r, y) => [...r.matchAll(new RegExp(`\\${ch}+`, 'g'))].map(m => run1(m.index, y, m[0].length)).join('')).join('');
const fbody = id => fcut[id] ||= (rows => ['o', '+', '#'].map((ch, i) => { const d = fcells(rows, ch); return d ? `<path class="${['bd', 'md', 'hi'][i]}" d="${d}"/>` : ''; }).join(''))(fullRows(id));
// สถานะ: idle ว่าง · think คิด · work ทำอยู่ · ask รอผู้ใช้ · done เพิ่งเสร็จ · sleep พัก · fail ติดปัญหา · '' นิ่ง
function face(id, state = '') {
  const one = id === 'cyclops', ey = (c, k, same) => `<path class="ey ${c}" d="${eyeCells(id, k, same).map(([x, y]) => run1(x, y, 1)).join('')}"/>`;
  const e = { idle: () => ey('a', 'open') + ey('b', 'shut'), think: () => ey('l', 'L', !one) + ey('u', 'U') + ey('r', 'R', !one), work: () => ey('', 'half'), ask: () => ey('', 'wide'), done: () => ey('', 'happy'), sleep: () => ey('', 'low'), fail: () => ey('', 'x') }[state] || (() => ey('', 'open'));
  return `<svg class="pf s-${state || 'still'}" viewBox="-.5 -.5 17 17" aria-hidden="true">${fbody(id)}${e()}</svg>`;
}
// เม็ดแก้วดำที่มีหน้าอยู่ข้างใน: ขอบล่างรับแสงสีของตัวเอง · กำลังทำ = จุดไฟวิ่งรอบ · รอเรา = ป้ายกลมมุมบน
const bead = (d, state = d.st, cls = '') => `<span class="bead ${cls} b-${state || 'still'}" style="--c:${d.c};--k:${TONES[d.c]}">${face(d.f, state)}${state === 'work' || state === 'think' ? '<svg class="orbit" viewBox="0 0 60 60" aria-hidden="true"><rect x="2.500" y="2.500" width="55" height="55" rx="20" pathLength="96"/></svg>' : ''}${state === 'ask' ? '<i class="ping"></i>' : ''}</span>`;
// จุดของโฮโลแกรม 32×32: หนึ่งช่องของหน้า = จุด 2×2 · b = โทน · c = ขนาดจุด
const face32 = {};
const FACE32 = id => face32[id] ||= (() => {
  const rows = fullRows(id), n = 32, on = (i, j) => { const c = rows[j >> 1]?.[i >> 1]; return c && c !== '.' ? 1 : 0; }, cells = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const ch = rows[j >> 1]?.[i >> 1]; if (!ch || ch === '.') continue; cells.push({ u: (i + .5) / n, v: (j + .5) / n, c: { o: .7, '+': .96, '#': 1 }[ch], b: { o: -.27, '+': .05, '#': .3 }[ch], e: clamp((on(i + 1, j) - on(i - 1, j) + on(i, j + 1) - on(i, j - 1)) * .7, -1, 1), h: hash(i, j) }); }
  return { n, id, cells };
})();
const mixc = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const TINTS = {}; // ไล่สีจุดไฟจากสีของ Dex · ธีมสว่างใช้คู่สีเข้ม จึงอ่านออกบนพื้นสว่าง
const tint = (c, m) => TINTS[c + m] ||= { stops: m === 'light' ? [mixc(hex(c), [255, 255, 255], .58), hex(c), mixc(hex(TONES[c]), hex(c), .12), mixc(hex(TONES[c]), [12, 8, 8], .52)] : [mixc(hex(TONES[c]), [0, 0, 0], .56), hex(TONES[c]), hex(c), mixc(hex(c), [255, 255, 255], .72)], off: LOOK[m].off };
