import { Link, Redirect } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { LAB, LAB_AUTO } from '@/lab/flag';
import { useTheme } from '@/ui/theme';

export default function Home() {
  const { c } = useTheme();
  if (LAB_AUTO) return <Redirect href="/lab?auto=1&cps=800" />;
  return (
    <View style={s.page}>
      <Text style={[s.name, { color: c.ink }]}>Kyber</Text>
      <Text style={[s.note, { color: c.muted }]}>This is a test build of the new app. Chat is not in it yet.</Text>
      {LAB && <Link href="/lab" style={[s.link, { color: c.accent }]}>Open the streaming test</Link>}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center', padding: 24, gap: 10 },
  name: { fontSize: 34, fontWeight: '600' },
  note: { fontSize: 16, lineHeight: 25 },
  link: { fontSize: 16, minHeight: 44, textAlignVertical: 'center', lineHeight: 44 },
});
