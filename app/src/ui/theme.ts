import { useColorScheme } from 'react-native';
import type { MarkdownStyle } from 'react-native-enriched-markdown';

// สีจาก DESIGN.md (Kyber 4.0) · ไม่ตั้งค่า = สว่าง
const light = { paper: '#fdfcf9', surface: '#ffffff', wash: '#f5f4ef', line: '#e3e2dc', ink: '#191a18', body: '#464743', muted: '#62635e', accent: '#c3441e', green: '#237353' };
const dark: typeof light = { paper: '#171817', surface: '#21221f', wash: '#1d1f1d', line: '#383a37', ink: '#fcfaf4', body: '#d9d7d0', muted: '#acaca7', accent: '#ff885d', green: '#79d5a7' };

export type Theme = typeof light;

const markdown = (c: Theme): MarkdownStyle => {
  const head = (fontSize: number, lineHeight: number) => ({ fontSize, lineHeight, fontWeight: '600', color: c.ink, marginTop: 14, marginBottom: 8 });
  return {
    paragraph: { fontSize: 16, lineHeight: 27, color: c.ink, marginBottom: 12 }, // ภาษาไทยมีสระบนล่าง ต้องเว้นบรรทัดมากกว่าอังกฤษ
    h1: head(24, 34), h2: head(20, 30), h3: head(17, 27), h4: head(16, 26),
    list: { fontSize: 16, lineHeight: 27, color: c.ink, bulletColor: c.muted, markerColor: c.muted, gapWidth: 10, marginBottom: 12 },
    blockquote: { fontSize: 16, lineHeight: 27, color: c.body, borderColor: c.line, borderWidth: 3, gapWidth: 12, backgroundColor: 'transparent', marginBottom: 12 },
    link: { color: c.accent, underline: true },
    strong: { color: c.ink },
    code: { fontSize: 14.5, color: c.ink, backgroundColor: c.wash, borderColor: c.line },
    codeBlock: { fontSize: 13.5, lineHeight: 21, color: c.ink, backgroundColor: c.wash, borderColor: c.line, borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 12, syntaxColors: { keyword: c.accent, string: c.green, comment: c.muted } },
    table: { fontSize: 14.5, lineHeight: 23, color: c.ink, headerBackgroundColor: c.wash, headerTextColor: c.ink, rowEvenBackgroundColor: c.paper, rowOddBackgroundColor: c.paper, borderColor: c.line, borderWidth: 1, borderRadius: 10, cellPaddingHorizontal: 10, cellPaddingVertical: 7, marginBottom: 12 },
    thematicBreak: { color: c.line, height: 1, marginTop: 14, marginBottom: 14 },
  };
};

const themes = { light: { c: light, md: markdown(light) }, dark: { c: dark, md: markdown(dark) } };

export const useTheme = () => themes[useColorScheme() === 'dark' ? 'dark' : 'light'];
