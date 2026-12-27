import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, View, type RefreshControlProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { L } from '@/i18n';
import { Glass, IconButton, TopFade, Txt } from './bits';
import { useTheme } from './theme';

export const back = () => { if (router.canGoBack()) router.back(); else router.replace('/'); };
/** หน้าธรรมดา: ปุ่มกลับลอยเป็นเกาะ หัวเรื่องเลื่อนไปกับเนื้อหา */
export function Page({ title, children, refresh }: { title: string; children: ReactNode; refresh?: React.ReactElement<RefreshControlProps> }) {
  const { c } = useTheme(), inset = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.ground }}>
      <ScrollView refreshControl={refresh} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: inset.top + 62, paddingBottom: inset.bottom + 40, paddingHorizontal: 18, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
        <Txt kind="title" accessibilityRole="header" style={{ fontSize: 28, lineHeight: 42, marginBottom: 8 }}>{title}</Txt>
        {children}
      </ScrollView>
      <TopFade h={inset.top + 58} />
      <View style={{ position: 'absolute', top: inset.top + 6, left: 8 + inset.left, transform: [{ rotate: '180deg' }] }}><Glass radius={24}><IconButton name="right" label={L('Back', 'กลับ')} onPress={back} testID="back" style={{ width: 46, height: 46 }} /></Glass></View>
    </View>
  );
}
