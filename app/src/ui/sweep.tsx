import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { BASE } from '@/core/api';
import { session } from './session';

const PAGE = '<!doctype html><script>try{localStorage.clear();sessionStorage.clear()}catch(e){}try{indexedDB.databases().then(function(l){l.forEach(function(d){indexedDB.deleteDatabase(d.name)})})}catch(e){}try{caches.keys().then(function(l){l.forEach(function(k){caches.delete(k)})})}catch(e){}</script>';
/** ออกจากระบบแล้วล้างของที่หน้าเว็บในแอปเก็บไว้ในเครื่อง (เว็บจำแชตที่เปิดล่าสุดไว้ใน localStorage) · หน้าเปล่าในโดเมนเรา ไม่ต่อเน็ต */
export function Sweeper() {
  const [on, set] = useState(false), was = useRef(session.state.at);
  useEffect(() => session.subscribe(() => { const at = session.state.at; if (at === 'out' && was.current === 'in') set(true); was.current = at; }), []);
  useEffect(() => { if (!on) return; const t = setTimeout(() => set(false), 5000); return () => clearTimeout(t); }, [on]);
  if (!on) return null;
  return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}><WebView source={{ html: PAGE, baseUrl: BASE + '/' }} originWhitelist={['*']} domStorageEnabled /></View>;
}
