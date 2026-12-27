import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import { EFFORTS, POWER, type Effort } from '@/core/models';
import { L } from '@/i18n';
import { Press, Txt } from '../bits';
import { tick } from '../live/board';
import { BLEED, Dial as DialArt, places, track, wordWidth } from '../live/dial';
import { Live, useStill } from '../live/Live';
import { useTheme } from '../theme';

export const effortName = (e: Effort) => EFFORTS[e].name;
/** แถบไฟเลือกระดับการคิด: ลากหรือแตะ · ปัดแผงขึ้นลงผ่านแถบนี้ต้องไม่เปลี่ยนระดับ · width = ความกว้างของแถบ */
export function Dial({ levels, value, onPick, width }: { levels: Effort[]; value: Effort; onPick: (e: Effort) => void; width: number }) {
  const { c } = useTheme(), { fontScale } = useWindowDimensions(), still = useStill(), n = levels.length, near = Math.max(0, levels.indexOf(value)), W = width + 2 * BLEED.x, t = track(W), now = useRef(near); now.current = near;
  const look = useMemo(() => ({ stops: c.ember, off: c.dim, knob: c.knob, line: c.rail }), [c]), art = useMemo(() => new DialArt(look, W, levels.map(e => POWER[e]), near), [W, levels.join()]);
  useEffect(() => { art.dress(look); }, [art, look]);
  useEffect(() => { art.set(near, !still); }, [art, near, still]);
  const pick = (i: number) => { const e = levels[Math.min(n - 1, Math.max(0, i))]!; if (e === levels[now.current]) return; now.current = i; tick(n > 2 && i === n - 1); onPick(e); };
  const move = (x: number) => pick(art.drag(x + BLEED.x)), end = () => art.release();
  const pan = Gesture.Pan().activeOffsetX([-4, 4]).failOffsetY([-12, 12]).onUpdate(e => { runOnJS(move)(e.x); }).onFinalize(() => { runOnJS(end)(); }), tap = Gesture.Tap().onEnd(e => { runOnJS(move)(e.x); });
  const zoom = Math.min(1.2, fontScale), spots = levels.map((_, i) => t.k0 + (t.k1 - t.k0) * art.at(i) - BLEED.x), widths = levels.map(e => wordWidth(effortName(e), 13 * zoom)), at = places(width, spots, widths, near);
  return (
    <View style={{ width }}>
      <GestureDetector gesture={Gesture.Race(pan, tap)}>
        <View testID="dial" accessible accessibilityRole="adjustable" accessibilityLabel={L('How much it thinks', 'ระดับการคิด')} accessibilityValue={{ min: 0, max: n - 1, now: near, text: effortName(value) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={e => pick(near + (e.nativeEvent.actionName === 'increment' ? 1 : -1))} style={s.dial}>
          <View style={[s.track, { left: t.ox - 5 - BLEED.x, width: t.C * 5 + 10, backgroundColor: c.track, borderColor: c.line }]} />
          <Live art={art} w={W} h={BLEED.h} cap={640} style={{ position: 'absolute', left: -BLEED.x, top: -BLEED.top }} />
        </View>
      </GestureDetector>
      <View style={s.marks}>
        {levels.map((e, i) => <Press key={e} onPress={() => pick(i)} label={effortName(e)} testID={'effort-' + (e || 'instant')} state={{ selected: i === near }} style={[s.mark, { left: spots[i]! - 22 }]} />)}
        {levels.map((e, i) => at[i] == null ? null : <View key={e} pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[s.word, { left: at[i]!, width: widths[i]! }]}><Txt kind="tiny" maxFontSizeMultiplier={1.2} numberOfLines={1} tone={i === near ? 'accent' : 'body'} style={{ textAlign: 'center', fontFamily: i === near ? 'KyberSans-SemiBold' : 'KyberSans-Regular' }}>{effortName(e)}</Txt></View>)}
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  dial: { height: 56 }, track: { position: 'absolute', top: 13, height: 30, borderRadius: 15, borderWidth: 1 }, marks: { height: 40, marginTop: -2 }, mark: { position: 'absolute', top: 0, width: 44, height: 44, borderRadius: 22 }, word: { position: 'absolute', top: 4, height: 32, justifyContent: 'center' },
});
