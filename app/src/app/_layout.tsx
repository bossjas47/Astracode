import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { session } from '@/ui/session';
import { useTheme } from '@/ui/theme';

export default function Layout() {
  const { c } = useTheme();
  useEffect(() => { void session.start(); }, []);
  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.paper } }} />
    </>
  );
}
