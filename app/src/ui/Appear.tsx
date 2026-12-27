import { useEffect } from 'react';
import type { ViewProps } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useStill } from './live/Live';

/** ของที่ค่อย ๆ ปรากฏตอนถูกวาง · ใช้ตัวนี้แทน entering ของ Reanimated: ถ้าหน้าจอจัดวางใหม่พร้อมกัน (คีย์บอร์ดกำลังปิด) ตัวนั้นค้างที่โปร่งใส แผงเลือกโมเดลจึงเคยว่างทั้งแผง */
export function Appear({ ms = 200, on = true, style, ...p }: ViewProps & { ms?: number; /** false = ขึ้นทันที */ on?: boolean }) {
  const still = useStill(), v = useSharedValue(on && !still ? 0 : 1), look = useAnimatedStyle(() => ({ opacity: v.value }));
  useEffect(() => { v.value = still ? 1 : withTiming(1, { duration: ms }); }, [still]);
  return <Animated.View {...p} style={[style, look]} />;
}
