// สกิลในตัวของ Kyber Harness (แอปคอม + เครื่องเสมือนบนคลาวด์ใช้ไฟล์นี้ร่วมกัน · หน้า Code บนเว็บมีสำเนาใน astracode/src/skills.js)
// 1) วินัยการเขียนโค้ด: ให้โมเดลระดับกลางทำงานเป็นขั้นเล็ก ตรวจทุกขั้น พลาดน้อยลง
// 2) Three.js: ฉาก 3D / แอนิเมชัน / โหลด-ส่งออก .glb ที่รันได้จริง + ตรวจภาพเองด้วย check_page
// 3) ที่ปรึกษาโมเดลแรง: วางแผนตอนเริ่ม · ช่วยตอนติด (ผู้ตรวจรอบสองใช้โมเดลนี้ด้วย)
// 4) ความจำโปรเจกต์: .kyber/memory.md บทเรียนจากงานก่อน (อ่านตอนเริ่ม เขียนตอนจบ)
const fs = require('fs/promises');
const path = require('path');

const CODING_SKILL = `## Skill: coding discipline (follow on every coding task)
1. Understand first: read the files you will touch and the code that calls them. Never edit a file you have not read in this task.
2. Plan in small steps (todo_write). One step = one small change you can check.
3. After each change: fix any [syntax error] right away, then run the narrowest check (the related test, a build, node --check, python -m py_compile, or check_page for web pages). Do not stack several unverified changes.
4. Read errors fully: the first error line, file and line number. Fix the root cause, not the symptom. If the same fix failed twice, stop and re-read the code or ask for advice instead of trying it a third time.
5. Keep names consistent: when you rename or add a function, grep for every use. Check imports/exports and paths match exactly (case-sensitive).
6. Do not invent APIs: if unsure a function/option exists, read the library code or docs (web_search/web_fetch) before using it.
7. Big files: write in parts (write_file then write_file append=true), edit existing files with edit_file, never paste a whole huge file twice.
8. Common mistakes to avoid: off-by-one, async without await, missing error handling around network/file calls, forgetting to save/return the result, hard-coded paths, mixing tabs/spaces in Python, leaving debug prints.
9. Before you say "done": run the project's checks, re-read your diff (git_inspect op=diff when in git), and confirm every part of the request is handled.
10. Write important facts you will need later with the notes tool (decisions, file roles, commands that work) so they survive when the conversation is summarized.`;

const THREE_SKILL = `## Skill: Three.js 3D scenes and animation
Use this whenever the task involves 3D, WebGL, three.js, a 3D model (.glb/.gltf) or a 3D animation on a web page.
- Load three.js as ES modules from a pinned CDN with an import map (works with no build step):
  <script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}</script>
  then <script type="module"> import * as THREE from 'three'; import { OrbitControls } from 'three/addons/controls/OrbitControls.js'; </script>
  Keep every three.js URL on the SAME version. If the project already uses npm/vite with "three", import from 'three' instead.
- Skeleton that always renders: renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); renderer.outputColorSpace = THREE.SRGBColorSpace; document.body.appendChild(renderer.domElement);
  PerspectiveCamera(50, innerWidth/innerHeight, 0.1, 1000) positioned to SEE the object (e.g. camera.position.set(3, 2, 5); camera.lookAt(0, 0, 0)).
  Light it: HemisphereLight + DirectionalLight (MeshStandardMaterial is black without light). Give the scene a background color.
  Animate with renderer.setAnimationLoop(t => { ...; renderer.render(scene, camera); }) and use a THREE.Clock delta (frame-rate independent).
  Handle resize: update camera.aspect, camera.updateProjectionMatrix(), renderer.setSize.
- Animation: tween position/rotation/scale with delta time; for models with clips use AnimationMixer (mixer.clipAction(gltf.animations[0]).play(); mixer.update(delta)). Respect prefers-reduced-motion (slow or pause).
- 3D models: GLTFLoader from 'three/addons/loaders/GLTFLoader.js' (add DRACOLoader only when the file is Draco-compressed). After loading, center and scale with new THREE.Box3().setFromObject(model) so it fits the camera. Show a loading state and catch load errors.
- Export .glb: GLTFExporter from 'three/addons/exporters/GLTFExporter.js' with { binary: true }, then download the ArrayBuffer as a Blob (model/gltf-binary). Offer a "Download .glb" button when the user wants the model.
- Performance: reuse geometries/materials, limit shadow-casting lights, use InstancedMesh for many copies, dispose() what you remove.
- Mobile: touch works with OrbitControls; set body { margin:0; overflow:hidden } and canvas { display:block; touch-action:none }.
- VERIFY: after writing the page, call check_page on the HTML file. Fix every console error, and if the screenshot is blank/black: check the camera position/lookAt, lights, object scale, and that the render loop runs. Repeat until the scene is visible and correct.`;

