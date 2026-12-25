import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useLang } from '@/i18n';
import { Extractor } from '@/ui/extract';
import '@/ui/kyber';
import { Gate } from '@/ui/Gate';
import { listen } from '@/ui/notify';
import { closeAll, Overlays, useCovered } from '@/ui/overlay';
import { session, useSession } from '@/ui/session';
import { count } from '@/ui/stats';
import { useAppFonts } from '@/ui/fonts';
import { Sweeper } from '@/ui/sweep';
import { useTheme } from '@/ui/theme';

export default function Layout() {
  const { c } = useTheme(), ready = useAppFonts(), me = useSession(), lang = useLang(), [shut, setShut] = useState(false), covered = useCovered(); // ของที่ถูกแผ่นหรือหน้าล็อกปิดทับ: โปรแกรมอ่านจอต้องไม่อ่าน
  useEffect(() => { void session.start(); const a = listen(), b = count(); return () => { a(); b(); }; }, []);
  useEffect(() => { if (me.at === 'out') closeAll(); }, [me.at]); // ออกจากระบบ (กดเอง หรือถูกยกเลิกจากเครื่องอื่น): หน้าในแอปหายไปทั้งหมด เหลือหน้าล็อกอิน
  if (!ready) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.ground }}>
      <KeyboardProvider>
        <StatusBar style={c.dark ? 'light' : 'dark'} />
        <View key={lang} style={{ flex: 1 }} aria-hidden={shut || covered} collapsable={false}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.ground } }}>
            <Stack.Screen name="index" />
            <Stack.Protected guard={me.at !== 'out'}><Stack.Screen name="me" /><Stack.Screen name="jobs" /><Stack.Screen name="web" /></Stack.Protected>
          </Stack>
        </View>
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none" aria-hidden={shut} collapsable={false}><Overlays /></View>
        <Sweeper />
        {me.at === 'in' && <><Extractor /><Gate onShut={setShut} /></>}
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
