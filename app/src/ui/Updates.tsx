import { useEffect, useState } from 'react';
import { BackHandler, Image, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BASE } from '@/core/api';
import { jobsOf, type Job, type UpdateFull } from '@/core/notices';
import { L, lang } from '@/i18n';
import { Button, IconButton, Press, Txt } from './bits';
import { Icon, isIcon } from './Icon';
import { kyber } from './kyber';
import { show } from './overlay';
import { hand } from './share';
import { useTheme } from './theme';
import { openWeb } from './web';

// หน้าต่างประกาศอัปเดต หน้าตาเดียวกับเว็บ (public/updates-ui.js): ภาพผลงานด้านบน จุดเด่น 3 ข้อ แล้วเลือกงานลองได้เลย
// ขึ้นเองครั้งเดียวต่อบัญชี (เห็นบนเว็บแล้วไม่ขึ้นซ้ำ) · ภาพถ่ายจากการ์ดของเว็บด้วย astracode/tools/updateart.mjs

/** เปิดหน้าต่างของเวอร์ชันที่ระบุ · free = เช็กอีกครั้งหลังโหลดเสร็จว่าไม่ทับแผ่นอื่นหรือคนที่กำลังพิมพ์ */
export async function showUpdates(vs: string[], free = () => true): Promise<boolean> {
  try {
    const all = (await kyber.api<UpdateFull[]>('/api/updates')).filter(x => vs.includes(x.v)), top = all[0]; if (!top || !free()) return false;
    show((close, closing) => <Screen x={top} older={all.slice(1)} close={close} closing={closing} />); return true;
  } catch { return false; } // เน็ตหลุด: ยังไม่นับว่าเห็นแล้ว เปิดหน้านี้ครั้งหน้าลองใหม่
}
export function openUpdates(free: () => boolean): void {
  const list = kyber.snapshot().me?.updates; if (!list?.length) return;
  void showUpdates(list.map(x => x.v), free).then(ok => { if (!ok) return; kyber.patchMe({ updates: [] }); void kyber.api('/api/me', { method: 'PUT', body: { upd: list[0].v } }).catch(() => {}); });
}