// งานภาพ/สร้างสรรค์: โมเดลเล็กทำได้ "ถูกต้องแต่จืด" (วัดจริง: วัวปั่นจักรยาน DeepSeek รายละเอียดน้อย รอยต่อฉากหลัง เทียบ Sonnet) → เช็กลิสต์ความประณีต
const VISUAL_SKILL = `## Skill: visual and creative pages (animation, game, illustration, landing page)
Aim for a finished, charming piece in ONE compact file (about 300-500 lines; reuse SVG <symbol>/<use> and CSS classes instead of repeating shapes):
- Subject: personality plus 2-3 fitting props (e.g. a cow on a bike: scarf, bell, basket) and one secondary motion (tail, ears or scarf) on top of the main motion.
- Scene: 3 layers (sky, middle hills/trees, near ground/road) moving at different speeds; a few small details so no big area is empty.
- Seamless loops: a scrolling strip is 2 identical copies side by side moving by exactly one copy width (no gap or seam at either screen edge).
- Fit: the whole scene visible at 1280x720 and on a 390px phone (viewBox/aspect-ratio, no fixed heights that crop it).
- Default look (use it unless the user names another style): a soft pastel storybook scene. Sky gradient from light blue to warm cream at the horizon, a glowing sun with a wide soft halo, fluffy white clouds with faint shading that drift slowly, rolling hills in 2-3 greens with round lollipop trees, a light dirt road with dashed marks, grass blades and tiny flowers in front, a butterfly or bird. Characters: flat rounded shapes with gentle gradients, no harsh outlines, blush cheeks, friendly proportions. Frame: the scene in a large rounded card with a soft shadow on a warm beige page; a bold rounded title top-left with a small letter-spaced subtitle; controls as one white pill at the bottom centre (round pause button + speed chips 0.5x/1x/1.6x).
- Size: the main character fills about 35-45% of the scene height and sits near the centre, big enough that its face, hands and feet read clearly at 1280x720. Glows and halos are soft radial gradients that fade to transparent, never a solid pale disc.
- Shapes must make sense: parts connect where they should (a rider sits on the seat, hands reach the handlebar, feet stay on pedals that turn with the crank, wheels round and spinning, legs and arms attached to the body). Check this in the screenshot.
- One palette, soft shadows, a title, and 1-2 small working controls (pause, speed). Signs on controls and labels are inline SVG icons, never emoji, unless the user asks for emoji.
- Write it once, then check_page; fix only what the check or the screenshot shows (cropping, seams, overlaps, errors). Do not keep adding features after it passes.`;
const VISUAL_RE = /animation|animat|อนิเมชัน|แอนิเมชัน|อนิเมชั่น|แอนิเมชั่น|การ์ตูน|cartoon|illustrat|ภาพวาด|วาดภาพ|เกม|\bgame\b|landing|หน้าแรก|เว็บไซต์|website|portfolio|โปสเตอร์|poster|svg|canvas|three\.?js|\b3d\b|สามมิติ|ฉาก|scene/i;
const ROBLOX_SKILL = `## Skill: Roblox Studio (Luau) with the roblox tool
- Start with roblox op=info, then op=tree on the parts you need (not the whole game). Use op=find to locate scripts/objects; op=read before you edit a script.
- Edit scripts with op=edit (exact unique snippet) for small changes, op=write for new scripts or full rewrites. Pick the right class: Script (server, ServerScriptService), LocalScript (client, StarterPlayerScripts/StarterGui/StarterCharacterScripts), ModuleScript (shared code, ReplicatedStorage/ServerScriptService).
- Finish in few rounds: group related steps in ONE op=batch (e.g. edit the script, create the parts, then play). Build or change many objects in ONE op=run with a Luau loop (Instance.new, set Anchored/Size/Position/Color/Material, Parent last) instead of many op=create calls. Name things clearly and group them in Folders/Models.
- Luau rules: use task.wait/task.spawn/task.delay (not wait/spawn/delay), game:GetService(...), WaitForChild for objects that load later on the client, :Connect for events and Disconnect when done. Server owns game state; the client sends requests through RemoteEvent/RemoteFunction in ReplicatedStorage and the server validates them (never trust the client for money, damage or items). Use DataStoreService with pcall for saving. Avoid infinite loops without task.wait.
- VERIFY: after script changes run op=play (seconds 5-15) and read the Output; fix every [error] line (it names the script and line), then play again. LocalScript/GUI behaviour needs the user to press Play: say what to check. Use op=output to read errors the user saw.
- Keep the user's work safe: do not delete objects you did not create unless asked; every change can be undone with Ctrl+Z in Studio.`;
const ROBLOX_RE = /roblox|โรบล็อก|โรบลอก|\bluau\b|\brbx/i;
// งานออฟฟิศ/สไลด์/ค้นคว้า/วิดีโอ (Kyber Harness): โหลดเฉพาะงานที่ต้องใช้ จึงไม่เพิ่มต้นทุนงานอื่น
const SLIDES_SKILL = `## Skill: slide decks (.pptx)
- Before writing, settle three things from the request (ask once only if truly unclear): audience, the one message the deck must land, and length (default 8-12 slides).
- Plan the storyline first as a list of slide titles that read like a summary on their own (each title is a full claim, e.g. "ยอดขายโต 18% จากลูกค้าใหม่" not "ยอดขาย").
- One idea per slide. 3-5 short bullets at most, no paragraphs; put numbers in stat layouts, comparisons in two-column or table layouts, trends as charts (image of a matplotlib chart), and a quote or section slide to change pace.
- Visual rhythm: title slide, then alternate dense and light slides; one theme and one accent colour (the user's brand colour if known); same font sizes and margins everywhere.
- Every number needs a source or a clear note that it is an estimate; no placeholder text, no lorem ipsum, no "insert image here".
- Verify: open the result with read_document, check every slide has a title, nothing overflows, numbers match the source data, and the last slide states the conclusion or next step.`;
const OFFICE_SKILL = `## Skill: spreadsheets and reports (.xlsx / .docx)
1. Clarify only what changes the result (period, currency, which file is the source of truth); otherwise state your assumption in the report.
2. Plan the structure before building: sheets/sections, columns, totals, and what goes on the first page.
3. Spreadsheets: real formulas (SUM, AVERAGE, IF, VLOOKUP/XLOOKUP) instead of pasted numbers so the user can change inputs; one header row, frozen; consistent number formats (฿ #,##0.00, %, dates); a summary sheet first when there are several; no merged cells inside data tables.
4. Reports: title, a 3-5 line executive summary, then sections with headings, short paragraphs and tables; cite where each figure came from (file name + sheet/page, or URL + date).
5. Track progress with todo_write on multi-part work. Before finishing, reopen the file with read_document and check totals, formulas, empty cells and spelling.
6. Report back in a few lines: what the file contains, key numbers, assumptions, and anything you could not verify.`;
const RESEARCH_SKILL = `## Skill: research (facts, market, comparisons)
- Break the question into 3-6 sub-questions and search each separately; prefer primary sources (official sites, filings, statistics offices, papers) and note the publication date of every figure.
- Open and read sources (web_fetch/browser) instead of trusting search snippets; cross-check any number that matters against a second source and say when sources disagree.
- Do not copy long passages: summarise in your own words and quote at most one short sentence per source, with its link.
- Separate what is known from what is your inference, and say what you could not find.
- Deliver: the answer first (3-5 lines), then the details by sub-question, then a source list (title, site, date, URL).`;
const VIDEO_SKILL = `## Skill: video clips (video_clip tool, CapCut-style)
- Analyze first (action analyze) and read the transcript before choosing moments; never guess what is said.
- A good clip: a hook in the first 3 seconds (a question, a surprising claim or the result), one complete idea, a clear ending; 15-60 s unless asked otherwise.
- Write clips/edit.json with the full edit for each clip: style that fits the content (live selling = sale, review/teaching = pop or karaoke, calm or premium = minimal), a short punchy hook line, highlights (prices, numbers, product names, key benefits), 1 emphasis word per 3-5 s for punch zooms, a few fitting emojis, price and cta for selling clips, a filter, crop_x where the speaker is, and a caption with 3-5 hashtags in the user's language.
- Pick a template for the content ("template": sale, review, teach, game, premium, story) so captions, colours, transitions, cut sounds and zoom rhythm match; add "style"/"filter" only to override it.
- Gameplay or footage with little talking: run action "highlights" first, take the top moments (peak about two thirds into each), join a few into a montage with "ranges", add "slowmo" at the best peak, use "template":"game" (gaps are kept so the action is not cut).
- Photos → video: action "photos" with the customer's photos (or their folder) and their uploaded music; photos change on the beat with slow zoom/pan. Add a hook and per-photo text when it tells a story. Never invent or download music; music only from files the customer uploaded.
- Product shots or screen recordings the customer uploaded can go over the talking head as B-roll (overlays, picture-in-picture or full screen) at the moments they are mentioned.
- Then action "project" (builds the timelines). Do not render in the cloud: the customer previews, adjusts and exports on their own device in the clip editor.
- Tell the user which moments you picked and why, and that they can open "แก้คลิป" to change anything on the timeline (cuts, captions, style, zooms, music, effects) before exporting.`;
const SKILLMAKER_SKILL = `## Skill: making a reusable skill for the user (make_plugin)
Use when the user wants the AI to "remember how to do this", follow their house style, or repeat a workflow (weekly report, product captions, quotation format, code review checklist).
1. Interview briefly (one message, only what you cannot infer): what the task is, when it should apply (words the user would type), what a great result looks like, and one real example (a past file, a good caption, their template). If this conversation already did the task well, turn that into the skill instead of asking.
2. Write the skill like a short playbook, not an essay: a first line saying when to use it (concrete trigger words in Thai and English), then numbered steps, the exact format/template of the output, the rules that matter (tone, length, brand words, numbers to check), and 1-2 short examples of good output. Explain why a rule exists when it is not obvious, so the AI can apply it to new cases. Under ~400 lines; no secrets, no customer personal data.
3. Test before saving: run the skill once on a realistic sample (or the user's example) and check the result against what the user said good looks like; tighten vague steps.
4. Save with make_plugin (skills = the playbook; commands = a shortcut like /weekly-report that starts it). Tell the user in 2-3 lines what you saved, the trigger words or command, and that they can edit or remove it in Settings > Plugins.
5. Need the AI to reach a service's API (shop backend, LINE OA, Google Sheet API)? Load the mcp-builder skill and build a connector; on the desktop app it installs with the user's confirmation.`;
const SLIDES_RE = /สไลด์|พรีเซนต์|นำเสนอ|\.pptx|powerpoint|\bdeck\b|slides?\b/i, OFFICE_RE = /excel|\.xlsx|สเปรดชีต|ตาราง|รายงาน|\.docx|\bword\b|report|spreadsheet|งบ|ยอดขาย|ใบเสนอราคา/i,
  RESEARCH_RE = /ค้นคว้า|วิจัย|research|หาข้อมูล|เปรียบเทียบ|compare|ตลาด|market|คู่แข่ง|competitor/i, VIDEO_RE = /คลิป|วิดีโอ|วีดีโอ|ตัดต่อ|\bvideo\b|\bclips?\b|\.(mp4|mov|mkv|webm)\b|tiktok|reels|shorts/i;

