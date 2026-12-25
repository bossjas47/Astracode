import { BASE } from './api.ts';

const HOST = BASE.replace(/^https?:\/\//, '');
/** ที่อยู่ที่เปิดในหน้าเว็บของแอปได้: เว็บของเรา และหน้าว่างที่หน้าเว็บสร้างเอง · เทียบโดเมนทั้งคำ kyber.hypatir.dev.evil.com ต้องไม่ผ่าน */
export function inside(url: string): boolean {
  if (url === 'about:blank' || url === 'about:srcdoc' || url.startsWith('blob:' + BASE + '/')) return true;
  const m = /^(https?):\/\/([^/?#]*)(?:[/?#]|$)/i.exec(url);
  return !!m && `${m[1]!.toLowerCase()}://${m[2]!.toLowerCase()}` === BASE && !m[2]!.includes('@') && m[2]!.toLowerCase() === HOST;
}
/** ปลายทางของการแจ้งเตือน → หน้าในแอป · รับเฉพาะเส้นทางของเรา ไม่รับที่อยู่เต็ม */
export function routeOf(url: unknown): { screen: 'chat'; id: number } | { screen: 'jobs' } | { screen: 'web'; path: string } | { screen: 'home' } {
  const u = typeof url === 'string' ? url : '';
  const chat = /^\/chat\?(?:.*&)?id=(\d{1,15})(?:&|$)/.exec(u);
  if (chat) return { screen: 'chat', id: +chat[1]! };
  if (/^\/jobs(?:[?#]|$)/.test(u)) return { screen: 'jobs' };
  return /^\/(?!\/)[\w\-./?=&%]{1,300}$/.test(u) && u !== '/' && !/^\/(?:chat|api|app|handoff)(?:[/?]|$)/.test(u) ? { screen: 'web', path: u } : { screen: 'home' };
}
