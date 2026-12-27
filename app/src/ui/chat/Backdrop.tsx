import { StatusBar } from 'expo-status-bar';
import { memo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import type { backdropOf, Scene } from '@/core/backdrop';
import { imageSource } from '@/core/images';
import { session } from '../session';
import { useTheme } from '../theme';

const PIC: Record<Scene, number> = { aurora: require('../../../assets/bg/aurora.jpg'), dusk: require('../../../assets/bg/dusk.jpg'), ocean: require('../../../assets/bg/ocean.jpg'), forest: require('../../../assets/bg/forest.jpg'), ember: require('../../../assets/bg/ember.jpg'), paper: require('../../../assets/bg/paper.jpg'), stars: require('../../../assets/bg/stars.jpg'), waves: require('../../../assets/bg/waves.jpg'), shapes: require('../../../assets/bg/shapes.jpg'), mesh: require('../../../assets/bg/mesh.jpg') };
/** ฉากหลังแชตที่ตั้งไว้ในหน้าบัญชีบนเว็บ · ฉากของ Kyber เป็นภาพนิ่ง · talk = มีข้อความแล้ว: หมอกสีพื้นบังไว้ให้อ่านออก (เท่ากับ --v-fog ของเว็บ) */
export const Backdrop = memo(function Backdrop({ g, talk }: { g: NonNullable<ReturnType<typeof backdropOf>>; talk: boolean }) {
  const { c } = useTheme();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }]} testID="backdrop" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {!talk && !c.dark && <StatusBar style="light" />}
      <Image source={g.scene ? PIC[g.scene] : imageSource(g.picture, session.token)} resizeMode="cover" blurRadius={g.blur || undefined} fadeDuration={0} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} />
      {g.dim > 0 && <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: g.dim }]} />}
      <View style={[StyleSheet.absoluteFill, talk ? { backgroundColor: c.ground, opacity: 0.88 } : { backgroundColor: '#000', opacity: g.scene === 'paper' ? 0.45 : g.scene ? 0.2 : 0.34 }]} />
    </View>
  );
});