const W = 612, H = 640;
function Screen({ x, older, close, closing }: { x: UpdateFull; older: UpdateFull[]; close: () => void; closing: boolean }) {
  const { c } = useTheme(), { width, height } = useWindowDimensions(), inset = useSafeAreaInsets(), calm = useReducedMotion(), [pick, setPick] = useState(false), jobs = jobsOf(x), low = height < 720, bare = pick || height < 480, k = Math.max(1, width / 560); // แท็บเล็ต: ขยายภาพให้เต็มความกว้าง · มือถือแนวนอน: ไม่มีที่ให้ภาพ เหลือข้อความกับปุ่ม
  const on = useSharedValue(calm ? 1 : 0), rise = useSharedValue(calm ? 0 : 230);
  useEffect(() => { on.value = withTiming(closing ? 0 : 1, { duration: closing ? 170 : 240, easing: Easing.out(Easing.cubic) }); }, [closing, on]);
  useEffect(() => { if (!calm) rise.value = withDelay(120, withTiming(0, { duration: 6500, easing: Easing.bezier(0.08, 0.82, 0.12, 1) })); }, [calm, rise]);
  useEffect(() => { if (!pick) return; const b = BackHandler.addEventListener('hardwareBackPress', () => { setPick(false); return true; }); return () => b.remove(); }, [pick]); // ปุ่มย้อนกลับของเครื่องจากรายการงาน = กลับหน้าแรกของแผ่น
  const all = useAnimatedStyle(() => ({ opacity: on.value, transform: [{ translateY: (1 - on.value) * 40 }] })), art = useAnimatedStyle(() => ({ transform: [{ translateY: rise.value }] }));
  const whole = () => { close(); setTimeout(() => openWeb('/blog?c=1', L('What’s new', 'มีอะไรใหม่')), 200); };
  const start = (j: Job) => { close(); setTimeout(() => { if (j.say) hand(L(j.say.en, j.say.th)); else openWeb(j.href!, L(j.en, j.th)); }, 220); };
  const icon = (n: string, size: number, color: string) => isIcon(n) ? <Icon name={n} size={size} color={color} /> : <View style={{ width: size }} />;
  return (
    <Animated.View testID="updates" style={[StyleSheet.absoluteFill, { backgroundColor: c.solid }, all]}>
      {!bare && <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ height: Math.round(height * (low ? 0.34 : 0.42)), backgroundColor: c.dark ? '#0b0c0a' : '#dcd9d0', overflow: 'hidden' }}>
        {x.art?.length ? <Animated.View style={[{ position: 'absolute', width: W * k, height: H * k, left: (width - W * k) / 2, top: inset.top - 26 }, art]}><Image source={{ uri: `${BASE}/img/up/${x.v}-${lang()}.webp` }} style={s.fill} fadeDuration={160} /></Animated.View> : null}
      </View>}
      <ScrollView key={pick ? 'pick' : 'main'} style={s.fill} contentContainerStyle={[s.body, bare && { paddingTop: inset.top + 18 }]}>
        {pick ? <>
          <Txt kind="title" accessibilityRole="header" style={{ paddingRight: 52 }}>{L('What can we help with?', 'อยากให้ช่วยงานไหน')}</Txt>
          <Txt tone="muted" style={s.sub}>{jobs.some(g => g.l.some(j => j.say)) ? L('Your message will be waiting in the box. Change it before you send.', 'เลือกแล้วข้อความจะรออยู่ในช่องพิมพ์ แก้ก่อนส่งได้') : L('Each one opens the page where you use it.', 'กดแล้วเปิดหน้าที่ใช้ได้เลย')}</Txt>
          {jobs.map((g, i) => <View key={i} style={s.group}><Txt kind="small" tone="muted" accessibilityRole="header" style={{ marginBottom: 4 }}>{L(g.t.en, g.t.th)}</Txt>
            {g.l.map((j, k) => <Press key={k} label={L(j.en, j.th)} onPress={() => start(j)} testID={`updates-job-${i}-${k}`} style={[s.job, k > 0 && { borderTopWidth: 1, borderTopColor: c.line }]}>{icon(j.i, 22, c.muted)}<Txt kind="row" style={s.fill}>{L(j.en, j.th)}</Txt>{j.file ? <Txt kind="small" tone="muted">{j.file}</Txt> : <Icon name="right" size={18} color={c.muted} />}</Press>)}</View>)}
        </> : <>
          <Txt kind="title" accessibilityRole="header" style={bare && { paddingRight: 52 }}>{`Kyber ${x.v}\n${L((x.h ?? x.t).en, (x.h ?? x.t).th)}`}</Txt>
          {x.s && <Txt tone="muted" textBreakStrategy="balanced" style={s.sub}>{L(x.s.en, x.s.th)}</Txt>}
          <View style={s.points}>{(x.hi ?? x.d.slice(0, 3).map(d => ({ ...d, i: 'check' }))).map((h, i) => <View key={i} style={s.point}>{icon(h.i, 24, c.body)}<Txt kind="row" style={s.fill}>{L(h.en, h.th)}</Txt></View>)}</View>
          {[x, ...older].map((o, i) => <Press key={o.v} label={'Kyber ' + o.v} onPress={whole} testID={'updates-all' + (i || '')} style={s.link}><Txt kind="small" tone="body" style={s.under}>{i ? `Kyber ${o.v} ${L((o.h ?? o.t).en, (o.h ?? o.t).th)}` : L(`Everything new in Kyber ${o.v}`, `Kyber ${o.v} มีอะไรใหม่ทั้งหมด`)}</Txt></Press>)}
        </>}
      </ScrollView>
      <View style={[s.acts, low && !pick && { flexDirection: 'row' }, { paddingBottom: inset.bottom + 16 }]}>
        {pick ? <Button title={L('Back', 'ย้อนกลับ')} onPress={() => setPick(false)} testID="updates-back" style={s.act} /> : <>
          <Button main title={jobs.length ? L('Choose something to try', 'เลือกงานที่จะลอง') : L('See the details', 'ดูรายละเอียด')} onPress={() => jobs.length ? setPick(true) : whole()} testID="updates-try" style={[s.act, low && { flexGrow: 1 }]} />
          <Button title={L('Not now', 'ไว้ก่อน')} onPress={close} testID="updates-ok" style={s.act} />
        </>}
      </View>
      <View style={[s.x, { top: inset.top + 12, backgroundColor: bare ? c.fill : 'rgba(251,251,249,0.95)' }]}><IconButton name="x" label={L('Close', 'ปิด')} color={bare ? c.ink : '#191a18'} onPress={close} testID="updates-close" /></View>
    </Animated.View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1 }, body: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 16, width: '100%', maxWidth: 640, alignSelf: 'center' }, sub: { marginTop: 8 }, points: { marginTop: 20, gap: 14 }, point: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  link: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start', marginTop: 8 }, under: { textDecorationLine: 'underline' }, group: { marginTop: 24 }, job: { minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 14 },
  acts: { gap: 10, paddingHorizontal: 20, paddingTop: 12, width: '100%', maxWidth: 640, alignSelf: 'center' }, act: { minHeight: 52, borderRadius: 26 }, x: { position: 'absolute', right: 12, borderRadius: 24, overflow: 'hidden' },
});
