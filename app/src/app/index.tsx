import { Link, Redirect } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LAB, LAB_AUTO } from '@/lab/flag';
import { session, useSession } from '@/ui/session';
import { useTheme } from '@/ui/theme';

// หน้าชั่วคราวของเฟส 0 และ 1: พิสูจน์การล็อกอินและการย้ายจากแอปเดิม · หน้าแชตจริงอยู่ในเฟส 2
export default function Home() {
  const { c } = useTheme(), me = useSession();
  if (LAB_AUTO) return <Redirect href="/lab?auto=1&cps=800" />;
  const button = (label: string, press: () => void, main = false) => (
    <Pressable onPress={press} accessibilityRole="button" style={[s.button, { backgroundColor: main ? c.ink : 'transparent', borderColor: main ? c.ink : c.line }]}><Text style={[s.label, { color: main ? c.paper : c.ink }]}>{label}</Text></Pressable>
  );
  return (
    <View style={s.page}>
      <Text style={[s.name, { color: c.ink }]}>Kyber</Text>
      {me.at === 'in' && <Text testID="who" style={[s.note, { color: c.body }]}>{`Logged in as ${me.user.email}`}</Text>}
      {me.at === 'out' && <Text style={[s.note, { color: c.body }]}>{me.error ? 'Could not log in. Try again.' : 'Log in with your Kyber account.'}</Text>}
      {me.at === 'in' ? button('Log out', () => void session.logout()) : me.at === 'out' && button('Log in', () => void session.login(), true)}
      <Text style={[s.small, { color: c.muted }]}>This is a test build of the new app. Chat is not in it yet.</Text>
      {LAB && <Link href="/lab" style={[s.link, { color: c.accent }]}>Open the streaming test</Link>}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', padding: 24, gap: 14 },
  name: { fontSize: 34, lineHeight: 44, fontWeight: '600' },
  note: { fontSize: 16, lineHeight: 26 },
  small: { fontSize: 14, lineHeight: 22 },
  button: { minHeight: 50, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  label: { fontSize: 16, fontWeight: '600' },
  link: { fontSize: 16, minHeight: 44, textAlignVertical: 'center', lineHeight: 44 },
});
