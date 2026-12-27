// ประตูเฟส 3 บน emulator: ส่ง → ล็อกจอ → แจ้ง → แตะ → เห็นคำตอบ และ Agent บนคอมขออนุญาต → อนุญาตจากมือถือ → งานเดินต่อ
// ข้อความแจ้งเตือนเป็นของจริงที่ push.js ส่งไป FCM (เซิร์ฟเวอร์ทดสอบดักไว้) แล้วส่งเข้าเครื่องด้วย broadcast แบบเดียวกับที่บริการของ Google ส่งให้แอป · ช่วงจากเซิร์ฟเวอร์ถึงเครื่องผ่าน Google ไม่ได้ทดสอบที่นี่
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { adb, dump, find, heard, launch, PKG, scrollTo, see, sh, shot, sleep, tap, until } from './device.mjs';

const q = v => `'${String(v).replaceAll("'", `'\\''`)}'`;
export async function notices({ note, call, out, only }) {
  let n = 0;
  const deliver = async (kind, ms = 90e3) => { // รอจนเซิร์ฟเวอร์ส่งแจ้งเตือนชนิดนี้ แล้วส่งเข้าเครื่อง
    const got = []; await until('เซิร์ฟเวอร์ส่งแจ้งเตือน ' + kind, async () => { got.push(...(await call('/outbox')).sent); return got.some(m => m.data.channelId === kind); }, ms);
    for (const { data } of got) sh(`am broadcast -a com.google.android.c2dm.intent.RECEIVE -n ${PKG}/com.google.firebase.iid.FirebaseInstanceIdReceiver ` + Object.entries({ 'google.message_id': `0:test${Date.now()}${++n}`, from: '100000000000', 'google.delivered_priority': 'high', ...data }).map(([k, v]) => `--es ${k} ${q(v)}`).join(' '));
    return got.filter(m => m.data.channelId === kind);
  };
  const shown = () => { const t = sh('dumpsys notification --noredact'); return [...t.matchAll(/NotificationRecord\([^\n]*pkg=dev\.hypatir\.kyber[\s\S]*?(?=NotificationRecord\(|$)/g)].map(m => ({ channel: m[0].match(/Channel[^\n]*mId='([^']+)'/)?.[1] || m[0].match(/channel=(\w+)/)?.[1] || '', title: m[0].match(/android\.title=\w+ \(([^)]*)\)/)?.[1] || '', all: m[0] })); };
  const PIN = '1234'; sh('locksettings set-disabled false'); sh('locksettings set-pin ' + PIN); // เครื่องล็อกด้วยรหัสจริง: เห็นว่าคนอื่นที่หยิบมือถืออ่านอะไรได้บ้าง
  const lock = async () => { sh('input keyevent KEYCODE_SLEEP'); await sleep(2500); }, wake = async () => { sh('input keyevent KEYCODE_WAKEUP'); await sleep(1800); };
  const unlock = async () => { sh('wm dismiss-keyguard'); await sleep(1500); sh('input text ' + PIN); sh('input keyevent KEYCODE_ENTER'); await sleep(2000); };
  const pressNotice = async title => { await unlock(); sh('cmd statusbar expand-notifications'); await sleep(1500); shot('n-shade-' + n); await tap(title, 15e3); };
  const film = async (name, f) => {
    if (!only.test(name)) return;
    const rec = spawn('adb', ['shell', `screenrecord --bit-rate 2000000 --time-limit 175 /sdcard/${name}.mp4`], { stdio: 'ignore' });
    try { note(name, true, await f() || ''); } catch (e) { note(name, false, String(e.message).slice(0, 300)); }
    sh('pkill -INT screenrecord || true'); await sleep(1500); rec.kill(); try { adb('pull', `/sdcard/${name}.mp4`, join(out, name + '.mp4')); } catch { /* อัดไม่ได้ */ }
  };

  await film('11-notice-answer', async () => {
    await call('/outbox'); sh('am force-stop ' + PKG); launch(); await see('#composer'); await sleep(2500);
    const reg = await until('แอปลงทะเบียนรับแจ้งเตือน', async () => (await call('/state')).phones, 40e3);
    await tap('#composer'); sh('input text slow%sanswer%splease'); await tap('#send'); await see(/บรรทัดที่ 2 /, 40e3); await lock();
    const [m] = await deliver('chat_done'); if (/บรรทัด|slow/.test(JSON.stringify(m))) throw new Error('แจ้งเตือนมีเนื้อหาของแชต');
    const got = await until('แจ้งเตือนขึ้น', () => shown().find(x => x.title === m.data.title), 20e3); await wake(); shot('11-lock');
    await pressNotice(m.data.title); await see(/บรรทัดที่ 24 /, 30e3); await sleep(1500); shot('11-answer');
    await until('แจ้งเตือนของแชตที่อ่านแล้วหายไป', () => !shown().some(x => x.title === m.data.title), 15e3);
    return `ลงทะเบียน ${reg} เครื่อง · ช่อง ${got.channel}`;
  });

  await film('12-notice-computer', async () => {
    await call('/outbox'); sh('input keyevent KEYCODE_HOME'); await sleep(1500); sh('am kill ' + PKG); await lock(); // แอปถูกระบบปิดไปแล้ว
    const { chat } = await call('/computer'), [m] = await deliver('needs_you', 30e3); if (/npm (test|run)/.test(JSON.stringify(m))) throw new Error('คำสั่งขึ้นบนหน้าจอล็อก');
    await until('แจ้งเตือนขึ้น', () => shown().find(x => x.title === m.data.title), 20e3); await wake(); shot('12-lock');
    await pressNotice(m.data.title); await see('#see-first', 40e3); await sleep(800); shot('12-ask'); if (find(dump(), '#allow')) throw new Error('กดอนุญาตได้ทั้งที่ยังเห็นคำสั่งไม่ครบ'); await tap('#see-first'); await see(/npm test$/, 10e3); await sleep(600); shot('12-whole'); if ((await call('/computer')).answer) throw new Error('ได้คำตอบก่อนกด');
    await scrollTo('#allow'); await tap('#allow');
    await until('คอมได้คำตอบและทำงานต่อ', async () => (await call('/computer')).continued, 20e3); await sleep(1200); shot('12-allowed');
    return `แชต ${chat} · คำตอบ yes · งานเดินต่อ`;
  });
  // ล็อกแอป: เปิดด้วยรหัสของเครื่อง ปิดแอปแล้วเปิดใหม่ต้องปลดก่อน ยกเลิกแล้วต้องยังเห็นอะไรไม่ได้
  const secret = async () => { await sleep(2500); sh('input text ' + PIN); sh('input keyevent KEYCODE_ENTER'); await sleep(1500); };
  await film('13-lock', async () => {
    sh('am force-stop ' + PKG); launch(); await see('#composer', 40e3); await tap('#menu'); await tap('#nav-me'); await see('#topup', 20e3); await scrollTo('#lock'); await tap('#lock'); await secret(); shot('13-on');
    sh('input keyevent KEYCODE_HOME; am force-stop ' + PKG); await sleep(1500); launch(); await sleep(5000); shot('13-asks'); for (let i = 0; i < 3 && !find(dump(), '#unlock'); i++) { sh('input keyevent KEYCODE_BACK'); await sleep(1500); }
    await see('#unlock', 15e3); shot('13-shut'); if (find(heard(), '#menu') || find(heard(), '#composer')) throw new Error('ล็อกอยู่แต่โปรแกรมอ่านจอยังอ่านแชตข้างใต้ได้');
    await tap('#unlock'); await secret(); await until('ปลดแล้วเห็นแชต', () => { const x = heard(); return find(x, '#menu') && !find(x, '#unlock'); }, 15e3); shot('13-open');
    await tap('#menu'); await tap('#nav-me'); await see('#topup', 20e3); await scrollTo('#lock'); await tap('#lock'); await secret(); return 'เปิด ปลด ยกเลิก และปิด ด้วยรหัสของเครื่อง';
  });
  sh('locksettings clear --old ' + PIN); sh('locksettings set-disabled true');
}
