import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';
import type { MarkdownStyle } from 'react-native-enriched-markdown';
import { prefs } from './prefs';

// สีและตัวอักษรของ Kyber V1 (DESIGN.md · astracode/public/style.css หัวข้อ "Kyber V1") · สว่างเป็นหลัก
const light = {
  ground: '#f1f1ee', solid: '#fbfbf9', glass: 'rgba(252,252,250,0.94)', open: '#fcfcfa', pill: '#ffffff', fill: 'rgba(25,26,24,0.055)', fill2: 'rgba(25,26,24,0.1)', line: 'rgba(25,26,24,0.13)', code: '#e7e6e0',
  ink: '#191a18', body: '#31322e', muted: '#5d5e59', quiet: '#363731', onInk: '#f1f1ee', onAccent: '#ffffff', accent: '#c3441e', accentText: '#a53614', wash: '#f5e7e1', green: '#1c6b4b', red: '#ae2318', amber: '#865800', focus: '#4b4fe0', off: 'rgba(25,26,24,0.17)', veil: 'rgba(48,34,22,0.28)',
  rim: 'rgba(58,34,20,0.22)', cyan: '#14b8d9', indigo: '#4b4fe0', pink: '#d9409a', shadow: '0 10px 28px -10px rgba(52,34,18,0.28), 0 2px 6px rgba(52,34,18,0.08)', ember: ['#ffd0b8', '#f2844f', '#c3441e', '#74210a'], haze: '#d95f2e', /** ช่องไฟที่ดับ */ dim: '#dddcd5', knob: '#ffffff', track: '#f3f2ec', rail: '#d7d6d1', dark: false,
};
const dark: typeof light = {
  ground: '#121311', solid: '#242522', glass: 'rgba(32,33,30,0.95)', open: '#20211e', pill: 'rgba(255,255,255,0.17)', fill: 'rgba(255,255,255,0.075)', fill2: 'rgba(255,255,255,0.13)', line: 'rgba(255,255,255,0.13)', code: '#1d1e1b',
  ink: '#f7f5ef', body: '#dcdad3', muted: '#a8a8a1', quiet: '#d9d8d0', onInk: '#121311', onAccent: '#2b0f04', accent: '#ff885d', accentText: '#ff9a75', wash: '#45342b', green: '#79d5a7', red: '#ff9a8d', amber: '#f2c063', focus: '#a9acff', off: 'rgba(255,255,255,0.2)', veil: 'rgba(0,0,0,0.55)',
  rim: 'rgba(255,255,255,0.16)', cyan: '#14b8d9', indigo: '#4b4fe0', pink: '#d9409a', shadow: '0 12px 30px -10px rgba(0,0,0,0.7), 0 2px 8px rgba(0,0,0,0.35)', ember: ['#4f2617', '#c3441e', '#ff885d', '#ffe4d6'], haze: '#ff6a35', dim: '#40423e', knob: '#2b2c29', track: '#1a1b19', rail: '#383937', dark: true,
};
export type Theme = typeof light;

/** ชื่อฟอนต์ต่อน้ำหนัก · ห้ามใส่ fontWeight คู่กัน Android จะหนาซ้อน */
export const F = { text: 'KyberSans-Regular', medium: 'KyberSans-Medium', bold: 'KyberSans-SemiBold', heavy: 'KyberSans-Bold', mono: 'KyberMono-Regular' } as const;

const markdown = (c: Theme): MarkdownStyle => {
  const head = (fontSize: number, lineHeight: number) => ({ fontFamily: F.bold, fontSize, lineHeight, fontWeight: 'normal' as const, color: c.ink, marginTop: 14, marginBottom: 8 });
  return {
    paragraph: { fontFamily: F.text, fontSize: 16.5, lineHeight: 28, color: c.ink, marginBottom: 12 }, // ภาษาไทยมีสระบนล่าง ต้องเว้นบรรทัดมากกว่าอังกฤษ
    h1: head(24, 35), h2: head(20, 31), h3: head(17.5, 28), h4: head(16.5, 27),
    list: { fontFamily: F.text, fontSize: 16.5, lineHeight: 28, color: c.ink, bulletColor: c.muted, markerColor: c.muted, gapWidth: 10, marginBottom: 12 },
    blockquote: { fontFamily: F.text, fontSize: 16, lineHeight: 27, color: c.body, borderColor: c.line, borderWidth: 3, gapWidth: 12, backgroundColor: 'transparent', marginBottom: 12 },
    link: { color: c.accentText, underline: true },
    strong: { fontFamily: F.bold, fontWeight: 'normal', color: c.ink },
    code: { fontFamily: F.mono, fontSize: 14.5, color: c.ink, backgroundColor: c.code, borderColor: c.line },
    codeBlock: { fontFamily: F.mono, fontSize: 13.5, lineHeight: 21, color: c.ink, backgroundColor: c.code, borderColor: c.line, borderWidth: 0, borderRadius: 16, padding: 14, marginBottom: 12, syntaxColors: { keyword: c.accentText, string: c.green, comment: c.muted } },
    table: { fontFamily: F.text, fontSize: 15, lineHeight: 24, color: c.ink, headerBackgroundColor: 'transparent', headerFontFamily: F.bold, headerTextColor: c.muted, rowEvenBackgroundColor: 'transparent', rowOddBackgroundColor: 'transparent', borderColor: c.line, borderWidth: 1, borderRadius: 14, cellPaddingHorizontal: 11, cellPaddingVertical: 8, marginBottom: 12 },
    thematicBreak: { color: c.line, height: 1, marginTop: 14, marginBottom: 14 },
  };
};
const themes = { light: { c: light, md: markdown(light) }, dark: { c: dark, md: markdown(dark) } };
const choice = () => prefs.get('theme') ?? 'system';
export function useTheme() {
  const system = useColorScheme(), pick = useSyncExternalStore(prefs.subscribe, choice, choice);
  return themes[(pick === 'system' ? system : pick) === 'dark' ? 'dark' : 'light'];
}
