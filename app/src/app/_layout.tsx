import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useLang } from '@/i18n';
import { Extractor } from '@/ui/extract';
import '@/ui/kyber';
import { Gate } from '@/ui/Gate';
import { listen } from '@/ui/notify';
import { Overlays } from '@/ui/overlay';
import { session, useSession } from '@/ui/session';
import { count } from '@/ui/stats';
import { useAppFonts } from '@/ui/fonts';
import { Sweeper } from '@/ui/sweep';
import { useTheme } from '@/ui/theme';

export default function Layout() {
  const { c } = useTheme(), ready = useAppFonts(), me = useSession(), lang = useLang();
  useEffect(() => { void session.start(); const a = listen(), b = count(); return () => { a(); b(); }; }, []);
  if (!ready) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.ground }}>
      <KeyboardProvider>
        <StatusBar style={c.dark ? 'light' : 'dark'} />
        <View key={lang} style={{ flex: 1 }}>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.ground } }} />
        </View>
        <Overlays />
        <Sweeper />
        {me.at === 'in' && <><Extractor /><Gate /></>}
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
