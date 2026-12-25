import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import { inside } from '@/core/links';
import { L } from '@/i18n';
import { Button, IconButton, Txt } from '@/ui/bits';
import { kyber } from '@/ui/kyber';
import { back } from '@/ui/Page';
import { useTheme } from '@/ui/theme';
import { RUN, type Run } from '@/ui/web';

type Source = { uri: string; headers: Record<string, string> };
/** หน้าเว็บของเราในแอป ล็อกอินให้ด้วยตั๋วใช้ครั้งเดียว · ลิงก์ไปเว็บอื่นเปิดในเบราว์เซอร์ของเครื่อง · ไม่มีสะพานให้หน้าเว็บเรียกแอป */
export default function Web() {
  const { path = '/chat', title = 'Kyber', run } = useLocalSearchParams<{ path?: string; title?: string; run?: string }>(), { c } = useTheme(), inset = useSafeAreaInsets(), view = useRef<WebView<object>>(null), [src, set] = useState<Source | null>(null), [bad, setBad] = useState(false), [can, setCan] = useState(false), ran = useRef(false);
  const load = useCallback(() => { setBad(false); set(null); ran.current = false; kyber.api<{ url: string; headers: Record<string, string> }>('/api/app/web-ticket', { body: { next: path } }).then(t => set({ uri: t.url, headers: t.headers }), () => setBad(true)); }, [path]);
  useEffect(load, [load]);
  useEffect(() => { const b = BackHandler.addEventListener('hardwareBackPress', () => { if (can) { view.current?.goBack(); return true; } return false; }); return () => b.remove(); }, [can]);
  useEffect(() => () => { void kyber.refresh(); void kyber.list?.refresh(); }, []); // จ่ายเงิน เปลี่ยนแพลน หรือคุยต่อในหน้าเว็บ: กลับมาแล้วต้องเห็นของใหม่
  const done = () => { if (run && Object.hasOwn(RUN, run) && !ran.current) { ran.current = true; view.current?.injectJavaScript(`setTimeout(() => { try { ${RUN[run as Run]} } catch {} }, 700); true;`); } };
  const nav = (n: WebViewNavigation) => setCan(n.canGoBack && !/\/handoff/.test(n.url));
  return (
    <View style={{ flex: 1, backgroundColor: c.ground, paddingTop: inset.top }}>
      <View style={[s.bar, { borderColor: c.line }]}><IconButton name="x" label={L('Close', 'ปิด')} onPress={back} testID="web-close" /><Txt kind="label" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>{title}</Txt><IconButton name="refresh" size={18} label={L('Load again', 'โหลดใหม่')} onPress={() => bad ? load() : view.current?.reload()} /></View>
      {bad ? <View style={s.mid}><Txt style={{ textAlign: 'center' }}>{L('This page could not be opened. Check the connection.', 'เปิดหน้านี้ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่')}</Txt><Button title={L('Try again', 'ลองใหม่')} icon="refresh" onPress={load} /></View>
        : src && <WebView ref={view} source={src} style={{ flex: 1, backgroundColor: c.ground }} originWhitelist={['https://*']} onNavigationStateChange={nav} onLoadEnd={done} onError={() => setBad(true)} testID="webview"
          setSupportMultipleWindows={false} allowsBackForwardNavigationGestures pullToRefreshEnabled={false} overScrollMode="never" nestedScrollEnabled domStorageEnabled mediaPlaybackRequiresUserAction={false}
          onShouldStartLoadWithRequest={r => { if (inside(r.url)) return true; if (r.isTopFrame !== false && /^(https?:|mailto:|tel:)/i.test(r.url)) { void Linking.openURL(r.url).catch(() => {}); return false; } return r.isTopFrame === false; }} startInLoadingState renderLoading={() => <View style={[StyleSheet.absoluteFill, s.mid, { backgroundColor: c.ground }]}><ActivityIndicator color={c.accent} /></View>} />}
      {!src && !bad && <View style={s.mid}><ActivityIndicator color={c.accent} /></View>}
    </View>
  );
}
const s = StyleSheet.create({ bar: { flexDirection: 'row', alignItems: 'center', minHeight: 50, paddingHorizontal: 4, borderBottomWidth: StyleSheet.hairlineWidth }, mid: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 } });