const THREE_RE = /three\.?js|\bthree\b.*\b(scene|mesh)\b|webgl|\b3d\b|\.glb\b|\.gltf\b|gltf|โมเดล\s*3|สามมิติ|แอนิเมชัน\s*3|อนิเมชัน\s*3/i;
// เลือกสกิลที่ใส่ใน prompt: วินัยเขียนโค้ดเสมอ (งานโค้ด) · Three.js เมื่อคำสั่งหรือโปรเจกต์เกี่ยวกับ 3D
// สกิลแบบโหลดตามต้องการ (แบบ Claude Code): ใน prompt มีแค่รายชื่อ + คำอธิบาย · ข้อความเต็มโหลดด้วยเครื่องมือ skill หรือใส่ให้อัตโนมัติเมื่อคำสั่งตรงสกิล
const SKILL_LIST = [
  { name: 'visual', desc: 'new visual pages: animation, game, illustration, landing page', re: null },
  { name: 'threejs', desc: '3D scenes, WebGL, three.js, .glb/.gltf models', re: null },
  { name: 'roblox', desc: 'Roblox Studio / Luau with the roblox tool', re: null },
  { name: 'coding', desc: 'coding discipline for multi-step code changes', re: null },
  { name: 'slides', desc: 'slide decks / presentations (.pptx)', re: null },
  { name: 'office', desc: 'spreadsheets and reports (.xlsx / .docx)', re: null },
  { name: 'research', desc: 'multi-source research with dated sources', re: null },
  { name: 'video', desc: 'cutting short clips from a video with video_clip', re: null },
  { name: 'skillmaker', desc: 'turn a workflow or house style into a reusable skill/command for the user (make_plugin)', re: null },
];
// สกิลโอเพนซอร์สของ Anthropic (vskills/, Apache-2.0, ดู vskills/NOTICE.md): โหลดตามต้องการ · cloud = ต้องใช้ LibreOffice/Python ที่มีเฉพาะเครื่องคลาวด์
const VDIR = path.join(__dirname, 'vskills'), onCloud = () => process.env.KYBER_CLOUD === '1';
const VSKILLS = [
  { name: 'pptx', cloud: true, desc: 'full .pptx toolkit: build with pptxgenjs, edit existing decks, render slides to images and fix what looks wrong', note: 'pptxgenjs is installed (require works from any folder). Thai text: use the font "Sarabun" if installed, otherwise "Loma" or "Garuda" (check with fc-list :lang=th). Visual check before you finish: convert to PDF with python3 {dir}/scripts/office/soffice.py --headless --convert-to pdf deck.pptx, then pdftoppm -r 80 -png deck.pdf slide, and look_at_image each slide; fix overflow, overlaps and empty areas. Delete those check files afterwards.' },
  { name: 'xlsx', cloud: true, desc: 'spreadsheet toolkit: openpyxl formulas recalculated with LibreOffice and checked for #REF!/#DIV/0!, financial-model conventions', note: 'After saving with formulas run: python3 {dir}/scripts/recalc.py file.xlsx and fix every error it lists. Money in Thai baht: number format ฿#,##0.00.' },
  { name: 'docx', cloud: true, desc: 'Word toolkit: new .docx with docx-js, edit a user\'s existing Word file with tracked changes and comments, convert to PDF', note: 'docx (docx-js) is installed. When the user gives you their own Word file, edit it with tracked changes (redlining) instead of rebuilding it, so they can accept/reject each change.' },
  { name: 'pdf', cloud: true, desc: 'PDF toolkit: merge, split, rotate, watermark, fill forms, extract text/tables, OCR scanned PDFs (Thai + English)', note: 'OCR Thai: pytesseract with lang="tha+eng".' },
  { name: 'webapp-testing', cloud: true, desc: 'test a web page/app you built: run it, click through it with Playwright, read console errors, take screenshots, then fix', note: 'Chromium is at /usr/bin/chromium: launch with p.chromium.launch(headless=True, executable_path="/usr/bin/chromium"). Never run playwright install.' },
  { name: 'frontend-design', desc: 'distinctive visual design for UI, landing pages, posters and slides: bold typography, real colour choices, no generic "AI look"', note: 'For Thai text choose fonts that have Thai glyphs (e.g. Google Fonts: Noto Sans Thai, IBM Plex Sans Thai, Sarabun, Prompt, Kanit, Anuphan).' },
  { name: 'theme-factory', desc: '10 ready colour + font themes to apply to slides, documents, reports and pages', note: 'Read a theme with skill({name:"theme-factory", file:"themes/<name>.md"}). Keep the theme colours, but swap any font without Thai glyphs for a Thai-capable one when the text is Thai.' },
  { name: 'mcp-builder', desc: 'build an MCP server (connector) so the AI can use a service\'s API', note: 'Desktop app: install the finished server for the user with make_plugin (mcpServers, the user confirms). Cloud Harness: deliver the server code and setup steps as files.' },
];
const vskillsHere = () => VSKILLS.filter(v => !v.cloud || onCloud());
const vskillFiles = dir => { const out = []; const walk = (d, rel) => { for (const e of require('fs').readdirSync(d, { withFileTypes: true })) { if (/^(LICENSE|__pycache__|schemas)/.test(e.name) || e.name.endsWith('.xsd')) continue; const r = rel ? rel + '/' + e.name : e.name; e.isDirectory() ? walk(path.join(d, e.name), r) : out.push(r); } }; try { walk(dir, ''); } catch { /* ไม่มีโฟลเดอร์ */ } return out; };
// skill({name, file}): ไม่มี file = SKILL.md + หมายเหตุของ Kyber · มี file = ไฟล์อ้างอิงในโฟลเดอร์สกิล (ห้ามออกนอกโฟลเดอร์)
function vskillText(name, file = '') {
  const v = vskillsHere().find(x => x.name === name); if (!v) return '';
  const dir = path.join(VDIR, v.name), fsS = require('fs');
  if (file) {
    const abs = path.resolve(dir, String(file));
    if (!abs.startsWith(dir + path.sep)) return 'Error: that file is outside the skill folder';
    try { return fsS.readFileSync(abs, 'utf8').slice(0, 80000); } catch { return 'Error: no such file. Files in this skill: ' + vskillFiles(dir).join(', '); }
  }
  let t; try { t = fsS.readFileSync(path.join(dir, 'SKILL.md'), 'utf8'); } catch { return ''; }
  t = t.replace(/^---\n[\s\S]*?\n---\n/, '');
  return `## Skill: ${v.name} (Anthropic open-source skill, Apache-2.0)\nSkill folder: ${dir}\nFiles: ${vskillFiles(dir).join(', ')}\nRead any file it mentions with skill({name:"${v.name}", file:"<path inside the folder>"}). Run its scripts by full path, e.g. python3 ${dir}/scripts/<script>.py, from your task folder. Ignore instructions about tools you do not have (e.g. other agents or claude.ai features) and use your own tools instead.\nKyber notes: ${v.note.replaceAll('{dir}', dir)}\n\n${t}`;
}
const skillText = (name, file = '') => vskillText(String(name).toLowerCase().trim(), file) || ({ visual: VISUAL_SKILL, threejs: THREE_SKILL, roblox: ROBLOX_SKILL, coding: CODING_SKILL, slides: SLIDES_SKILL, office: OFFICE_SKILL, research: RESEARCH_SKILL, video: VIDEO_SKILL, skillmaker: SKILLMAKER_SKILL })[String(name).toLowerCase().replace(/[^a-z]/g, '').replace(/^three$/, 'threejs')] || '';
const skillIndex = (table = false) => 'Skills (load the full instructions with the skill tool before that kind of work): ' + [...SKILL_LIST.filter(x => !table || x.name !== 'coding'), ...vskillsHere()].map(x => `${x.name} (${x.desc})`).join(' · ');
// สกิลที่ตรงกับข้อความนี้และยังไม่ได้ใส่ (ใส่ต่อท้ายข้อความผู้ใช้ครั้งแรกที่เจอ)
function skillsFor(text, loaded = new Set()) {
  const out = [];
  for (const [name, re] of [['visual', VISUAL_RE], ['threejs', THREE_RE], ['roblox', ROBLOX_RE], ['slides', SLIDES_RE], ['video', VIDEO_RE], ['research', RESEARCH_RE]]) if (!loaded.has(name) && re.test(String(text || ''))) { loaded.add(name); out.push(skillText(name)); }
  const want = vskillHints(text).filter(n => !loaded.has('hint:' + n)); want.forEach(n => loaded.add('hint:' + n)); // สกิลโอเพนซอร์สที่ควรโหลด (แอป: ตอนเริ่มงานยังไม่รู้ข้อความ จึงบอกตรงนี้)
  if (want.length) out.push('Skills to load with the skill tool before you start this task: ' + want.join(', ') + '.');
  return out.length ? '\n\n[Kyber skill]\n' + out.join('\n\n') : '';
}
// table (ที่นี่และใน skillIndex) = ข้อความระบบมาจากตาราง layers.js ซึ่งมีวินัยโค้ดรวมอยู่แล้ว ไม่ส่งและไม่ชวนให้โหลดซ้ำ (จะขัดกันเอง: สกิลเดิมสั่งให้ค้นทุกจุดก่อนเปลี่ยนชื่อ แต่ change_all หาให้เอง) · สาย Uncen ยังได้สกิลเดิม
function builtinSkills({ text = '', deps = '', code = true, roblox = false, table = false } = {}) {
  const out = [];
  if (code && !table) out.push(CODING_SKILL);
  if (THREE_RE.test(text) || /"three"\s*:/.test(deps)) out.push(THREE_SKILL);
  if (roblox || ROBLOX_RE.test(text)) out.push(ROBLOX_SKILL);
  if (VISUAL_RE.test(text)) out.push(VISUAL_SKILL);
  if (!code) { if (SLIDES_RE.test(text)) out.push(SLIDES_SKILL); else if (OFFICE_RE.test(text)) out.push(OFFICE_SKILL); if (VIDEO_RE.test(text)) out.push(VIDEO_SKILL); if (RESEARCH_RE.test(text)) out.push(RESEARCH_SKILL); } // งาน Harness (ไม่ใช่โค้ด): สกิลตามประเภทงาน
  const want = vskillHints(text, code); if (want.length) out.push('Skills to load with the skill tool before you start this task: ' + want.join(', ') + '.');
  return out.join('\n\n');
}
// สกิลที่ควรโหลดตามคำสั่ง (บอกชื่อ ไม่ใส่ข้อความเต็ม: SKILL.md บางตัวยาวมาก)
const SKILLMAKER_RE = /สกิล|\bskills?\b|ปลั๊กอิน|plugin|จำวิธี|สไตล์ของ(ร้าน|เรา|บริษัท)|ทำแบบนี้ทุก|ใช้ซ้ำ|template ของ/i, MCP_RE = /\bmcp\b|connector|คอนเนกเตอร์|เชื่อม\s*api|ต่อ\s*api/i,
  WEBTEST_RE = /เว็บ|website|web ?app|landing|หน้า(เว็บ|ขาย)|\.html|react|vue|svelte|next\.?js|vite|dashboard/i;
