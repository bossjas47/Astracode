import { View } from 'react-native';
import type { Conversation } from '@/core/chat';
import { asMarkdown } from '@/core/export';
import { L } from '@/i18n';
import { Row } from '../bits';
import { openSheet, toast } from '../overlay';
import { saveFile } from '../save';
import { openWeb } from '../web';

/** ส่งออกแชต: Markdown ทำในเครื่อง · Word ใช้ตัวทำของหน้าเว็บ (ไฟล์กลับมาที่แผ่นบันทึกไฟล์ของแอป) */
export function openExport(conv: Conversation): void {
  const id = conv.snapshot().id, title = conv.snapshot().title || 'Kyber';
  const markdown = async () => {
    for (let i = 0; i < 60 && conv.snapshot().older; i++) { const n = conv.snapshot().messages.length; await conv.loadOlder(); if (conv.snapshot().messages.length === n) break; }
    if (conv.snapshot().older) return toast(L('The older messages could not be loaded. Check the connection.', 'โหลดข้อความเก่าไม่ครบ ตรวจอินเทอร์เน็ต'), true); // ห้ามส่งออกไม่ครบโดยไม่บอก
    saveFile(title.replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60) + '.md', 'text/markdown', { text: asMarkdown(title, conv.snapshot().messages) });
  };
  openSheet(L('Export chat', 'ส่งออกแชต'), close => <View>
    <Row icon="filetext" title="Markdown (.md)" note={L('A text file that keeps the formatting', 'ไฟล์ข้อความพร้อมจัดรูปแบบ')} testID="export-md" onPress={() => { close(); setTimeout(() => void markdown(), 240); }} />
    <Row icon="download" title="Word" note={L('With headings, tables and code', 'พร้อมหัวข้อ ตาราง และโค้ด')} onPress={() => { close(); openWeb('/chat?id=' + id, title, 'export'); }} />
  </View>);
}
