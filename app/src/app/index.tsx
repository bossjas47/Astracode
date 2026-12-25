import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { LAB, LAB_AUTO } from '@/lab/flag';
import { ChatScreen } from '@/ui/chat/Screen';
import { kyber, useKyber } from '@/ui/kyber';
import { Login } from '@/ui/Login';
import { useSession } from '@/ui/session';

let seen = false;
/** หน้าแรก = แชต · ?id= จากการแจ้งเตือนหรือลิงก์ในแอปเปิดแชตนั้น */
export default function Home() {
  const me = useSession(), { conv } = useKyber(), { id } = useLocalSearchParams<{ id?: string }>();
  useEffect(() => { if (me.at === 'in' && id && /^\d{1,15}$/.test(id)) kyber.open(+id); }, [id, me.at]);
  if (LAB && me.at === 'in' && conv && !seen) { seen = true; console.log('KYBER_LAB {"at":"home"}'); }
  if (LAB_AUTO) return <Redirect href="/lab?auto=1&cps=800" />;
  if (me.at === 'loading') return null;
  if (me.at === 'out') return <Login error={me.error} />;
  return conv ? <ChatScreen conv={conv} /> : null;
}
