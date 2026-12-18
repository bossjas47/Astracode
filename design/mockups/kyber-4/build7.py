#!/usr/bin/env python3
"""What's new: the first-visit dialog after the update, plus promo images drawn in the landing feature-card style."""
import pathlib
import build as B

HERE = pathlib.Path(__file__).parent
sym = lambda k, cls='icon': f'<svg class="{cls}" aria-hidden="true"><use href="#{k}"/></svg>'

ART = {
    'look': f'''<div class="tool-art wn-look" aria-hidden="true">
      <div class="wn-card wn-page"><span class="wn-brand">{sym('mark', 'logo mark')}Kyber</span><b>Every model.</b><em>One account.</em><i></i><i></i><span class="wn-btn"></span></div>
      <div class="wn-card wn-chip">4.0</div></div>''',
    'team': f'''<div class="tool-art wn-team" aria-hidden="true">
      <div class="wn-card wn-msg wn-m1"><span class="wn-av a1">M</span><i></i><i></i></div>
      <div class="wn-card wn-msg wn-m2"><span class="wn-av a2">P</span><i></i><i></i></div>
      <div class="wn-card wn-msg wn-m3"><span class="wn-av a3">{sym('mark', 'logo mark')}</span><i></i><i></i><i></i></div></div>''',
    'code': f'''<div class="tool-art wn-code" aria-hidden="true">
      <div class="wn-card wn-editor"><div class="wn-dots"><s></s><s></s><s></s></div><i class="k"></i><i class="s"></i><i></i><i class="g"></i><i class="s"></i><i></i></div>
      <div class="wn-card wn-prev"><span></span><b>24:59</b></div>
      <div class="wn-run"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.6v12.8a1 1 0 0 0 1.5.9l10-6.400a1 1 0 0 0 0-1.700l-10-6.400A1 1 0 0 0 8 5.600z" fill="currentColor"/></svg></div></div>''',
    'theme': f'''<div class="tool-art wn-theme" aria-hidden="true">
      <div class="wn-card wn-light">{sym('sun')}<i></i><i></i><i></i></div>
      <div class="wn-card wn-dark">{sym('moon')}<i></i><i></i><i></i></div></div>''',
}
SLIDES = [
    ('look', 'A new look', 'Kyber 4.0 is calmer and easier to read. The same tools are where you left them, with less clutter around them.'),
    ('team', 'Chat with your team', 'Invite people into one chat. Everyone sees the same answers and can ask the next question.'),
    ('code', 'A full code workspace', 'Edit files, run the project and see the result side by side. Ask the agent to change a file and review what it did.'),
    ('theme', 'Light and dark', 'Kyber opens in light mode. Switch to dark from the top bar at any time.'),
]

slide = lambda n, s: f'<article class="wn-slide" data-n="{n}"{"" if n == 0 else " hidden"}>{ART[s[0]]}<h3>{s[1]}</h3><p>{s[2]}</p></article>'
poster = lambda n, s: f'<section class="wn-poster" data-poster="{n}">{ART[s[0]]}<div class="wn-ptext"><span class="pill">New in Kyber 4.0</span><h2>{s[1]}</h2><p>{s[2]}</p><span class="wn-sig">{sym("mark", "logo mark")}Kyber</span></div></section>'

TH_FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600&amp;family=Noto+Serif+Thai:wght@500;600&amp;display=swap">'
FB = [
    (None, 'Kyber 4.0 <em>is here</em>', 'อัปเดตใหญ่ 4.0 มาแล้ว', 'หน้าตาใหม่ แชตกับทีมได้ และพื้นที่เขียนโค้ดเต็มรูปแบบ'),
    ('look', 'A new look', 'หน้าตาใหม่ อ่านง่ายขึ้น', 'จัดหน้าใหม่ให้โล่งและสบายตา เครื่องมือเดิมยังอยู่ที่เดิม'),
    ('team', 'Chat with your team', 'แชตกับทีมในห้องเดียว', 'ชวนเพื่อนร่วมทีมเข้าแชตเดียวกัน ทุกคนเห็นคำตอบเดียวกันและถามต่อได้เลย'),
    ('code', 'A full code workspace', 'เขียนโค้ด รัน และดูผลในหน้าเดียว', 'แก้ไฟล์ กด Run แล้วดูผลข้างกัน สั่ง Agent แก้ไฟล์และตรวจสิ่งที่แก้ได้'),
    ('theme', 'Light and dark', 'โหมดสว่างและโหมดมืด', 'เปิดมาเป็นโหมดสว่าง สลับเป็นโหมดมืดได้จากแถบบน'),
]
def fb(n, f):
    art = f'<div class="fb-art">{ART[f[0]]}</div>' if f[0] else '<div class="fb-grid">' + ''.join(f'<div>{ART[k]}</div>' for k in ART) + '</div>'
    return f'<section class="wn-fb{"" if f[0] else " cover"}" data-fb="{n}"><header><span class="wn-sig">{sym("mark", "logo mark")}Kyber</span><span class="fb-tag">{"Update" if not f[0] else f"{n} / 4"}</span></header>{art}<h2>{f[1]}</h2><p class="fb-th">{f[2]}</p><p class="fb-desc">{f[3]}</p><footer><span>kyber.hypatir.dev</span><span>Kyber 4.0</span></footer></section>'

