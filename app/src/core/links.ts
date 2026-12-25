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
/** หน้าเว็บในแอปเดินไปที่อื่นเอง: ไปแชต = กลับมาที่แชตของแอป (ไม่ให้มีแชตสองแบบซ้อนกัน) · ไปหน้าล็อกอิน = session ของหน้าเว็บจบแล้ว · null = อยู่ต่อ */
export function leaves(start: string, url: string): { to: 'chat'; id: number | null } | { to: 'login' } | null {
  const at = new RegExp(`^${BASE.replace(/[.]/g, '\\.')}(/[^?#]*)?(?:\\?([^#]*))?`).exec(url), path = at?.[1] ?? '/', id = /(?:^|&)id=(\d{1,15})(?:&|$)/.exec(at?.[2] ?? '')?.[1];
  if (!at) return null;
  if (path === '/login') return { to: 'login' };
  if (path === '/chat' && id && start.startsWith('/chat?open=')) return { to: 'chat', id: +id }; // เปิดแชตจากคลังของเว็บ
  return path === '/chat' && !/^\/chat(?:[?#]|$)/.test(start) && !/(?:^|&)(?:open|mode|connectors|google|env)=/.test(at[2] ?? '') ? { to: 'chat', id: id ? +id : null } : null;
}
