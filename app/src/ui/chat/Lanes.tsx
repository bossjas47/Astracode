import { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { lanesOf, type Lane, type Model } from '@/core/models';
import { L } from '@/i18n';
import { Press, Txt } from '../bits';
import { Icon } from '../Icon';
import { DashArt } from '../live/dash';
import { Live, useStill } from '../live/Live';
import { useTheme } from '../theme';

const SPRING = { mass: 0.7, damping: 15, stiffness: 190 }, H = 60;
/** สวิตช์ใต้คำอธิบายรุ่น: Ultra fast / Fewer refusals (lanes() ใน astracode/public/v1.js) · บอกตัวคูณก่อนกดเสมอ */
export function Lanes({ m, on, onFlip, width }: { m: Model; on: Lane | undefined; onFlip: (k: Lane) => void; width: number }) {
  const have = lanesOf(m), two = have.length > 1, one = two ? (width - 8) / 2 : width;
  if (!have.length) return null;
  const x = (k: Lane) => `${m.multiplier}×\u00a0→\u00a0${m[`${k}_mult`]}×`, what = { fast: L('Faster answers', 'ตอบเร็วขึ้น'), lax: L('Declines less often', 'ปฏิเสธน้อยลง') };
  return <View style={{ flexDirection: 'row', gap: 8, paddingTop: 12 }}>{have.map(([k, name]) => <One key={k} k={k} name={name} on={on === k} two={two} width={one} label={`${name}. ${what[k]}. ${x(k)}`} sub={two ? x(k) : `${what[k]} · ${m.wallet ? L('billed at its own price', 'จ่ายตามราคาของช่องนี้') : `${L('limit use', 'ใช้ลิมิต')} ${x(k)}`}`} onPress={() => onFlip(k)} />)}</View>;
}
const One = memo(function One({ k, name, sub, label, on, two, width, onPress }: { k: Lane; name: string; sub: string; label: string; on: boolean; two: boolean; width: number; onPress: () => void }) {
  const { c } = useTheme(), still = useStill(), [h, setH] = useState(H), dash = useMemo(() => new DashArt(width, h, c.accent), [width, h, c]), at = useSharedValue(on ? 1 : 0), knob = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * 20 }] })), side = two ? 34 : 40;
  useEffect(() => { at.value = still ? (on ? 1 : 0) : withSpring(on ? 1 : 0, SPRING); }, [on, still]);
  return (
    <Press onPress={onPress} onLayout={e => setH(Math.round(e.nativeEvent.layout.height))} label={label} accessibilityRole="switch" state={{ checked: on }} testID={'lane-' + k} style={[st.one, { width, backgroundColor: on ? c.wash : c.fill, gap: two ? 8 : 12, paddingLeft: two ? 8 : 10, paddingRight: two ? 6 : 14 }]}>
      {on && k === 'fast' && <Live art={dash} w={width} h={h} cap={720} style={StyleSheet.absoluteFill} />}
      <View style={[st.lead, { width: side, height: side, borderRadius: two ? 12 : 14, backgroundColor: on ? c.accent : c.pill }]}><Icon name={k === 'fast' ? 'bolt' : 'feather'} size={two ? 20 : 22} color={on ? c.onAccent : c.accentText} /></View>
      <View style={{ flex: 1, minWidth: 0 }}><Txt kind={two ? 'small' : 'name'} maxFontSizeMultiplier={1.3} numberOfLines={2} style={{ fontFamily: 'KyberSans-SemiBold' }}>{name}</Txt><Txt kind="tiny" maxFontSizeMultiplier={1.3} numberOfLines={2} tone={on ? 'ink' : 'body'}>{sub}</Txt></View>
      {!two && <View style={[st.sw, { backgroundColor: on ? c.accent : c.fill2 }]}><Animated.View style={[st.knob, knob]} /></View>}
    </Press>
  );
});
const st = StyleSheet.create({ one: { flexDirection: 'row', alignItems: 'center', minHeight: H, paddingVertical: 8, borderRadius: 22, overflow: 'hidden' }, lead: { alignItems: 'center', justifyContent: 'center' }, sw: { width: 48, height: 28, borderRadius: 14, padding: 3 }, knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#ffffff' } });