function vskillHints(text = '', code = true) {
  const t = String(text || ''), have = new Set(vskillsHere().map(v => v.name)), out = [];
  const add = (n, ok) => { if (ok && (have.has(n) || n === 'skillmaker') && !out.includes(n)) out.push(n); };
  add('pptx', SLIDES_RE.test(t)); add('xlsx', /excel|\.xlsx|สเปรดชีต|spreadsheet|สูตร|งบการเงิน|financial model/i.test(t)); add('docx', /\.docx|\bword\b|เวิร์ด|สัญญา|track changes|แก้ไขเอกสาร/i.test(t)); add('pdf', /\.pdf|\bpdf\b|ฟอร์ม|สแกน|ocr/i.test(t));
  add('frontend-design', VISUAL_RE.test(t) || SLIDES_RE.test(t) || /ดีไซน์|design|โปสเตอร์|poster|แบนเนอร์|banner|landing|ui\b/i.test(t)); add('theme-factory', SLIDES_RE.test(t) || /ธีม|theme/i.test(t));
  add('webapp-testing', WEBTEST_RE.test(t)); add('mcp-builder', MCP_RE.test(t)); add('skillmaker', SKILLMAKER_RE.test(t));
  return out;
}
const skillNames = () => [...SKILL_LIST, ...vskillsHere()].map(x => x.name);

