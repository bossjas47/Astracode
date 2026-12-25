import { useSyncExternalStore } from 'react';
import { prefs, type Prefs } from './prefs';

export function usePref<K extends keyof Prefs>(k: K): Prefs[K] | undefined { const read = () => prefs.get(k); return useSyncExternalStore(prefs.subscribe, read, read); }
