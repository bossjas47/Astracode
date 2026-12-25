import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Linking, Platform, StyleSheet, View } from 'react-native';
import { openBrowserAsync } from 'expo-web-browser';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from 'react-native-webview';
import { BASE } from '@/core/api';
import { BACK, heard, install, outside } from '@/core/bridge';
import { inside, leaves, ours } from '@/core/links';
import { L, lang } from '@/i18n';
import { LAB } from '@/lab/flag';
import { softWeb } from '@/lab/softweb';
import { Button, IconButton, Txt } from '@/ui/bits';
import { kyber } from '@/ui/kyber';
import { back } from '@/ui/Page';
import { confirm, covered, toast } from '@/ui/overlay';
import { saveFile } from '@/ui/save';
import { session } from '@/ui/session';
import { useTheme } from '@/ui/theme';
import { RUN, type Run } from '@/ui/web';

/** ให้ gate.mjs รู้ว่าหน้าไหนเปิดและปิดแล้ว: หน้าเว็บขยับตลอด เครื่องมืออ่านจอของ Android จึงรอนิ่งไม่ได้ */
const mark = (at: string): void => { if (LAB) console.log('KYBER_LAB ' + JSON.stringify({ at })); };
type Source = { uri: string; headers: Record<string, string> };
/** หน้าเว็บของเราในแอป ล็อกอินให้ด้วยตั๋วใช้ครั้งเดียว · ลิงก์ไปเว็บอื่นเปิดในเบราว์เซอร์ของเครื่อง · หน้าเว็บบอกแอปได้สองเรื่องเท่านั้น (core/bridge.ts) */
export default function Web() {
  const { path = '/chat', title = 'Kyber', run } = useLocalSearchParams<{ path?: string; title?: string; run?: string }>(), { c } = useTheme(), inset = useSafeAreaInsets(), view = useRef<WebView<object>>(null), [src, set] = useState<Source | null>(null), [bad, setBad] = useState(false), [can, setCan] = useState(false), ran = useRef(false), [key] = useState(randomUUID);
  const load = useCallback(() => { setBad(false); set(null); ran.current = false; kyber.api<{ url: string; headers: Record<string, string> }>('/api/app/web-ticket', { body: { next: path } }).then(t => set({ uri: t.url, headers: t.headers }), () => setBad(true)); }, [path]);
  useEffect(load, [load]);
  useEffect(() => { const b = BackHandler.addEventListener('hardwareBackPress', () => { if (!src || bad || covered()) return false; view.current?.injectJavaScript(BACK(can)); return true; }); return () => b.remove(); }, [can, src, bad]);
  useEffect(() => () => { void kyber.refresh(); void kyber.list?.refresh(); kyber.snapshot().conv?.wake(); }, []); // จ่ายเงิน เปลี่ยนแพลน หรือคุยต่อในหน้าเว็บ: กลับมาแล้วต้องเห็นของใหม่
  useEffect(() => { mark('web-open'); return () => mark('web-closed'); }, []);
  const done = () => { mark('web-loaded'); if (run && Object.hasOwn(RUN, run) && !ran.current) { ran.current = true; view.current?.injectJavaScript(`setTimeout(() => { try { ${RUN[run as Run]} } catch {} }, 700); true;`); } };
  const hear = (e: WebViewMessageEvent) => { if (!ours(e.nativeEvent.url)) return; const m = heard(e.nativeEvent.data, key); if (m?.do === 'end') back(); else if (m?.do === 'file') saveFile(m.name, m.mime, { data: m.data }); else if (m?.do === 'big') toast(L('This file is too large for the app. Download it in a browser.', 'ไฟล์นี้ใหญ่เกินไปสำหรับแอป ดาวน์โหลดในเบราว์เซอร์แทน'), true); };
  /** เชื่อมบริการอื่นทำในเบราว์เซอร์ของเครื่องที่ล็อกอิน Kyber ไว้ แล้วกลับมาโหลดหน้านี้ใหม่ */
  const browse = async () => { if (await confirm({ title: L('Connect in the browser', 'เชื่อมต่อในเบราว์เซอร์'), text: L('Signing in to another service happens in your phone browser, not inside this app. Connect it there, then come back.', 'การล็อกอินบริการอื่นทำในเบราว์เซอร์ของเครื่อง ไม่ทำในแอปนี้ เชื่อมที่นั่นแล้วกลับมา'), ok: L('Open the browser', 'เปิดเบราว์เซอร์') })) { const a = AppState.addEventListener('change', s => { if (s !== 'active') return; a.remove(); view.current?.reload(); }); await openBrowserAsync(BASE + '/chat?open=connectors').then(() => { if (Platform.OS === 'ios') { a.remove(); view.current?.reload(); } }, () => a.remove()); } };
  const left = useRef(false), nav = (n: WebViewNavigation) => {
    if (n.url && !inside(n.url)) { if (!left.current) { left.current = true; view.current?.stopLoading(); toast(L('That page is outside Kyber, so it was closed.', 'หน้านั้นไม่ใช่ของ Kyber จึงปิดให้'), true); back(); } return; } // ฟอร์มที่ส่งแบบ POST ข้ามการตรวจลิงก์ข้างล่างได้: ต้องไม่มีหน้าของคนอื่นอยู่ใต้ชื่อ Kyber
    setCan(n.canGoBack && !/\/handoff/.test(n.url));
    const to = left.current ? null : leaves(path, n.url);
    if (!to) return;
    left.current = true;
    if (to.to === 'chat') { router.dismissTo('/'); if (to.id) kyber.open(to.id); return; }
    back(); // ออกจากระบบในหน้าเว็บ: ถามว่าจะออกจากแอปด้วยไหม (ถ้าโทเคนของแอปถูกยกเลิกไปแล้ว คำขอถัดไปพาไปหน้าล็อกอินเอง)
    void kyber.api('/api/me').then(() => confirm({ title: L('Log out of the app too?', 'ออกจากระบบในแอปด้วยไหม'), text: L('You logged out on the web page. The app is still logged in.', 'คุณออกจากระบบในหน้าเว็บแล้ว แต่แอปยังล็อกอินอยู่'), ok: L('Log out', 'ออกจากระบบ') })).then(y => { if (y) void session.logout(); }, () => {});
  };
  return (
    <View style={{ flex: 1, backgroundColor: c.ground, paddingTop: inset.top }}>
      <View style={[s.bar, { borderColor: c.line }]}><IconButton name="x" label={L('Close', 'ปิด')} onPress={back} testID="web-close" /><Txt kind="label" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>{title}</Txt><IconButton name="refresh" size={18} label={L('Load again', 'โหลดใหม่')} onPress={() => bad ? load() : view.current?.reload()} /></View>
      {bad ? <View style={s.mid}><Txt style={{ textAlign: 'center' }}>{L('This page could not be opened. Check the connection.', 'เปิดหน้านี้ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่')}</Txt><Button title={L('Try again', 'ลองใหม่')} icon="refresh" onPress={load} /></View>
        : src && <WebView ref={view} source={src} style={{ flex: 1, backgroundColor: c.ground }} originWhitelist={['https://*']} onNavigationStateChange={nav} onLoadEnd={done} onError={() => setBad(true)} testID="webview" {...(softWeb() ? { androidLayerType: 'software' as const } : {})}
          setSupportMultipleWindows={false} allowsBackForwardNavigationGestures pullToRefreshEnabled={false} overScrollMode="never" nestedScrollEnabled domStorageEnabled mediaPlaybackRequiresUserAction={false}
          injectedJavaScriptBeforeContentLoaded={install(key, { theme: c.dark ? 'dark' : 'light', lang: lang() }, !!run || path.startsWith('/chat?open='))} onMessage={hear}
          onShouldStartLoadWithRequest={r => { if (outside(r.url)) { void browse(); return false; } if (inside(r.url)) return true; if (r.isTopFrame !== false && /^(https?:|mailto:|tel:)/i.test(r.url)) { void Linking.openURL(r.url).catch(() => {}); return false; } return r.isTopFrame === false; }} startInLoadingState renderLoading={() => <View style={[StyleSheet.absoluteFill, s.mid, { backgroundColor: c.ground }]}><ActivityIndicator color={c.accent} /></View>} />}
      {!src && !bad && <View style={s.mid}><ActivityIndicator color={c.accent} /></View>}
    </View>
  );
}
const s = StyleSheet.create({ bar: { flexDirection: 'row', alignItems: 'center', minHeight: 50, paddingHorizontal: 4, borderBottomWidth: StyleSheet.hairlineWidth }, mid: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 } });
