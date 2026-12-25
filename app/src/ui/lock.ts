import * as LocalAuthentication from 'expo-local-authentication';
/** true = ยืนยันตัวไม่ผ่านหรือยกเลิก */
export async function lockedOut(reason: string): Promise<boolean> { const r = await LocalAuthentication.authenticateAsync({ promptMessage: reason }).catch(() => ({ success: false })); return !r.success; }
/** เครื่องนี้มีลายนิ้วมือ ใบหน้า หรือรหัสล็อกจอไหม */
export const canLock = async (): Promise<boolean> => (await LocalAuthentication.getEnrolledLevelAsync().catch(() => 0)) > 0;