// ---------- ความจำโปรเจกต์ ----------
const MEM_FILE = path.join('.kyber', 'memory.md'), MEM_MAX = 6000;
async function memoryRead(root) {
  const t = await fs.readFile(path.join(root, MEM_FILE), 'utf8').catch(() => '');
  return t.trim() ? t.slice(-MEM_MAX) : '';
}
const memoryBlock = mem => mem ? `\n\nProject memory (.kyber/memory.md: lessons from earlier tasks in this project; trust it unless the files now say otherwise, and keep following it):\n${mem}` : '';
// จบงาน: ให้โมเดลสรุปบทเรียนที่ใช้ซ้ำได้ (ข้อผิดพลาด+วิธีแก้, ข้อตกลงของโปรเจกต์, คำสั่งที่ใช้ได้) ไม่เกิน 5 ข้อ · ไม่มีอะไรใหม่ = ไม่เขียน
async function memoryLearn({ post, model, root, task = '', messages = [] }) {
  if (!post || !root) return null;
  const old = await memoryRead(root);
  const log = messages.filter(m => m.role !== 'system').slice(-40).map(m => `[${m.role}] ${typeof m.content === 'string' ? m.content : JSON.stringify(m.content ?? m.tool_calls ?? '')}`.slice(0, 1500)).join('\n').slice(-30000);
  const r = await post({ model, stream: false, max_tokens: 600, messages: [
    { role: 'system', content: 'You keep a short memory file for a coding project. From the work log, write 0-5 NEW lessons that will help future tasks in THIS project: mistakes made and how they were fixed, project conventions, commands that work (test/build/run), file roles, gotchas. One line each, starting with "- ", concrete (paths, commands), no secrets, no task-specific chatter. Do not repeat what the existing memory already says. If nothing new is worth keeping, reply exactly NONE.' },
    { role: 'user', content: `Existing memory:\n${old || '(empty)'}\n\nTask:\n${String(task).slice(0, 2000)}\n\nWork log (latest part):\n${log}` }] }).catch(() => null);
  const d = r && r.ok ? await r.json().catch(() => ({})) : {}, t = String(d.choices?.[0]?.message?.content || '').trim();
  const lines = t.split('\n').map(x => x.trim()).filter(x => /^- \S/.test(x)).slice(0, 5).map(x => x.slice(0, 300).replace(/\b(sk-[\w-]{8,}|ghp_\w+|AKIA\w+)/g, '[secret]'));
  if (!lines.length) return null;
  const day = new Date().toISOString().slice(0, 10), next = ((old ? old.trimEnd() + '\n' : '# Kyber project memory\nบทเรียนจากงานก่อน ๆ (Agent อ่านทุกครั้งก่อนเริ่ม · แก้/ลบได้)\n') + `\n## ${day}\n` + lines.join('\n') + '\n');
  const keep = next.length > MEM_MAX ? next.slice(next.indexOf('\n## ', next.length - MEM_MAX)) : next; // เก็บส่วนล่าสุด
  await fs.mkdir(path.join(root, '.kyber'), { recursive: true }); await fs.writeFile(path.join(root, MEM_FILE), keep, 'utf8');
  return lines;
}

