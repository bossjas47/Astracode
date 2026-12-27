import * as Clipboard from 'expo-clipboard';
import { useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { blocks, clean, fileIn, SHOW } from '@/core/paste';
import { L } from '@/i18n';
import { Button, Txt } from '../bits';
import { kyber } from '../kyber';
import { useLoad } from '../load';
import { hush, openSheet, toast } from '../overlay';
import { useTheme } from '../theme';

/** ดูข้อความในไฟล์ที่แนบ (สิ่งที่ AI ได้อ่าน) */
export const openFileText = (name: string, text: string): void => { hush(); openSheet(name, () => <Text text={text} />, { tall: true, scroll: false }); };
/** ไฟล์ในข้อความที่ส่งไปแล้ว: รายการแชตของแอปมีแค่ชื่อกับขนาด จึงขอเนื้อหาจากเซิร์ฟเวอร์ตอนแตะ · k = ไฟล์ลำดับที่เท่าไรของข้อความนั้น */
export const openSentFile = (chat: number, message: number, k: number, name: string): void => { openSheet(name, () => <Sent chat={chat} message={message} k={k} />, { tall: true, scroll: false }); };

function Sent({ chat, message, k }: { chat: number; message: number; k: number }) {
  const { data, wait } = useLoad(async () => { const m = (await kyber.api<{ id: number; content: string }[]>('/api/chats/' + chat)).find(x => x.id === message), t = m ? fileIn(m.content, k) : null; if (t == null) throw new Error(L('This file is no longer here.', 'ไม่มีไฟล์นี้แล้ว')); return t; });
  return data == null ? <View style={{ paddingHorizontal: 16 }}>{wait}</View> : <Text text={data} />;
}
function Text({ text }: { text: string }) {
  const { c } = useTheme(), all = useMemo(() => clean(text), [text]), rows = useMemo(() => blocks(all.slice(0, SHOW)), [all]), n = all.length.toLocaleString('en-US'), most = SHOW.toLocaleString('en-US');
  return (
    <View style={{ flex: 1, paddingHorizontal: 16, gap: 10 }} testID="file-text">
      <Txt kind="small" tone="muted">{all.length > SHOW ? L(`${n} characters · showing the first ${most}`, `${n} ตัวอักษร · แสดง ${most} ตัวแรก`) : L(`${n} characters`, `${n} ตัวอักษร`)}</Txt>
      <FlatList data={rows} keyExtractor={(_, i) => String(i)} initialNumToRender={3} maxToRenderPerBatch={4} windowSize={7} style={[s.box, { backgroundColor: c.fill }]} contentContainerStyle={{ padding: 14 }} renderItem={({ item }) => <Txt kind="small" selectable>{item}</Txt>} />
      <Button title={L('Copy all', 'คัดลอกทั้งหมด')} icon="copy" onPress={() => void Clipboard.setStringAsync(all).then(() => toast(L('Copied', 'คัดลอกแล้ว')), () => toast(L('Could not copy', 'คัดลอกไม่ได้'), true))} testID="file-copy" />
    </View>
  );
}
const s = StyleSheet.create({ box: { flex: 1, borderRadius: 18 } });
