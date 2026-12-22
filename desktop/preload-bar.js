// สะพานของแถบสั่งงานลอย (bar.html ไฟล์ในแอปเท่านั้น): main ตรวจว่าเรียกจากหน้าต่างนี้
const { contextBridge, ipcRenderer } = require('electron');
const inv = (ch, ...a) => ipcRenderer.invoke(ch, ...a), on = (ch, f) => ipcRenderer.on(ch, (_, d) => f(d));
contextBridge.exposeInMainWorld('bar', {
  size: h => inv('bar:size', +h || 0), type: () => inv('bar:type'), send: t => inv('bar:send', String(t || '')), stop: () => inv('bar:stop'), answer: (v, at) => inv('bar:answer', String(v), +at || 0),
  close: () => inv('bar:close'), fresh: () => inv('bar:new'), app: () => inv('bar:app'), voice: wav => inv('bar:voice', String(wav || '')),
  onState: f => on('bar:state', f), onPrefs: f => on('bar:prefs', f), onFocus: f => on('bar:focus', f), onTalk: f => on('bar:talk', f),
});