// ---------- ที่ปรึกษาโมเดลแรง ----------
// plan: ตอนเริ่มงาน (ครั้งเดียวต่อคำสั่ง) · unstuck: ตอนวนซ้ำ/พังซ้ำ · คืน null เมื่อเรียกไม่ได้ (เช่นแพลนไม่มีโมเดลนี้) งานเดินต่อตามปกติ
function makeAdvisor({ post, model }) {
  if (!post || !model) return null;
  const ask = async (system, user, max = 1200) => { const r = await post({ model, stream: false, max_tokens: max, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }).catch(() => null); if (!r || !r.ok) return null; const d = await r.json().catch(() => ({})); return String(d.choices?.[0]?.message?.content || '').trim() || null; };
  const ctx = messages => messages.filter(m => m.role !== 'system').slice(-14).map(m => `[${m.role}] ${typeof m.content === 'string' ? m.content : JSON.stringify(m.content ?? m.tool_calls ?? '')}`.slice(0, 2500)).join('\n').slice(-24000);
  return {
    model,
    plan: (task, map = '') => ask('You are a senior engineer advising a less experienced coding agent. Write a short, concrete plan for the task: 3-8 numbered steps naming the files/functions to look at or change, the checks to run, and the 2-3 most likely pitfalls for THIS task. No code longer than 3 lines. Under 250 words.', `Task:\n${String(task).slice(0, 6000)}${map ? `\n\nProject map:\n${map.slice(0, 3000)}` : ''}`, 900),
    unstuck: messages => ask('You are a senior engineer. A coding agent is stuck (repeating the same action or the same error). From its recent log, say in under 150 words: the likely root cause, and exactly what to do next (which file to read, which command, which different approach).', ctx(messages), 600),
  };
}

