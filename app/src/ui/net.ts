import { fetch } from 'expo/fetch';
import type { Fetch } from '@/core/api';
/** fetch ที่อ่านสตรีมได้ */
export const net = fetch as unknown as Fetch;
