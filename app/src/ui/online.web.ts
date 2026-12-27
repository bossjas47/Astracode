/** หน้าตัวอย่างในเบราว์เซอร์ */
export function onNetwork(f: (up: boolean) => void): () => void { const on = () => f(true), off = () => f(false); addEventListener('online', on); addEventListener('offline', off); return () => { removeEventListener('online', on); removeEventListener('offline', off); }; }
