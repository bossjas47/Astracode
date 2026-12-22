/** หน้าทดสอบมีเฉพาะ build ที่ตั้ง EXPO_PUBLIC_LAB=1 (app.yml บนสาขางาน) ตัวที่ปล่อยให้ลูกค้าต้องไม่ตั้ง */
export const LAB = process.env.EXPO_PUBLIC_LAB === '1';
/** เปิดแอปแล้วเข้าหน้าทดสอบเอง (iOS Simulator เปิดลิงก์ของแอปไม่ได้ถ้าไม่มีคนกดยืนยัน) */
export const LAB_AUTO = LAB && process.env.EXPO_PUBLIC_LAB_AUTO === '1';
