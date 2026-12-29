import { memo, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { logoOf, siteLetter, siteOf } from '@/core/sites';
import { Txt } from './bits';
import { F, useTheme } from './theme';

/** ผลของการโหลดโลโก้ตลอดที่แอปเปิดอยู่: วาดซ้ำไม่กะพริบ · ไม่ได้ = ลองใหม่หลัง 10 นาที (อาจเป็นเพราะเน็ตหลุด) */
const got = new Set<string>(), miss = new Map<string, number>();

/** โลโก้ของเว็บ · ระหว่างรอหรือไม่มีโลโก้ = ตัวอักษรแรกของชื่อเว็บ */
export const Logo = memo(function Logo({ host, size = 18 }: { host: string; size?: number }) {
  const { c } = useTheme(), [, draw] = useState(0), h = siteOf(host), ok = got.has(h), radius = Math.round(size * 0.28);
  if (!h) return null;
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: ok ? '#ffffff' : c.fill2 }}>
      {!ok && <Txt maxFontSizeMultiplier={1} style={{ fontFamily: F.bold, fontSize: Math.round(size * 0.6), lineHeight: size, color: c.quiet }}>{siteLetter(h)}</Txt>}
      {(ok || Date.now() - (miss.get(h) ?? 0) > 6e5) && <Image source={{ uri: logoOf(h) }} fadeDuration={0} onLoad={() => { if (!got.has(h)) { got.add(h); draw(x => x + 1); } }} onError={() => { got.delete(h); miss.set(h, Date.now()); draw(x => x + 1); }} style={StyleSheet.absoluteFill} />}
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }]} />
    </View>
  );
});

const different = (hosts: string[]) => [...new Set(hosts.map(siteOf).filter(Boolean))];
/** กองโลโก้ที่หัวแถว */
export function Logos({ hosts, max = 4, size = 18 }: { hosts: string[]; max?: number; size?: number }) {
  return <View style={{ flexDirection: 'row', gap: 4 }}>{different(hosts).slice(0, max).map(h => <Logo key={h} host={h} size={size} />)}</View>;
}
/** โลโก้กับชื่อเว็บใต้ขั้นที่ค้น */
export function Sites({ hosts, max = 4 }: { hosts: string[]; max?: number }) {
  const l = different(hosts), rest = l.length - max;
  return (
    <View style={st.sites}>
      {l.slice(0, max).map(h => <View key={h} style={st.site}><Logo host={h} size={16} /><Txt kind="small" tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>{h}</Txt></View>)}
      {rest > 0 && <Txt kind="small" tone="muted">+{rest}</Txt>}
    </View>
  );
}
const st = StyleSheet.create({ sites: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 11, rowGap: 1, marginTop: 1 }, site: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%' } });
