import type { Message } from './chat.ts';
import { autoSaid, hideMarks, parseAsk, parseImage, plainOf, saidOf } from './marks.ts';

/** แชตทั้งห้อง → Markdown · ไม่มีเครื่องหมายภายในและไม่มีเนื้อไฟล์แนบ (มีแต่ชื่อ) */
export function asMarkdown(title: string, messages: Message[]): string {
  const part = (m: Message): string => {
    if (m.role === 'assistant') { const { text, asks } = parseAsk(parseImage(hideMarks(m.content)).text); return `## AI${m.model ? ` (${m.model})` : ''}\n\n` + [plainOf(text), ...asks.map(a => [a.q, ...a.opts.map(o => '- ' + o)].join('\n'))].filter(Boolean).join('\n\n'); }
    if (autoSaid(m.content)) return '';
    const s = saidOf(m.content, m.files);
    return '## You\n\n' + [s.text, ...s.files.map(f => `[${f.name}]`)].filter(Boolean).join('\n\n');
  };
  return `# ${title}\n\n` + messages.map(part).filter(Boolean).join('\n\n') + '\n';
}
