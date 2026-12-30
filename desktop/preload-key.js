// สะพานของหน้าต่างใส่คีย์ API (key.html ไฟล์ในแอปเท่านั้น): main ตรวจว่าเรียกจากหน้าต่างนี้ แล้วส่งคีย์เข้าโปรแกรม Codex ทาง stdin
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('keyBridge', { save: k => ipcRenderer.invoke('key:save', String(k || '')), close: () => ipcRenderer.invoke('key:close'), fit: h => ipcRenderer.invoke('key:fit', Number(h) || 0) });
