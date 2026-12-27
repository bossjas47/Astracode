import { existsSync } from 'node:fs';
import type { ExpoConfig } from 'expo/config';
import { AndroidConfig, withAndroidStyles, type ConfigPlugin } from 'expo/config-plugins';

const HOST = 'kyber.hypatir.dev';
const INK = '#0e1116', PAPER = '#f1f1ee', DARK = '#121311';

// เลขรอบของ workflow app.yml · บวก 10000 ให้สูงกว่าแอปเดิม (mobile/) เสมอ จึงติดตั้งทับได้
const build = Number(process.env.APP_BUILD) || 0;
// ไฟล์นี้มาจาก secret ใน CI เท่านั้น ไม่มี = build ได้ แต่ไม่มีแจ้งเตือน
const google = './google-services.json';

// ช่องพิมพ์ของ Android มีภาพพื้นหลังเริ่มต้นที่เราไม่ได้ใช้ (ทำให้โปร่งอยู่แล้ว) แต่ GPU ยังต้องเตรียมตัววาดให้มันในภาพแรก: เอาออก
const bareInput: ConfigPlugin = c => withAndroidStyles(c, m => { m.modResults = AndroidConfig.Styles.assignStylesValue(m.modResults, { add: true, parent: AndroidConfig.Styles.getAppThemeGroup(), name: 'android:editTextBackground', value: '@android:color/transparent' }); return m; });

const config: ExpoConfig = {
  name: 'Kyber',
  slug: 'kyber',
  version: '2.0.0',
  scheme: 'dev.hypatir.kyber',
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  backgroundColor: PAPER,
  android: {
    package: 'dev.hypatir.kyber',
    versionCode: 10000 + build,
    allowBackup: false, // แชตและโทเคนต้องไม่ขึ้นข้อมูลสำรองของ Google
    predictiveBackGestureEnabled: false,
    blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE'], // เลือกไฟล์ผ่านตัวเลือกของระบบ ไม่ต้องขอสิทธิ์
    adaptiveIcon: { backgroundColor: INK, foregroundImage: './assets/adaptive-foreground.png', monochromeImage: './assets/adaptive-monochrome.png' },
    ...(existsSync(google) ? { googleServicesFile: google } : {}),
    // ตั๋วล็อกอินกลับเข้าแอปทาง App Links เท่านั้น (ผูกกับลายเซ็นแอปผ่าน /.well-known/assetlinks.json) ห้ามรับทาง scheme
    intentFilters: [{ action: 'VIEW', autoVerify: true, data: [{ scheme: 'https', host: HOST, path: '/app/return' }], category: ['BROWSABLE', 'DEFAULT'] }],
  },
  ios: {
    bundleIdentifier: 'dev.hypatir.kyber',
    supportsTablet: true,
    config: { usesNonExemptEncryption: false },
  },
  plugins: [
    'expo-router',
    ['expo-splash-screen', { backgroundColor: PAPER, image: './assets/splash-icon.png', imageWidth: 160, dark: { backgroundColor: DARK, image: './assets/splash-icon-dark.png' } }],
    'expo-secure-store',
    'expo-sqlite',
    ['expo-notifications', { icon: './assets/notification.png', color: '#c3441e' }],
    ['expo-local-authentication', { faceIDPermission: 'Unlock Kyber with Face ID.' }],
    ['expo-speech-recognition', { microphonePermission: 'Kyber uses the microphone when you dictate a message.', speechRecognitionPermission: 'Kyber turns your speech into text when you dictate a message.' }],
    ['expo-sharing', { android: { enabled: true, singleShareMimeTypes: ['text/*', 'image/*', 'audio/*', 'application/*'], multipleShareMimeTypes: ['text/*', 'image/*', 'audio/*', 'application/*'] }, ios: { enabled: true, activationRule: { supportsText: true, supportsWebUrlWithMaxCount: 1, supportsImageWithMaxCount: 4, supportsFileWithMaxCount: 5 } } }], // รับของที่แชร์จากแอปอื่น (src/ui/share.ts)
    ['expo-font', { fonts: ['Sans-Regular', 'Sans-Medium', 'Sans-SemiBold', 'Sans-Bold', 'Mono-Regular'].map(f => `./assets/fonts/Kyber${f}.ttf`) }],
    ['expo-image-picker', { cameraPermission: 'Kyber uses the camera when you take a picture to send.', photosPermission: false, microphonePermission: 'Kyber uses the microphone when you dictate a message.' }], // ห้ามใส่ false: ปลั๊กอินนี้ถอดสิทธิ์ไมโครโฟนออกจากทั้งแอป พิมพ์ด้วยเสียงจะใช้ไม่ได้
    'expo-web-browser',
  ],
};

export default bareInput(config);
