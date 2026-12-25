import { useMemo } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import type { Follow } from '@/core/follow';
import type { Pacer } from '@/core/stream';

type Ev = NativeSyntheticEvent<NativeScrollEvent>;

// ครั้งต่อวินาที: อ่านอยู่ท้ายแชต · นิ้วกำลังเลื่อนใกล้ท้าย · เลื่อนขึ้นไปอ่านของเก่า (ข้อความใหม่อยู่นอกจอ)
const LIVE = 20, MOVING = 4, AWAY = 1;

/**
 * จังหวะวาดข้อความที่กำลังไหล: วาดถี่เฉพาะตอนที่ผู้ใช้เห็นมัน เธรดวาดจอจึงว่างให้การเลื่อน
 * กลับมาใกล้ท้ายแชตเมื่อไร ของที่ค้างอยู่ขึ้นทันที · ใส่ผลที่ได้เป็น props ของรายการแชต
 */
export function useStreamRate(pacer: { current: Pacer | null }, tail?: Follow) {
  return useMemo(() => {
    let away = false, moving = false, settle: ReturnType<typeof setTimeout> | undefined;
    const set = () => pacer.current?.rate(away ? AWAY : moving ? MOVING : LIVE);
    const move = (on: boolean) => { clearTimeout(settle); if (moving !== on) { moving = on; set(); } };
    return {
      /** สตรีมใหม่เริ่ม: ใช้จังหวะของตำแหน่งที่ผู้ใช้อยู่ตอนนี้ */
      start: set,
      scroll: {
        onScroll: ({ nativeEvent: e }: Ev) => { const far = e.contentSize.height - e.layoutMeasurement.height - e.contentOffset.y > e.layoutMeasurement.height / 2 && tail?.held !== false; if (far !== away) { away = far; set(); } },
        onScrollBeginDrag: () => move(true),
        onScrollEndDrag: () => { clearTimeout(settle); settle = setTimeout(() => move(false), 150); }, // ปล่อยนิ้วแล้วไม่ไหลต่อ จะไม่มีเหตุการณ์ momentum ตามมา
        onMomentumScrollBegin: () => move(true),
        onMomentumScrollEnd: () => move(false),
      },
    };
  }, [pacer, tail]);
}
