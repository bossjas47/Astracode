import { memo, useEffect, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { usePref } from '../usePref';
import { useTheme } from '../theme';

/** จุดไฟ 3×3 ที่วิ่งวนระหว่าง AI ทำงาน */
export const Busy = memo(function Busy({ size = 18 }: { size?: number }) {
  const { c } = useTheme(), calm = useReducedMotion(), quiet = usePref('calm') === true, [t, set] = useState(0);
  useEffect(() => { if (calm || quiet) return; const i = setInterval(() => set(x => (x + 1) % 8), 130); return () => clearInterval(i); }, [calm, quiet]);
  const ring = [0, 1, 2, 5, 8, 7, 6, 3], hot = [ring[t]!, ring[(t + 7) % 8]!, ring[(t + 6) % 8]!], cell = (i: number) => `M${(i % 3) * 5 + 0.6} ${Math.floor(i / 3) * 5 + 0.6}h3.8v3.8h-3.8z`;
  return <Svg width={size} height={size} viewBox="0 0 15 15" aria-hidden><Path d={Array.from({ length: 9 }, (_, i) => hot.includes(i) ? '' : cell(i)).join('')} fill={c.off} /><Path d={hot.map(cell).join('')} fill={c.accent} /></Svg>;
});
