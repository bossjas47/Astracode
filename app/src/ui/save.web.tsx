export function saveFile(name: string, mime: string, body: { data: string } | { text: string }): void {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['text' in body ? body.text : Uint8Array.from(atob(body.data), x => x.charCodeAt(0))], { type: mime })); a.download = name; a.click();
}
export async function saveRemote(name: string, path: string): Promise<void> {
  const { session } = require('./session') as typeof import('./session'), r = await fetch((process.env.EXPO_PUBLIC_BASE || '') + path, { headers: { authorization: 'Bearer ' + session.token } }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = name; a.click();
}
