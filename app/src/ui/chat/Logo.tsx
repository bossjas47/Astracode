import { memo } from 'react';
import { Image } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Txt } from '../bits';
import { Icon } from '../Icon';
import { kyber } from '../kyber';
import { makerKey } from '../live/holo';
import { LOGO } from '../live/logos';
import { useTheme } from '../theme';

const custom = (name: string): string | undefined => { try { const m = JSON.parse(kyber.snapshot().site.model_icons || '{}') as Record<string, string>, x = m[(name.trim().split(/\s+/)[0] ?? '').toLowerCase()]; return x && /^data:image\//.test(x) ? x : undefined; } catch { return undefined; } };
/** โลโก้ค่ายจากชื่อโมเดล ลำดับเดียวกับเว็บ: รูปที่ตั้งในหลังบ้าน → โลโก้ในตัว → ตัวอักษรแรก */
export const Logo = memo(function Logo({ name, size = 23, color }: { name: string; size?: number; color?: string }) {
  const { c } = useTheme(), k = makerKey(name), ink = color ?? c.quiet, own = custom(name), l = LOGO[k];
  if (k === 'auto') return <Icon name="sparkles" size={size - 2} color={ink} />;
  if (own) return <Image source={{ uri: own }} style={{ width: size, height: size, borderRadius: 6 }} />;
  if (l) return <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden><Path d={l[0]} fill={ink} fillRule={l[1] ? 'evenodd' : 'nonzero'} /></Svg>;
  return <Txt kind="name" maxFontSizeMultiplier={1} style={{ color: ink, lineHeight: size + 2, fontSize: size * 0.72 }}>{(name.trim()[0] ?? '?').toUpperCase()}</Txt>;
});
