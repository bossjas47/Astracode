// มาตรฐานงานที่สร้าง (สั้นเพื่อประหยัด token · ส่งเฉพาะงานเขียนโค้ด/หน้าเว็บ): UI ไม่ slop · คุณภาพ · security พื้นฐาน
export const CRAFT = `Craft rules for anything you build:
- UI: design for the real content and audience, not a template. No generic purple/blue gradient hero, emoji as icons, lorem ipsum, fake stats, fake testimonials or stock filler. One clear type scale, consistent 4/8px spacing, 1-2 accent colours, text contrast at least WCAG AA, mobile-first and responsive, visible focus states, semantic HTML with labels and alt text. Every button works; add loading, empty and error states.
- Security: never hardcode secrets or API keys (use env/config); validate and limit input; never put user data into innerHTML/eval (use textContent or escape); parameterised SQL; HTTPS URLs; rel="noopener" on target=_blank; do not log passwords or tokens.
- Quality: handle errors instead of failing silently, keep functions small, no dead code.`;
