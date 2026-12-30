// หน้าต่างใส่คีย์ API ของ Codex (key.html): คีย์อยู่ในช่องนี้จนกดบันทึก แล้วส่งให้โปรแกรม Codex ครั้งเดียว
'use strict';
const q = new URLSearchParams(location.search), th = q.get('lang') !== 'en', $ = id => document.getElementById(id), T = (a, b) => th ? a : b;
document.documentElement.lang = th ? 'th' : 'en'; if (q.get('dark')) document.documentElement.dataset.theme = 'dark';
$('h').textContent = T('API key ของ OpenAI สำหรับ ', 'OpenAI API key for ') + (q.get('label') || 'Codex');
$('p').textContent = T('คีย์ถูกส่งตรงเข้าโปรแกรม Codex ในเครื่องนี้ Kyber ไม่เก็บและไม่ส่งไปที่อื่น ค่าใช้จ่ายคิดกับบัญชี API ของคุณที่ OpenAI', 'The key goes straight to the Codex program on this computer. Kyber does not store it or send it anywhere. OpenAI charges the use to your API account.');
$('l').textContent = T('คีย์', 'Key'); $('no').textContent = T('ยกเลิก', 'Cancel'); $('yes').textContent = T('ใช้คีย์นี้', 'Use this key'); $('k').placeholder = 'sk-…';
const fit = () => window.keyBridge.fit($('f').getBoundingClientRect().height), say = (t, st) => { $('s').textContent = t; if (st) $('s').dataset.st = st; else delete $('s').dataset.st; fit(); };
document.fonts.ready.then(fit);
$('no').onclick = () => window.keyBridge.close(); addEventListener('keydown', e => { if (e.key === 'Escape') window.keyBridge.close(); });
$('f').onsubmit = async e => {
  e.preventDefault(); const k = $('k').value.trim(); if (!/^sk-[\w-]{16,}$/.test(k)) { say(T('คีย์ของ OpenAI ขึ้นต้นด้วย sk-', 'An OpenAI key starts with sk-'), 'bad'); return $('k').focus(); }
  $('yes').disabled = true; say(T('กำลังส่งให้ Codex…', 'Handing it to Codex…')); const r = await window.keyBridge.save(k).catch(() => null); $('yes').disabled = false;
  if (r?.ok) { $('k').value = ''; say(T('ใช้ได้แล้ว', 'Ready to use'), 'ok'); } else say(T('Codex ไม่รับคีย์นี้: ', 'Codex did not take the key: ') + (r?.error || ''), 'bad');
};
