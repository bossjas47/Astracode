import { memo } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { ICONS, type IconName } from './art';
import { useTheme } from './theme';

export type { IconName };
const TAG = { path: Path, circle: Circle, rect: Rect } as const;
export const isIcon = (n: string): n is IconName => Object.hasOwn(ICONS, n);

/** ชื่อที่มาจากเซิร์ฟเวอร์อาจใหม่กว่าแอปในเครื่อง ไม่รู้จัก = ประกาย · ไอคอนเส้นชุดเดียวกับเว็บ · ตกแต่งเท่านั้น ปุ่มต้องมีชื่อของตัวเอง */
export const Icon = memo(function Icon({ name, size = 20, color, width = 1.75 }: { name: IconName; size?: number; color?: string; width?: number }) {
  const { c } = useTheme(), ink = color ?? c.ink;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {(isIcon(name) ? ICONS[name] : ICONS.sparkles).map(([tag, a], i) => { const S = TAG[tag] as typeof Path; return <S key={i} {...a} {...(a.fill === 'currentColor' ? { fill: ink } : {})} {...(a.stroke === 'currentColor' ? { stroke: ink } : {})} d={a.d ?? ''} />; })}
    </Svg>
  );
});
