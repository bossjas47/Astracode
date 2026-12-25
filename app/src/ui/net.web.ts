import type { Fetch } from '@/core/api';
export const net = ((u: string, i: RequestInit) => fetch(u, i)) as unknown as Fetch;
