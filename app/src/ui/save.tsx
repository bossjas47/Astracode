import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { View } from 'react-native';
import { L } from '@/i18n';
import { Row, Txt } from './bits';
import { openSheet, toast } from './overlay';

const bytes = (b64: string) => Uint8Array.from(atob(b64), x => x.charCodeAt(0));
const size = (n: number) => n < 1e6 ? Math.max(1, Math.round(n / 1000)) + ' KB' : (n / 1e6).toFixed(1) + ' MB';
/** บันทึกไฟล์: เลือกโฟลเดอร์ในเครื่อง หรือส่งต่อให้แอปอื่น · ไม่เขียนที่ไหนก่อนผู้ใช้เลือก (นอกจากที่พักของแอปเอง) */
export function saveFile(name: string, mime: string, body: { data: string } | { text: string }): void {
  const data = 'text' in body ? new TextEncoder().encode(body.text) : bytes(body.data), bad = () => toast(L('The file could not be saved.', 'บันทึกไฟล์ไม่สำเร็จ'), true);
  openSheet(L('Save file', 'บันทึกไฟล์'), close => <View>
    <Txt kind="small" tone="muted" style={{ paddingHorizontal: 10, paddingBottom: 8 }}>{name} · {size(data.length)}</Txt>
    <Row icon="download" title={L('Save on this phone', 'บันทึกในเครื่อง')} note={L('Choose a folder', 'เลือกโฟลเดอร์')} testID="save-phone" onPress={() => { close(); setTimeout(() => void Directory.pickDirectoryAsync().then(async d => { await d.createFile(name, mime).write(data); toast(L('Saved: ', 'บันทึกแล้ว: ') + name); }).catch(e => { if (!/cancel/i.test(String(e))) bad(); }), 220); }} />
    <Row icon="share" title={L('Send to another app', 'ส่งไปแอปอื่น')} testID="save-share" onPress={() => { close(); setTimeout(() => void (async () => { const dir = new Directory(Paths.cache, 'out'); if (dir.exists) dir.delete(); dir.create(); const f = new File(dir, name); await f.write(data); await Sharing.shareAsync(f.uri, { mimeType: mime, dialogTitle: name }); })().catch(bad), 220); }} />
  </View>);
}
