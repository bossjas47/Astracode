import { StyleSheet, View } from 'react-native';
import type { Update } from '@/core/notices';
import { L } from '@/i18n';
import { Button, Txt } from './bits';
import { kyber } from './kyber';
import { openSheet } from './overlay';
import { useTheme } from './theme';
import { openWeb } from './web';

/** อัปเดตของ Kyber: เลขเวอร์ชันกับรายละเอียด ขึ้นครั้งเดียวต่อบัญชี (เห็นบนเว็บแล้วไม่ขึ้นซ้ำที่นี่) · ย้อนดูได้ที่กระดิ่ง */
export function openUpdates(): void {
  const list = kyber.snapshot().me?.updates; if (!list?.length) return;
  kyber.patchMe({ updates: [] }); void kyber.api('/api/me', { method: 'PUT', body: { upd: list[0].v } }).catch(() => {});
  openSheet(L('Kyber has been updated', 'Kyber มีอัปเดตใหม่'), close => <Updates list={list} close={close} />);
}
function Updates({ list, close }: { list: Update[]; close: () => void }) {
  const { c } = useTheme();
  return (
    <View testID="updates" style={s.all}>
      {list.map((x, i) => (
        <View key={x.v} style={[s.one, i > 0 && { borderTopWidth: 1, borderTopColor: c.line, paddingTop: 16 }]}>
          <Txt kind="title">{'Kyber ' + x.v}</Txt>
          <Txt kind="head">{L(x.t.en, x.t.th)}</Txt>
          {x.d.map((d, k) => <View key={k} style={s.point}><View style={[s.dot, { backgroundColor: c.accent }]} /><Txt tone="body" style={s.text}>{L(d.en, d.th)}</Txt></View>)}
        </View>
      ))}
      <View style={s.acts}>
        <Button main title={L('Got it', 'ตกลง')} onPress={close} testID="updates-ok" style={s.act} />
        <Button title={L('All updates', 'ดูอัปเดตทั้งหมด')} onPress={() => { close(); setTimeout(() => openWeb('/blog?c=1', L('What’s new', 'มีอะไรใหม่')), 200); }} testID="updates-all" style={s.act} />
      </View>
    </View>
  );
}
const s = StyleSheet.create({ all: { gap: 16 }, one: { gap: 8 }, point: { flexDirection: 'row', gap: 10 }, dot: { width: 7, height: 7, borderRadius: 2, marginTop: 9 }, text: { flex: 1 }, acts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, act: { flexGrow: 1 } });