CSS = (HERE / 'extra7.css').read_text()
JS = r'''
"use strict";
const one = (s) => document.querySelector(s), all = (s) => document.querySelectorAll(s);
const q = new URLSearchParams(location.search), dlg = one("#wn");
if (q.has("poster")) { document.body.dataset.mode = "poster"; for (const p of all("[data-poster]")) p.hidden = p.dataset.poster !== q.get("poster"); }
else if (q.has("board")) document.body.dataset.mode = "board";
else if (q.has("fb")) { document.body.dataset.mode = "fb"; for (const p of all("[data-fb]")) p.hidden = p.dataset.fb !== q.get("fb"); }
else {
  let at = 0; const n = all(".wn-slide").length;
  const show = (k) => {
    at = Math.max(0, Math.min(n - 1, k));
    for (const s of all(".wn-slide")) s.hidden = +s.dataset.n !== at;
    for (const d of all(".wn-dots button")) d.setAttribute("aria-current", +d.dataset.go === at);
    one("#wn-back").disabled = at === 0; one("#wn-next").textContent = at === n - 1 ? "Start using Kyber" : "Next";
    one("#wn-count").textContent = `${at + 1} of ${n}`;
  };
  for (const d of all(".wn-dots button")) d.addEventListener("click", () => show(+d.dataset.go));
  one("#wn-back").addEventListener("click", () => show(at - 1));
  one("#wn-next").addEventListener("click", () => (at === n - 1 ? dlg.close() : show(at + 1)));
  one("#wn-skip").addEventListener("click", () => dlg.close());
  dlg.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") show(at + 1); if (e.key === "ArrowLeft") show(at - 1); });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  one("#wn-open").addEventListener("click", () => { show(0); dlg.showModal(); });
  one("#theme").addEventListener("click", () => { const r = document.documentElement; r.dataset.theme = r.dataset.theme === "dark" ? "light" : "dark"; });
  show(0); dlg.showModal();
}
'''
PAGE = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>What's new · Kyber</title>
<meta name="description" content="Kyber 4.0 what's new design preview.">
{B.fonts}
{TH_FONTS}
<style>{B.css}
{CSS}</style>
</head>
<body class="wn-body" data-mode="dialog">
{B.symbols}
<main class="wn-stage">
  <p class="kicker">Design preview</p>
  <h1>What a returning user sees <em>once</em></h1>
  <p class="lede">The dialog opens on the first visit after the update. Closing it marks it as seen.</p>
  <p class="wn-row"><button type="button" class="btn primary" id="wn-open">Show it again</button><button type="button" class="btn secondary" id="theme">Switch theme</button></p>
</main>
<dialog class="wn" id="wn" aria-labelledby="wn-title">
  <header><span class="pill" id="wn-title">New in Kyber 4.0</span><span id="wn-count" class="wn-count"></span><button type="button" class="icon-btn" id="wn-skip" aria-label="Close">{sym('close')}</button></header>
  <div class="wn-slides" aria-live="polite">{''.join(slide(n, s) for n, s in enumerate(SLIDES))}</div>
  <footer><div class="wn-dots" role="group" aria-label="Slide">{''.join(f'<button type="button" data-go="{n}" aria-label="Slide {n + 1}: {s[1]}"></button>' for n, s in enumerate(SLIDES))}</div><button type="button" class="btn secondary small" id="wn-back">Back</button><button type="button" class="btn primary small" id="wn-next" autofocus>Next</button></footer>
</dialog>
{''.join(poster(n, s) for n, s in enumerate(SLIDES))}
{''.join(fb(n, f) for n, f in enumerate(FB))}
<section class="wn-board">
  <header><span class="wn-sig">{sym('mark', 'logo mark')}Kyber</span><span class="pill">Update</span></header>
  <h2>What's new in <em>Kyber 4.0</em></h2>
  <div class="wn-three">{''.join(f'<article>{ART[s[0]]}<h3>{s[1]}</h3><p>{s[2]}</p></article>' for s in SLIDES[:3])}</div>
</section>
<script>{JS}</script>
</body>
</html>
'''
(HERE / 'whatsnew.html').write_text(PAGE)
print('built 7: whatsnew.html')
