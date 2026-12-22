// เมาส์ของ AI บนจอจริง: หน้าต่างใสทับทั้งจอ (คลิกทะลุ ไม่รับโฟกัส ไม่ติดในภาพหน้าจอที่ส่งให้ AI) วาดเมาส์สีแยกต่อ agent พร้อมชื่อ
// เครื่องมีเมาส์จริงตัวเดียว: ตัวที่ลอยอยู่คือ "จุดที่ agent ตัวนั้นทำล่าสุด" ไม่ใช่เมาส์ที่กดได้พร้อมกัน
const { hideFromShots } = require('./bar');
const COLORS = ['#ff5a4e', '#3ccf8e', '#f3b45a', '#5aa9ff', '#c084fc', '#f472b6', '#22d3ee', '#a3e635']; // ชุดเดียวกับหน้าแชต (CW_CUR)
const colorOf = id => { if (id === 'main') return '#f2f2f2'; let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; };
const IDLE_MS = 90e3; // ไม่มี agent ขยับนานเท่านี้ = ซ่อนทั้งชั้น
const PAGE = `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;height:100%;overflow:hidden;background:transparent;font:600 12px/1 system-ui,sans-serif}
.c{position:fixed;left:0;top:0;transition:transform .2s cubic-bezier(.2,.8,.2,1),opacity .3s;will-change:transform;filter:drop-shadow(0 2px 5px rgba(0,0,0,.5))}
.c svg{display:block;width:26px;height:26px}
.c b{position:absolute;left:20px;top:22px;padding:5px 9px;border-radius:999px;background:var(--c);color:#0b0b0b;white-space:nowrap;max-width:220px;overflow:hidden;text-overflow:ellipsis}
.c i{position:absolute;left:-14px;top:-14px;width:28px;height:28px;border-radius:50%;border:2px solid var(--c);opacity:0}
.c.hit i{animation:hit .5s ease-out}
@keyframes hit{from{opacity:.9;transform:scale(.3)}to{opacity:0;transform:scale(1.6)}}
@media (prefers-reduced-motion:reduce){.c{transition:none}.c.hit i{animation:none}}
</style><body><script>
const els = new Map();
window.draw = list => {
  const seen = new Set();
  for (const c of list) {
    seen.add(c.id); let el = els.get(c.id);
    if (!el) { el = document.createElement('div'); el.className = 'c'; el.style.setProperty('--c', c.color);
      el.innerHTML = '<i></i><svg viewBox="0 0 24 24"><path d="M3 2l7.5 19 2.6-7.9L21 10.5z" fill="' + c.color + '" stroke="#0b0b0b" stroke-width="1.4" stroke-linejoin="round"/></svg><b></b>';
      document.body.append(el); els.set(c.id, el); }
    el.querySelector('b').textContent = c.name;
    el.style.transform = 'translate(' + c.x + 'px,' + c.y + 'px)';
    if (c.hit) { el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
  }
  for (const [id, el] of els) if (!seen.has(id)) { el.remove(); els.delete(id); }
};
</script>`;

function makeOverlay({ BrowserWindow, screen }) {
  let win = null, ready = null, timer = null; const cur = new Map();
  const close = () => { clearTimeout(timer); timer = null; cur.clear(); const w = win; win = ready = null; if (w && !w.isDestroyed()) w.destroy(); };
  const open = () => {
    if (win && !win.isDestroyed()) return ready;
    const b = screen.getPrimaryDisplay().bounds;
    win = new BrowserWindow({ ...b, show: false, frame: false, transparent: true, resizable: false, movable: false, focusable: false, skipTaskbar: true, hasShadow: false, alwaysOnTop: true, fullscreenable: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } });
    win.setIgnoreMouseEvents(true); // คลิกทะลุไปถึงโปรแกรมข้างล่างเสมอ
    win.setAlwaysOnTop(true, 'screen-saver'); hideFromShots(win); // ไม่ติดในภาพหน้าจอ: AI ไม่เห็นเมาส์ตัวเองบังปุ่ม
    win.setVisibleOnAllWorkspaces?.(true);
    win.on('closed', () => { win = ready = null; });
    const w = win;
    return ready = w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(PAGE)).then(() => { if (!w.isDestroyed()) w.showInactive(); });
  };
  // x,y = จุดบนจอหลัก หน่วย DIP · hit = เล่นวงคลิก
  const point = async (who, x, y, hit = false) => {
    if (!(isFinite(x) && isFinite(y))) return;
    const id = String(who?.id || 'main').slice(0, 40);
    cur.set(id, { id, name: String(who?.name || 'Kyber').slice(0, 40), color: colorOf(id), x: Math.round(x), y: Math.round(y) });
    try {
      await open(); if (!win || win.isDestroyed()) return;
      await win.webContents.executeJavaScript(`draw(${JSON.stringify([...cur.values()].map(c => ({ ...c, hit: hit && c.id === id })))})`);
    } catch { /* วาดไม่ได้ = ไม่มีเมาส์โชว์ งานของ AI ต้องเดินต่อ */ }
    clearTimeout(timer); timer = setTimeout(close, IDLE_MS); timer.unref?.();
  };
  return { point, close, list: () => [...cur.values()] };
}
module.exports = { makeOverlay, colorOf };
