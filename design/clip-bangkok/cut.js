// the cut, in beats (120 bpm, 15 frames a beat)
const PAPER = '#f7f5ef';
const DARK = V => (V ? ['rgba(14,14,12,.62)', 760] : ['rgba(14,14,12,.55)', 420]);
export const cut = V => [
  { id: 'hook', k: 'foot', beats: 8, foot: V ? 'hook-t' : 'hook-w', from: 0, noptr: 0, head: ['เว็บนี้', 'AI เขียนทั้งเว็บ'], headw: ['เว็บนี้ AI เขียนทั้งเว็บ'], sub: 'เมืองจำลองจากตึกจริง 155,316 หลัง', hc: PAPER, shade: DARK(V) },
  { id: 'page', k: 'foot', beats: 4, foot: V ? 'page-t' : 'page-w', from: 'start' },
  { id: 'setup', k: 'term', beats: 11, head: ['ต่อ Codex เข้ากับ Kyber', 'ด้วยคำสั่งเดียว'], headw: ['ต่อ Codex เข้ากับ Kyber ด้วยคำสั่งเดียว'], lines: [['$', V ? 'curl -fsSL\nhttps://kyber.hypatir.dev/setup/\n••••••••.sh | sh' : 'curl -fsSL https://kyber.hypatir.dev/setup/••••••••.sh | sh', '', .25], ['g', 'ตั้งค่า Codex ให้ใช้ Kyber แล้ว'], ['d', 'โมเดลหลัก: chatgpt-6.2-sol'], ['d', 'สลับโมเดล: codex -m chatgpt-6.3-astra', .3, 1], ['$', 'codex', '~/bangkok ']], ask: { at: 3.3, text: 'อ่าน BRIEF.md กับ AGENTS.md แล้วทำเว็บนี้ให้เสร็จทั้งเว็บ เทสต์ต้องผ่าน', type: 1.6 } },
  { id: 'brief', k: 'brief', beats: 4, head: ['บรีฟหน้าเดียว'], scroll: [[0, 0], [2, 34]], marks: [['155,000 หลัง', .4], ['459 MB', .2], ['มุมแดดคำนวณจากตำแหน่งดวงอาทิตย์จริง', 1.1], ['ไม่เกิน 150 draw call', 1.5]] },
  { id: 'lapse1', k: 'lapse', beats: 9, map: [[0, 0], [0.7, 366], [1.5, 393], [2.25, 450], [3.3, 1157], [4.5, 1437]], say: [[60, 'พบรหัสสถานีซ้ำ'], [366, 'พบรางสีแดงอ่อนขาดช่วง', 1], [393, 'เชื่อมรางสีแดงอ่อนได้แล้ว'], [450, 'แปลงข้อมูลได้ 155,316 หลังแล้ว'], [1157, 'เปิดดูหน้าจอตัวเองครั้งแรก']] },
  { id: 'ask2', k: 'ask', beats: 5, cmd: 'codex -m chatgpt-6.3-astra', foot: 'old', from: 0, text: 'หน้าตายังเหมือนแดชบอร์ดสำเร็จรูปที่เอาโมเดลไปใส่กรอบ รื้อหน้าตาใหม่ทั้งหมด', type: 1.35, wait: .3 },
  { id: 'lapse2', k: 'lapse', beats: 5, map: [[0, 2664], [0.9, 3098], [1.7, 3360], [2.5, 3492]], say: [[2664, 'แม่น้ำไม่ปรากฏ', 1], [3098, 'พื้นไม้ น้ำ สวน หายเป็นสีขาว', 1], [3360, 'เห็นแม่น้ำแล้ว']] },
  { id: 'ask3', k: 'ask', beats: 5, cmd: 'codex -m chatgpt-6.3-astra', foot: 'mid', from: 0, text: 'ตึกไม่บังแดดกันเอง เลยเหมือนแผนที่มากกว่าโมเดล รอบนี้เขียนตัววาดกับหน้าจอใหม่ทั้งหมด', type: 1.4, wait: .3 },
  { id: 'lapse3', k: 'lapse', beats: 7, map: [[0, 5600], [0.7, 6570], [1.4, 6764], [2.1, 7261], [2.75, 7337], [3.5, 7345]], say: [[5600, 'หน้าจอใหม่ลงแล้ว'], [6570, 'พบ shader error ในวัสดุตึก', 1], [6764, 'แสงขาวล้น', 1], [7261, 'แก้แสงกับระดับน้ำแล้ว'], [7337, 'ไฟหน้าต่างยังไม่พอ', 1]] },
  { id: 'ask4', k: 'ask', beats: 5, cmd: 'codex -m chatgpt-6.3-astra', img: '/snap/077.jpg', text: "หน้าต่างไม่ติดไฟเพราะ replace('#include <emissive_fragment>') หาไม่เจอ ใน three ชิ้นนี้ชื่อ <emissivemap_fragment>", type: 1.4, wait: .3, size: 58, sizew: 50 },
  { id: 'lapse4', k: 'lapse', beats: 4, map: [[0, 8380], [0.65, 8943], [1.3, 8999], [2, 9005]], say: [[8380, 'แก้ shader ของตึก'], [8943, 'เทสต์ 16 ข้อผ่านทั้งหมด'], [8999, 'หน้าต่างติดไฟแล้ว']] },
  { id: 'fix5', k: 'lapse', beats: 4, big: 1, map: [[0, 9560], [0.95, 9562], [1.15, 10250], [2, 10254]], say: [[9560, 'รอบห้า นั่งรถแล้วกล้องจมอยู่ในตึก', 1], [10250, 'แก้ 11 ข้อใน 12 นาที']] },
  { id: 'fix6', k: 'lapse', beats: 4, big: 1, map: [[0, 10275], [0.95, 10277], [1.15, 11175], [2, 11179]], say: [[10275, 'รอบหก ซูมแล้วรถเหมือนแคปซูลยา', 1], [11175, 'แก้ 11 ข้อใน 15 นาที']] },
  { id: 'fix7', k: 'lapse', beats: 4, big: 1, map: [[0, 11195], [0.95, 11197], [1.15, 11640], [2, 11644]], say: [[11195, 'รอบเจ็ด แสงเย็นยังเทา', 1], [11640, 'แก้ 6 ข้อใน 8 นาที']] },
  { id: 'reveal', k: 'foot', beats: 6, foot: V ? 'open-t' : 'open-w', from: 'open', head: ['สั่งไปเจ็ดครั้ง', 'ได้แบบนี้'], headw: ['สั่งไปเจ็ดครั้ง ได้แบบนี้'], sub: 'เปิดเล่นได้ที่ bangkok.hypatir.dev', hc: PAPER, shade: DARK(V) },
  { id: 'route', k: 'foot', beats: 7, foot: V ? 'go-t' : 'go-w', from: 'station', speed: 1.41 },
  { id: 'ride', k: 'foot', beats: 8, foot: V ? 'go-t' : 'go-w', from: 'ride', idle: !V },
  { id: 'night', k: 'foot', beats: 6, foot: V ? 'night-t' : 'night-w', from: 'night', head: ['ซูมถึงขบวนรถ', 'ที่สยามได้'], headw: ['ซูมถึงขบวนรถที่สยามได้'], hc: PAPER, shade: DARK(V) },
  { id: 'nums', k: 'nums', beats: 7, head: ['งานนี้ใช้ไปเท่าไหร่'], note: 'ค่า AI คิดจาก token ที่ใช้จริงตามราคา Wallet' },
  { id: 'end', k: 'end', beats: 7, head: ['ใช้ในโปรแกรม', 'เขียนโค้ดที่คุณ', 'มีอยู่แล้ว'], headw: ['ใช้ในโปรแกรมเขียนโค้ด', 'ที่คุณมีอยู่แล้ว'], sub: 'Claude Code, Codex, OpenCode, Cursor และ Cline', url: 'kyber.hypatir.dev/coding', pay: 'เติมเริ่มที่ 25 บาทด้วย PromptPay' }
];
