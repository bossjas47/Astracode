import * as Clipboard from 'expo-clipboard';
import { View } from 'react-native';
import { L } from '@/i18n';
import { Row, Txt } from '../bits';
import { kyber } from '../kyber';
import { openSheet, toast } from '../overlay';
import { openWeb } from '../web';

export const waysNote = (): string => L('Hard bugs: try 2 to 4 fixes, test each one, keep the one that passes', 'บั๊กแก้ยาก: ลองแก้ 2 ถึง 4 ทาง รันเทสต์ทุกทาง เก็บทางที่ผ่าน');
/** /ways ต้องรันเทสต์ในที่ที่มีโปรเจกต์: Kyber Cloud (หน้าเว็บในแอป) หรือแอปคอม */
export function openWays(task: string): void {
  const said = '/ways ' + task;
  openSheet(L('Try several ways', 'ลองหลายทาง'), close => { const cloud = !!kyber.snapshot().me?.plan.cowork, go = (f: () => void) => () => { close(); setTimeout(f, 200); }; return (
    <View style={{ gap: 12 }}>
      <Txt tone="body">{L('The AI works out 2 to 4 fixes, makes each one in a copy of the project, runs the tests on all of them and keeps the one that passes. Good for a bug that keeps coming back. It uses more tokens than a single fix.', 'AI จะคิดวิธีแก้ 2 ถึง 4 แบบ ทำแต่ละแบบในสำเนาของโปรเจกต์ รันเทสต์ทุกแบบ แล้วเก็บแบบที่ผ่าน เหมาะกับบั๊กที่แก้แล้วยังไม่หาย และใช้โทเคนมากกว่าการแก้ทางเดียว')}</Txt>
      <Txt kind="name" accessibilityRole="header">{L('Choose a place that can run the tests', 'เลือกที่ทำงานที่รันเทสต์ได้')}</Txt>
      <View><Row icon="server" title="Kyber Cloud" note={cloud ? L('Goes on with the app closed', 'ทำต่อได้แม้ปิดแอป') : L('Needs a plan with Cloud', 'ต้องมีแพลนที่รวม Cloud')} onPress={go(() => cloud ? openWeb('/chat?mode=cowork&text=' + encodeURIComponent(said.slice(0, 4000)), 'Kyber Cloud') : openWeb('/plans', L('Plans', 'แพลน')))} testID="ways-cloud" /><Row icon="laptop" title={L('Desktop app', 'แอปคอม')} note={L('Copies the line. Paste it in Agent mode on your computer', 'คัดลอกคำสั่ง แล้ววางในโหมด Agent บนคอม')} onPress={go(() => void Clipboard.setStringAsync(said).then(() => toast(L('Copied', 'คัดลอกแล้ว'))))} testID="ways-desktop" /></View>
    </View>); });
}
