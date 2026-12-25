import { Redirect, useLocalSearchParams } from 'expo-router';
import { LAB } from '@/lab/flag';
import { setSoftWeb } from '@/lab/softweb';
import { StreamLab } from '@/lab/StreamLab';

export default function Lab() {
  const { softweb } = useLocalSearchParams<{ softweb?: string }>();
  if (LAB && softweb) setSoftWeb(softweb === '1');
  return LAB && !softweb ? <StreamLab /> : <Redirect href="/" />;
}
