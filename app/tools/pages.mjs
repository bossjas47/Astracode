// หน้าเว็บทุกหน้าที่แอปเปิด ใน WebView จริงของ emulator: เปิดได้ ล็อกอินแล้ว ปุ่มย้อนกลับพากลับแอป และเชื่อมบริการอื่นไม่เปิดในแอป
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { adb, dump, find, inked, lab, launch, PKG, scrollTo, see, seen, sh, shot, sleep, tap, until } from './device.mjs';

const ROWS = [['Code', '/code'], ['OpenDex', '/dex'], ['My sites', '/sites'], ['Real jobs', '/try'], ['Arena', '/arena'], ['Meeting notes', '/meetings'], ['My files', '/chat'], ['Videos and pictures', '/studio'], ['Archive and bin', '/chat'], ['API', '/developers'], ['Coding tools', '/coding'], ['Model prices', '/pricing'], ['Email, password and team', '/account'], ['Privacy and terms', '/terms'], ['Contact us', '/support'], ["What's new", '/blog'], ['System status', '/status']];
const REAL = 0.05; // เนื้อหาตั้งต้นก่อนหน้าจริงขึ้น (หัวเรื่องกับหนึ่งย่อหน้า) กินจอราว 3% หน้าจริงที่โล่งที่สุดราว 8%
export async function pages({ note, out }) {
  const bad = [];
  const front = () => /ResumedActivity[^\n]*dev\.hypatir\.kyber\//.test(sh('dumpsys activity activities'));
  const alive = () => adb('shell', 'echo ok').trim() === 'ok';
  const home = async () => { sh('am force-stop ' + PKG); launch(); await see('#composer', 40e3); await tap('#menu'); await tap('#nav-me'); await see('#topup', 20e3); };
  await home();
  for (const [title, path] of [['topup', '/plans'], ['plan', '/plans'], ['my-tools', '/chat'], ['skills', '/chat'], ...ROWS]) {
    const id = /^[a-z-]+$/.test(title) ? '#' + title : title, from = Date.now();
    try {
      if (!find(dump(), id)) await scrollTo(id, 14);
      if (title === 'skills') { await tap(id); await sleep(900); } adb('logcat', '-b', 'main', '-c'); await tap(title === 'skills' ? 'Create or edit skills' : id); await until('หน้าโหลดเสร็จ', () => lab('web-loaded')[0], 25e3); await sleep(3000); let ink = inked(); for (let i = 0; i < 12 && ink < REAL; i++) { await sleep(1500); ink = inked(); } shot('p-' + title.toLowerCase().replace(/[^a-z]+/g, '-'));
      const asked = seen().filter(r => r.at >= from && r.from === 'webview'), page = asked.find(r => r.path === path), me = asked.filter(r => r.path === '/api/me');
      if (page?.status !== 200) throw new Error('หน้าไม่เปิด ' + (page?.status ?? 'ไม่มีคำขอ')); if (!me.some(r => r.status === 200 && r.cookie)) throw new Error('ไม่ได้ล็อกอิน');
      if (!front()) throw new Error('แอปหลุดออกไปหน้าอื่นของเครื่อง');
      if (ink < REAL) throw new Error(ink < 0.004 ? 'หน้าโหลดแล้วแต่จอว่าง' : 'บนจอยังเป็นเนื้อหาตั้งต้นของเว็บ');
      for (let i = 0; i < 4 && !lab('web-closed')[0]; i++) { sh('input keyevent KEYCODE_BACK'); await sleep(1300); } if (!lab('web-closed')[0]) throw new Error('กดย้อนกลับแล้วไม่กลับแอป');
      console.log('✓', title, Math.round((Date.now() - from) / 1000) + ' วินาที · มีเนื้อหา ' + Math.round(ink * 100) + '% ของจอ');
    } catch (e) { console.log('✗', title, e.message); bad.push(title + ': ' + String(e.message).split('\n')[0].slice(0, 120)); if (!alive()) { bad.push('emulator ปิดตัวเอง'); break; } shot('p-failed-' + bad.length); writeFileSync(join(out, `p-failed-${bad.length}.txt`), adb('logcat', '-d', '-b', 'main,system,events,crash', '-t', '6000').split('\n').filter(l => /kyber|ActivityManager|ActivityTaskManager|lowmemory|lmkd|am_|chromium|DEBUG|libc/i.test(l)).slice(-900).join('\n')); writeFileSync(join(out, `p-failed-${bad.length}.xml`), dump()); await home().catch(() => {}); }
  }
  note(`หน้าเว็บ ${ROWS.length + 4} หน้าใน WebView: เปิดได้ ล็อกอินแล้ว ย้อนกลับถึงแอป`, !bad.length, bad.join(' · '));
}
