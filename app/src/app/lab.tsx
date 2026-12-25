import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { strip } from '@/lab/bare';
import { LAB } from '@/lab/flag';
import { StreamLab } from '@/lab/StreamLab';

export default function Lab() {
  const { bare } = useLocalSearchParams<{ bare?: string }>();
  useEffect(() => { if (bare !== undefined) { strip(bare); console.log('KYBER_LAB {"at":"bare"}'); } }, [bare]);
  return LAB && bare === undefined ? <StreamLab /> : <Redirect href="/" />;
}
