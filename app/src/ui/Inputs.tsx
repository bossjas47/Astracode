import { StyleSheet, TextInput, useWindowDimensions, type TextInputProps } from 'react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';
import { F, useTheme } from './theme';

/** ข้อความที่วางมาหลายบรรทัด ต่อเป็นบรรทัดเดียว */
export const flat = (t: string) => t.replace(/\s*[\r\n]+\s*/g, ' ');
/**
 * ช่องพิมพ์ที่คำตอบเป็นบรรทัดเดียว (ค้นหา ชื่อ เรื่องที่ให้จำ)
 * แอนดรอยด์วัดความสูงเหมือนข้อความถูกพับหลายบรรทัด ทั้งที่แสดงบรรทัดเดียว ข้อความยาวจึงทำให้ช่องยืดเปล่า ๆ ต้องกำหนดความสูงสูงสุดไว้
 * grow = ข้อความยาวพับให้อ่านได้ สูงไม่เกินห้าบรรทัด ปุ่มบนคีย์บอร์ดยังเป็น "เสร็จ"
 */
export function OneLine({ grow = false, style, onChangeText, ...p }: TextInputProps & { grow?: boolean }) {
  const { c } = useTheme(), { fontScale } = useWindowDimensions();
  return <TextInput placeholderTextColor={c.muted} underlineColorAndroid="transparent" onChangeText={t => onChangeText?.(flat(t))} {...(grow ? { multiline: true, submitBehavior: 'submit' as const, returnKeyType: 'done' as const } : {})} {...p} style={[s.box, { color: c.ink, backgroundColor: c.fill, maxHeight: Math.max(48, Math.round(30 * fontScale)) }, grow && s.grow, style]} />;
}
/** ช่องข้อความยาวในแผ่น: ยาวกว่าที่เห็นให้เลื่อนในช่อง · คีย์บอร์ดเปิดอยู่ช่องเตี้ยลง ปุ่มบันทึกข้างล่างจึงยังอยู่บนจอ */
export function Area({ style, ...p }: TextInputProps) {
  const { c } = useTheme(), { height } = useWindowDimensions(), kb = useKeyboardState(k => k.isVisible ? k.height : 0);
  return <TextInput multiline placeholderTextColor={c.muted} underlineColorAndroid="transparent" {...p} style={[s.area, { color: c.ink, backgroundColor: c.fill, maxHeight: Math.max(110, Math.min(280, (height - kb - 120) * 0.45)) }, style]} />;
}
const s = StyleSheet.create({ area: { minHeight: 110, borderRadius: 18, padding: 16, fontFamily: F.text, fontSize: 16, lineHeight: 26, textAlignVertical: 'top' }, box: { minHeight: 48, borderRadius: 16, paddingHorizontal: 16, fontFamily: F.text, fontSize: 16 }, grow: { maxHeight: 132, paddingVertical: 12, lineHeight: 22, textAlignVertical: 'center' } });
