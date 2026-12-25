import { Directory, File, Paths } from 'expo-file-system';
import { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { imageSource } from '@/core/images';
import { L } from '@/i18n';
import { Button, IconButton } from '../bits';
import { show, toast } from '../overlay';
import { saveFile } from '../save';
import { session } from '../session';

/** รูปเต็มจอ: ซูม เลื่อน แตะสองครั้ง บันทึก · เฉพาะรูปที่ Kyber เก็บไว้ */
export const openPicture = (url: string, name = '') => { if (imageSource(url, null).uri) show((close, closing) => <Viewer url={url} name={name} close={close} closing={closing} />); };
function Viewer({ url, name, close, closing }: { url: string; name: string; close: () => void; closing: boolean }) {
  const { width, height } = useWindowDimensions(), inset = useSafeAreaInsets(), [busy, wait] = useState(false), [seen, setSeen] = useState(false), scale = useSharedValue(1), from = useSharedValue(1), x = useSharedValue(0), y = useSharedValue(0), x0 = useSharedValue(0), y0 = useSharedValue(0);
  const hold = () => { 'worklet'; const mx = Math.max(0, width * (scale.value - 1) / 2), my = Math.max(0, height * (scale.value - 1) / 2); x.value = withTiming(Math.min(mx, Math.max(-mx, x.value))); y.value = withTiming(Math.min(my, Math.max(-my, y.value))); };
  const pinch = Gesture.Pinch().onStart(() => { from.value = scale.value; }).onUpdate(e => { scale.value = Math.min(6, Math.max(1, from.value * e.scale)); }).onEnd(hold);
  const pan = Gesture.Pan().onStart(() => { x0.value = x.value; y0.value = y.value; }).onUpdate(e => { if (scale.value > 1) { x.value = x0.value + e.translationX; y.value = y0.value + e.translationY; } }).onEnd(hold);
  const twice = Gesture.Tap().numberOfTaps(2).onEnd(() => { const to = scale.value > 1 ? 1 : 2.5; scale.value = withTiming(to); if (to === 1) { x.value = withTiming(0); y.value = withTiming(0); } });
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }] }));
  const save = async () => {
    wait(true);
    try {
      const src = imageSource(url, session.token), dir = new Directory(Paths.cache, 'out'); if (dir.exists) dir.delete(); dir.create();
      const f = src.uri.startsWith('data:') ? null : await File.downloadFileAsync(src.uri, new File(dir, 'picture'), { headers: src.headers ?? {} }), type = f ? (/\.jpe?g$/i.test(url) ? 'image/jpeg' : /\.webp$/i.test(url) ? 'image/webp' : 'image/png') : src.uri.slice(5, src.uri.indexOf(';'));
      saveFile(`${name.replace(/[\\/:*?"<>|\n]+/g, ' ').trim().slice(0, 40) || 'kyber'}.${type.split('/')[1]!.replace('jpeg', 'jpg')}`, type, { data: f ? await f.base64() : src.uri.slice(src.uri.indexOf(',') + 1) });
    } catch { toast(L('The picture could not be loaded. Try again.', 'โหลดรูปไม่ได้ ลองใหม่'), true); }
    wait(false);
  };
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#0b0b0a', opacity: closing ? 0 : 1 }]} accessibilityViewIsModal testID="picture">
      <GestureDetector gesture={Gesture.Simultaneous(pinch, pan, twice)}><Animated.View style={[StyleSheet.absoluteFill, move]}><Image source={imageSource(url, session.token)} resizeMode="contain" onLoadEnd={() => setSeen(true)} accessibilityLabel={name || L('Picture', 'รูป')} style={{ width, height }} /></Animated.View></GestureDetector>
      {!seen && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}><ActivityIndicator color="#fff" /></View>}
      <View style={{ position: 'absolute', top: inset.top + 6, right: 10 }}><IconButton name="x" color="#fff" label={L('Close', 'ปิด')} onPress={close} testID="picture-close" style={{ backgroundColor: 'rgba(30,30,28,.8)' }} /></View>
      <View style={{ position: 'absolute', bottom: inset.bottom + 16, left: 0, right: 0, alignItems: 'center' }}><Button title={L('Save', 'บันทึก')} icon="download" busy={busy} onPress={() => void save()} testID="picture-save" /></View>
    </View>
  );
}
