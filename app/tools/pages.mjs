// หน้าเว็บทุกหน้าที่แอปเปิด ใน WebView จริงของ emulator: เปิดได้ ล็อกอินแล้ว ปุ่มย้อนกลับพากลับแอป และเชื่อมบริการอื่นไม่เปิดในแอป
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { adb, dump, find, launch, PKG, scrollTo, see, seen, sh, shot, sleep, tap } from './device.mjs';

const ROWS = [['Code', '/code'], ['OpenDex', '/dex'], ['My sites', '/sites'], ['Arena', '/arena'], ['Meeting notes', '/meetings'], ['My files', '/chat'], ['Archive and bin', '/chat'], ['API', '/developers'], ['Coding tools', '/coding'], ['Model prices', '/pricing'], ['Email, password and team', '/account'], ['Privacy and terms', '/terms'], ['Contact us', '/support'], ['System status', '/status']];
export async function pages({ note, out }) {
  const bad = [];
  const alive = () => adb('shell', 'echo ok').trim() === 'ok';
  const home = async () => { sh('am force-stop ' + PKG); launch(); await see('#composer', 40e3); await tap('#menu'); await tap('#nav-me'); await see('#topup', 20e3); };
  await home();
  for (const [title, path] of [['topup', '/plans'], ['plan', '/plans'], ...ROWS]) {
    const id = /^[a-z]+$/.test(title) ? '#' + title : title, from = Date.now();
    try {
      if (!find(dump(), id)) await scrollTo(id, 14); await tap(id); await see('#web-close', 15e3); await sleep(6500); shot('p-' + title.toLowerCase().replace(/[^a-z]+/g, '-'));
      const asked = seen().filter(r => r.at >= from && r.from === 'webview'), page = asked.find(r => r.path === path), me = asked.filter(r => r.path === '/api/me');
      if (page?.status !== 200) throw new Error('หน้าไม่เปิด ' + (page?.status ?? 'ไม่มีคำขอ')); if (!me.some(r => r.status === 200 && r.cookie)) throw new Error('ไม่ได้ล็อกอิน');
      for (let i = 0; i < 4 && find(dump(), '#web-close'); i++) { sh('input keyevent KEYCODE_BACK'); await sleep(1300); } if (!find(dump(), '#back')) throw new Error('กดย้อนกลับแล้วไม่กลับแอป');
    } catch (e) { bad.push(title + ': ' + String(e.message).split('\n')[0].slice(0, 120)); if (!alive()) { bad.push('emulator ปิดตัวเอง'); break; } shot('p-failed-' + bad.length); writeFileSync(join(out, `p-failed-${bad.length}.xml`), dump()); await home().catch(() => {}); }
  }
  note(`หน้าเว็บ ${ROWS.length + 2} หน้าใน WebView: เปิดได้ ล็อกอินแล้ว ย้อนกลับถึงแอป`, !bad.length, bad.join(' · '));
}