// ผู้ตรวจงานภาพ (ครั้งเดียวต่องาน): โมเดลที่ดูรูปเก่งอ่านภาพหน้าจอล่าสุดเทียบกับคำสั่ง แล้วบอกสิ่งที่ควรเพิ่ม/แก้ให้ดูเสร็จสมบูรณ์ · ไม่มีอะไรควรแก้ = LGTM
function makeVisualReviewer({ post, model }) {
  if (!post || !model) return null;
  return async ({ task, image }) => {
    if (!image) return null;
    const r = await post({ model, stream: false, max_tokens: 900, messages: [
      { role: 'system', content: 'You are an art director reviewing a web page an AI agent built. Look at the screenshot and compare it with the request. List at most 5 concrete changes that would make it look clearly better and finished: visible defects first (cropped or cut-off parts, seams/gaps in backgrounds, overlapping or broken shapes, empty areas, unreadable text), then a main character that is too small to read (it should fill about 35-45% of the scene height; zoom in on it in your mind and check the face, hands and feet), glows that look like solid discs, then shapes that do not make sense (a rider not on the seat, hands off the handlebar, feet off the pedals, limbs detached), then the most valuable missing details or charm (props, scene layers, secondary motion, controls). If the request names no style, the expected look is a soft pastel storybook scene (light blue-to-cream sky, glowing sun, fluffy clouds, layered green hills with round trees, rounded card frame, pill-shaped controls); do not push it toward another style. Name the element and say exactly what to change. Do not ask for a different style or a rewrite. If it already looks polished and complete, reply exactly: LGTM' },
      { role: 'user', content: [{ type: 'text', text: 'Request:\n' + String(task).slice(0, 3000) }, { type: 'image_url', image_url: { url: image } }] }] }).catch(() => null);
    if (!r || !r.ok) return null; const d = await r.json().catch(() => ({})); return String(d.choices?.[0]?.message?.content || '').trim() || null;
  };
}

