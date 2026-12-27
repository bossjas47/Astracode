import { addNetworkStateListener } from 'expo-network';
/** เน็ตหลุด กลับมา หรือสลับ Wi-Fi กับ 4G: บอกเฉพาะเมื่อเปลี่ยนจริง · ครั้งแรกที่ระบบรายงานไม่นับ */
export function onNetwork(f: (up: boolean) => void): () => void {
  let was = '';
  const a = addNetworkStateListener(s => { const now = `${s.isConnected === true}:${s.type ?? ''}`; if (was && now !== was) f(s.isConnected === true); was = now; });
  return () => a.remove();
}
