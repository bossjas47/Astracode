import { Redirect } from 'expo-router';
import { LAB } from '@/lab/flag';
import { StreamLab } from '@/lab/StreamLab';

export default function Lab() {
  return LAB ? <StreamLab /> : <Redirect href="/" />;
}