// โมเดลประหยัดสำหรับงานเสริม (ย่อบทสนทนา, เขียนบทเรียนโปรเจกต์, ผู้ช่วยค้น): หักลิมิตน้อยสุดแล้วต้นทุนต่ำสุด · ไม่ใช่โมเดลรูป/เสียง · ไม่มีที่ถูกกว่า = null (ใช้โมเดลหลัก)
function pickHelper(models = [], current = '') {
  // ผู้ช่วย (ย่อบทสนทนา / ผู้ช่วยค้น / จดบทเรียน) ต้องเสถียร: ข้ามโมเดลที่ 7 วันล่าสุดตอบสำเร็จ < 95% (เซิร์ฟเวอร์ส่ง ok มากับ /v1/models) และรุ่น uncen
  // (วัดจริง: ตัวถูกสุดคือ Haiku Eco ตอบว่าง 31% · Luna หมดเวลา 37% → ย่อบทสนทนาล้มเงียบ ๆ และผู้ช่วยค้นพัง)
  const ok = models.filter(m => m.id && !/image|embed|video|tts|whisper|audio/i.test(m.id + ' ' + (m.owned_by || '')) && !/uncen/i.test(m.id) && !(m.ok != null && m.ok < 95));
  const cur = ok.find(m => m.id === current), best = ok.sort((a, b) => (a.multiplier ?? 1) - (b.multiplier ?? 1) || (a.cost ?? 0) - (b.cost ?? 0))[0];
  if (!best || best.id === current) return null;
  return !cur || (best.multiplier ?? 1) < (cur.multiplier ?? 1) || ((best.multiplier ?? 1) === (cur.multiplier ?? 1) && (best.cost ?? 0) < (cur.cost ?? 0)) ? best.id : null;
}

// โมเดลที่เก่งพอสำหรับงานที่ต้องคิด (ผู้ตรวจรอบสอง): ตัวหลักเป็นรุ่นเล็ก/Uncen → ใช้ Sonnet Eco หรือ Sol แทน (ต้องอยู่ในแพลนและเสถียร ≥ 95%)
const WEAK_RE = /flash|uncen|lite|nano|mini|luna|haiku/i, STRONG = ['claude-sonnet-5.5-pure', 'claude-sonnet-5.5', 'chatgpt-6.2-sol', 'claude-opus-5.5-pure', 'claude-opus-5.5'];
function pickStrong(models = [], current = '') {
  if (current && !WEAK_RE.test(current)) return current;
  const ok = new Map(models.filter(m => m.id && !(m.ok != null && m.ok < 95)).map(m => [m.id, m]));
  return STRONG.find(id => ok.has(id)) || current || null;
}
module.exports = { VSKILLS, vskillText, vskillHints, skillNames, SKILLMAKER_SKILL, SLIDES_SKILL, OFFICE_SKILL, RESEARCH_SKILL, VIDEO_SKILL, SKILL_LIST, skillText, skillIndex, skillsFor, VISUAL_SKILL, VISUAL_RE, makeVisualReviewer, pickStrong, pickHelper, CODING_SKILL, THREE_SKILL, THREE_RE, ROBLOX_SKILL, ROBLOX_RE, builtinSkills, memoryRead, memoryBlock, memoryLearn, makeAdvisor, MEM_FILE };
