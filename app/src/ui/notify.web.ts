import { L } from '@/i18n';
export const CHANNELS = () => [{ id: 'chat_done', name: L('Answer is ready', 'คำตอบเสร็จแล้ว'), note: L('When an answer took a while and you had left', 'เมื่อคำตอบใช้เวลานานและคุณออกไปแล้ว') }, { id: 'needs_you', name: L('A job needs you', 'มีงานรอคุณ'), note: L('When something asks for your permission', 'เมื่อมีงานขออนุญาตจากคุณ') }];
export const notifyState = async (): Promise<boolean> => true;
export const mute = async (_id: string, _off: boolean): Promise<void> => {};
export const askNotify = async (): Promise<boolean> => true;
export const offer = async (): Promise<void> => {};
export const clearFor = async (_chat: number): Promise<void> => {};
export const listen = () => () => {};
