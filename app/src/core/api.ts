// คุยกับเซิร์ฟเวอร์ของ Kyber · ไม่พึ่ง React และไม่พึ่งไลบรารีของเครื่อง (ส่งเข้ามาตอนสร้าง) จึงเทสต์ด้วย Node ได้
export const BASE = process.env.EXPO_PUBLIC_BASE || 'https://kyber.hypatir.dev'; // เปลี่ยนได้เฉพาะตอนดูตัวอย่างในเบราว์เซอร์กับเซิร์ฟเวอร์ทดสอบ (tools/dev.mjs)

export type Init = { method: string; headers: Record<string, string>; body?: string; credentials: 'omit' | 'include'; signal?: AbortSignal };
export type Body = { getReader(): { read(): Promise<{ done: boolean; value?: Uint8Array }>; cancel(): Promise<unknown> } };
type Res = { ok: boolean; status: number; json(): Promise<unknown>; headers?: { get(name: string): string | null }; body?: Body | null };
export type Fetch = (url: string, init: Init) => Promise<Res>;

/** status 0 = ต่อเซิร์ฟเวอร์ไม่ได้ · code = เหตุผลที่แอปแปลเป็นภาษาของผู้ใช้ */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * fetch ของ Expo ส่งคุกกี้ที่ WebView เก็บไว้ไปด้วยเสมอถ้าไม่สั่งห้าม (รวม HttpOnly) คำขอทุกอันจึงเป็น omit
 * cookies = true ใช้ที่เดียว: ย้ายการล็อกอินจากแอปเดิม
 */
export async function call<T>(fetch: Fetch, path: string, o: { method?: string; body?: unknown; token?: string | null; cookies?: boolean; signal?: AbortSignal } = {}): Promise<T> {
  let res: Res;
  try {
    res = await fetch(BASE + path, {
      method: o.method ?? (o.body === undefined ? 'GET' : 'POST'),
      headers: { accept: 'application/json', ...(o.body === undefined ? {} : { 'content-type': 'application/json' }), ...(o.token ? { authorization: 'Bearer ' + o.token } : {}) },
      ...(o.body === undefined ? {} : { body: JSON.stringify(o.body) }),
      credentials: o.cookies ? 'include' : 'omit',
      ...(o.signal ? { signal: o.signal } : {}),
    });
  } catch (e) {
    throw new ApiError(0, 'offline', e instanceof Error ? e.message : String(e));
  }
  const data = await res.json().catch(() => null) as { error?: string; code?: string } | null;
  if (!res.ok || !data) throw new ApiError(res.status, data?.code ?? 'http', data?.error ?? 'HTTP ' + res.status);
  return data as T;
}
