// โค้ดเฉพาะแอปมือถือ (Capacitor บน Android) · app.js โหลดไฟล์นี้เมื่อรันในแอปเท่านั้น
// ปลั๊กอินที่ใช้: App, Browser, Filesystem, Share, SpeechRecognition (ดู mobile/package.json)
(() => {
  const P = window.Capacitor?.Plugins || {}, say = (m, k, o) => typeof toast === 'function' && toast(m, k, o);
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

  // 1) ล็อกอิน Google/LINE: Google ไม่ให้ล็อกอินใน WebView จึงเปิดในเบราว์เซอร์ของเครื่อง แล้วรับตั๋วกลับทางลิงก์ dev.hypatir.kyber://auth
  document.addEventListener('click', async e => {
    const a = e.target.closest?.('a[href]'); if (!a || !P.Browser || !/^\/api\/oauth\/(google|line)$/.test(new URL(a.href, location.href).pathname)) return;
    e.preventDefault();
    const v = hex(crypto.getRandomValues(new Uint8Array(24))), u = new URL(a.href, location.href); localStorage.setItem('appv', v);
    u.searchParams.set('app', hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))));
    P.Browser.open({ url: u.href });
  }, true);
  const authBack = url => {
    let q; try { const u = new URL(url); if (u.protocol !== 'dev.hypatir.kyber:') return; q = u.searchParams; } catch { return; }
    const t = q.get('t') || '', mfa = q.get('mfa') || '', key = t || mfa;
    if (!/^[\w-]{16,200}$/.test(key) || localStorage.getItem('appt') === key) return; // ลิงก์เปิดแอปค้างอยู่ทุกครั้งที่โหลดหน้า: ใช้ครั้งเดียว
    localStorage.setItem('appt', key); P.Browser?.close?.().catch?.(() => {});
    location.href = mfa ? '/login?mfa=' + encodeURIComponent(mfa) : `/handoff?next=%2Fchat&t=${t}&v=${localStorage.getItem('appv') || ''}`;
  };
  P.App?.addListener?.('appUrlOpen', d => authBack(d?.url));
  P.App?.getLaunchUrl?.().then(r => r?.url && authBack(r.url)).catch(() => {});

  // 2) ปุ่มย้อนกลับของเครื่อง: ปิดของที่เปิดทับอยู่ก่อน (แผ่น · แถบคำสั่ง · แถบแชตด้านข้าง) → ย้อนหน้า → พับแอป
  P.App?.addListener?.('backButton', ({ canGoBack }) => {
    const s = document.querySelector('.sheet-bg:not(.out)'); if (s) return s.querySelector('.x')?.click();
    const k = document.querySelector('#cmdk'); if (k) return k.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    if (document.querySelector('#side.open') && typeof closeSide === 'function') return closeSide();
    if (canGoBack) history.back(); else P.App.minimizeApp?.();
  });

  // 3) บันทึกไฟล์: WebView ไม่ดาวน์โหลดลิงก์ blob ให้ จึงเขียนลงโฟลเดอร์ Download เอง (เขียนไม่ได้ = เปิดแผ่นแชร์ให้เลือกที่เก็บ)
  const blobs = new Map(), mk = URL.createObjectURL, rv = URL.revokeObjectURL;
  URL.createObjectURL = o => { const u = mk.call(URL, o); if (o instanceof Blob) blobs.set(u, o); return u; };
  URL.revokeObjectURL = u => { setTimeout(() => blobs.delete(u), 60000); rv.call(URL, u); };
  const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
  async function save(a) {
    const name = (a.getAttribute('download') || 'kyber-file').replace(/[\\/:*?"<>|]+/g, '_'), href = a.href;
    try {
      const data = /^data:[^,]*;base64,/.test(href) ? href.slice(href.indexOf(',') + 1) : await b64(blobs.get(href) || await (await fetch(href)).blob());
      try { await P.Filesystem.writeFile({ path: 'Download/' + name, data, directory: 'EXTERNAL_STORAGE', recursive: true }); say('บันทึกแล้วในโฟลเดอร์ Download · ' + name, 'ok', { ms: 6000 }); }
      catch { const r = await P.Filesystem.writeFile({ path: name, data, directory: 'CACHE' }); await P.Share.share({ files: [r.uri] }); }
    } catch (x) { say('บันทึกไฟล์ไม่สำเร็จ: ' + (x?.message || x), 'bad'); }
  }
  const mine = a => P.Filesystem && a?.hasAttribute?.('download') && (/^(blob|data):/.test(a.href) || new URL(a.href, location.href).origin === location.origin);
  const click0 = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { return mine(this) ? void save(this) : click0.call(this); };
  document.addEventListener('click', e => { const a = e.target.closest?.('a[download]'); if (mine(a)) { e.preventDefault(); save(a); } }, true);

  // 4) พิมพ์ด้วยเสียง / โหมดเสียง: WebView ไม่มี SpeechRecognition จึงครอบตัวรู้จำเสียงของ Android ให้หน้าตาเหมือนของเบราว์เซอร์
  if (P.SpeechRecognition && !window.SpeechRecognition && !window.webkitSpeechRecognition) window.webkitSpeechRecognition = class {
    constructor() { this.lang = 'th-TH'; this.interimResults = true; }
    _emit(fin) { if (this._txt) this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: this._txt, confidence: 1 }], { isFinal: fin })] }); }
    _end() { if (!this._on) return; this._on = false; (this._h || []).forEach(h => h?.remove?.()); this._emit(true); this.onend?.(); }
    async start() {
      const S = P.SpeechRecognition, t0 = Date.now(); this._on = true; this._txt = ''; this._pop = false;
      try {
        const p = await S.requestPermissions(); if (p.speechRecognition !== 'granted') throw Object.assign(new Error('denied'), { error: 'not-allowed' });
        this._h = [await S.addListener('partialResults', d => { this._txt = d?.matches?.[0] || this._txt; this._emit(false); }),
          await S.addListener('listeningState', d => { if (d?.status === 'stopped') setTimeout(() => this._quiet(t0), 700); })]; // ผลสุดท้ายมาหลังสถานะ "หยุด" เล็กน้อย
        this.onstart?.();
        await S.start({ language: this.lang, partialResults: true, popup: false, maxResults: 1 });
      } catch (x) { if (this._on) this.onerror?.({ error: x?.error || 'no-speech', message: String(x?.message || x) }); this._end(); }
    }
    // ตัวฟังแบบเงียบล้มทันทีโดยไม่บอกสาเหตุในบางเครื่อง: เปิดหน้าต่างฟังของระบบแทน (มีหน้าจอและข้อความผิดพลาดของมันเอง)
    _quiet(t0) {
      if (!this._on || this._pop) return;
      if (this._txt || Date.now() - t0 > 2500) { if (!this._txt) this.onerror?.({ error: 'no-speech' }); return this._end(); }
      this._pop = true;
      P.SpeechRecognition.start({ language: this.lang, partialResults: false, popup: true, maxResults: 1 })
        .then(r => { this._txt = r?.matches?.[0] || ''; }, x => say('พิมพ์ด้วยเสียงใช้ไม่ได้บนเครื่องนี้: ' + (x?.message || x), 'bad')).then(() => this._end());
    }
    stop() { this._pop = true; P.SpeechRecognition.stop().catch(() => {}); setTimeout(() => this._end(), 700); }
    abort() { this.onend = null; this.stop(); }
  };

  // 6) แจ้งเตือน (FCM): ปลั๊กอินมีเฉพาะ APK ที่ build พร้อม google-services.json · ปุ่มเปิด/ปิดใช้ของเดิมในหน้าบัญชี (pushState/enablePush/disablePush ใน app.js)
  const PN = P.PushNotifications;
  if (PN) {
    const post = (m, token) => api('/push/fcm', { method: m, body: { token } });
    PN.addListener('registration', t => { if (!t?.value) return; localStorage.setItem('fcmt', t.value); if (localStorage.getItem('fcmon') === '1') post('POST', t.value).catch(() => {}); });
    PN.addListener('pushNotificationActionPerformed', a => { const u = a?.notification?.data?.url; if (typeof u === 'string' && /^\/(?![/\\])/.test(u)) location.href = u; });
    window.nativePush = {
      state: async () => localStorage.getItem('fcmon') === '1' && (await PN.checkPermissions()).receive === 'granted',
      on: async () => { if ((await PN.requestPermissions()).receive !== 'granted') throw new Error('ไม่ได้รับอนุญาตให้แจ้งเตือน เปิดได้ที่การตั้งค่าแอปของเครื่อง'); localStorage.setItem('fcmon', '1'); await PN.register(); },
      off: async () => { localStorage.setItem('fcmon', '0'); const t = localStorage.getItem('fcmt'); if (t) await post('DELETE', t).catch(() => {}); },
    };
    if (localStorage.getItem('fcmon') === '1') PN.checkPermissions().then(p => p.receive === 'granted' && PN.register()).catch(() => {}); // โทเคนเปลี่ยนได้: ลงทะเบียนซ้ำทุกครั้งที่เปิดแอป
  }

  // 5) ชวนอัปเดตเมื่อมี APK ใหม่ (เช็กไม่เกิน 6 ชม. ครั้ง)
  setTimeout(async () => {
    try {
      if (Date.now() - (+localStorage.getItem('appupd') || 0) < 6 * 3600e3) return;
      const [i, r] = await Promise.all([P.App.getInfo(), fetch('/api/app/android').then(x => x.json())]); localStorage.setItem('appupd', Date.now());
      const big = r.build >= 1e4, os = +(navigator.userAgent.match(/Android (\d+)/) || [])[1]; if (!(r.build > +i.build) || big && os < 7) return; // แอป 2.0 (เลข 10000 ขึ้นไป) ต้องใช้ Android 7: เครื่องเก่ากว่านั้นลงไม่ได้ จึงไม่ชวน
      say(big && +i.build < 1e4 ? L4('แอป Kyber 2.0 มาแล้ว · ลงทับแอปนี้ได้ แชตยังอยู่ครบ · 76 MB · แตะเพื่อดาวน์โหลด', 'The new Kyber app 2.0 is ready · installs over this one, your chats stay · 76 MB · tap to download') : L4('มีแอป Kyber เวอร์ชันใหม่ · แตะเพื่อดาวน์โหลด', 'A new version of the Kyber app is ready · tap to download'), '', { ms: 15000, onClick: () => P.Browser.open({ url: location.origin + '/download/android' }) });
    } catch { /* ออฟไลน์หรือปลั๊กอินไม่พร้อม: ข้าม */ }
  }, 5000);
})();
