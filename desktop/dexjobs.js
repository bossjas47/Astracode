// OpenDex ใช้เครื่องของลูกค้า: รับงานที่ลูกค้ากดอนุมัติบนเว็บแล้วเท่านั้น ทำได้หลายงานพร้อมกันตามแรมของเครื่อง
// · งานเดียว = ทำในโฟลเดอร์จริงเหมือนเดิม · งานที่เข้ามาระหว่างนั้นได้สำเนาของตัวเอง (lanes.js) เทอร์มินัลและเบราว์เซอร์ซ่อนแยกกันอยู่แล้วต่องาน
// · งานที่ต้องใช้โฟลเดอร์จริง (git) หรือโปรเจกต์ใหญ่เกินคัดลอก ต่อคิวทำในโฟลเดอร์จริงทีละงาน
// · งานที่ทำด้วยบัญชี AI ของลูกค้าเอง (run.acct) ใช้โปรแกรมของค่ายนั้น (cliruns.js): ได้สำเนาเสมอ จึงรู้ครบว่าไฟล์ไหนเปลี่ยนแม้โปรแกรมแก้ผ่านคำสั่ง · tools = files ทำในโฟลเดอร์ส่วนตัวของงาน ไม่แตะโฟลเดอร์ของลูกค้า
'use strict';
const path = require('path'), fs = require('fs');
const L = require('./lanes');
const { zipOf } = require('./zipfile');

const NOTE = home => `\n\n[Kyber] This job works in its own copy of the folder, because other jobs are running on this computer at the same time. The files you change are put into the real folder (${home}) when you finish. Work only inside the current folder, do not commit, push or switch branches, and use another port when one is taken. Name files by their path inside the project.`;
const JOIN = (files, box) => `[Kyber] While you worked, another job changed the same lines of these files in the real folder: ${files.slice(0, 40).join(', ')}. The current folder now holds the latest version of every file, with the other job's changes in it. Your own versions of those files are in ${box}/. Put your changes into the latest versions with edits, keep everything the other job did, and check that the result still works. Do nothing else. Finish with one line that starts with "Summary:" and says whether both changes are in.`;
/** ความคืบหน้าสั้น ๆ ให้หน้าเว็บ: เครื่องมือล่าสุดที่งานนี้เรียก */
const stepNote = a => { const f = a?.messages?.filter(m => m.role === 'assistant' && m.tool_calls?.length).at(-1)?.tool_calls?.at(-1)?.function; if (!f) return a ? 'Starting' : ''; let x = {}; try { x = JSON.parse(f.arguments || '{}'); } catch { /* ยังไม่ครบ */ } return `Step ${a.ws?.step || 1} · ${f.name} ${String(x.command || x.path || x.pattern || x.url || '').slice(0, 90)}`.trim(); };
const lastText = a => a?.messages.filter(m => m.role === 'assistant' && typeof m.content === 'string' && m.content.trim()).at(-1)?.content || '';

const HOLD = '.kyber', TEXTS = 12, TEXT_MAX = 3e5, TEXT_ALL = 1.2e6, FILE_MAX = 1e7, KEEP = 14 * 864e5, BINARY = /\.(?:png|jpe?g|webp|gif|pdf|docx|xlsx|pptx|zip)$/i, asText = b => { if (b.length > TEXT_MAX || b.includes(0)) return null; try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return null; } };
/** ไฟล์ที่งานทำไว้ในโฟลเดอร์ส่วนตัว: ข้อความไปกับผลงาน · รูปและเอกสารส่งแยก · เกินกำหนด = รวมเป็น zip ไฟล์เดียว ไม่ทิ้งเงียบ ๆ */
async function collect(box) {
  const all = []; await (async function walk(rel) { for (const it of await fs.promises.readdir(path.join(box, rel), { withFileTypes: true }).catch(() => [])) { const p = rel ? path.join(rel, it.name) : it.name; if (it.isDirectory()) { if (!/^(?:\.kyber|\.git|node_modules|\.venv|__pycache__)$/.test(it.name)) await walk(p); } else if (it.isFile() && all.length < 4000) all.push(p); } })('');
  const texts = [], bins = [], rest = []; let sum = 0; for (const p of all.sort()) { const f = path.join(box, p), st = await fs.promises.stat(f).catch(() => null); if (!st) continue; if (st.size > 5e7) { rest.push([L.fwd(p), null]); continue; } const buf = await fs.promises.readFile(f), t = BINARY.test(p) ? null : asText(buf); if (t !== null) { texts.push({ name: L.fwd(p), content: t }); sum += buf.length; } else if (BINARY.test(p) && buf.length <= FILE_MAX) bins.push([L.fwd(p), buf]); else rest.push([L.fwd(p), buf]); }
  const many = texts.length > TEXTS || sum > TEXT_ALL, pack = [...rest.filter(([, b]) => b), ...(many ? texts.map(t => [t.name, Buffer.from(t.content)]) : []), ...(bins.length > TEXTS ? bins.splice(TEXTS - 1) : [])], out = { files: many ? [] : texts, bins, left: rest.filter(([, b]) => !b).map(([p]) => p) };
  if (pack.length) { const z = zipOf(pack); if (z.length <= FILE_MAX) out.bins.push(['files.zip', z]); else out.left.push(...pack.map(([p]) => p)); } return out;
}

/** x: { api(path, body), runTask(o, lane), agents, folder(), on(), want(), ram, lanes, version, desk, shot(sid), run(cmd, cwd), said(job, ok, final, why), report(e), changed(), work, upload(id, name, buf), accts?: { run(o), any(), list(), programs(), ready(), check(id), claim(who), pc } } */
function createDexJobs(x) {
  const jobs = new Map(), turn = []; let inFolder = null, putting = Promise.resolve(), busy = false, boot = true, at = 0, look = false, knows = false, told = '', toldAt = 0; const pics = new Map();
  const slots = () => L.howMany(x.ram, x.want()), agentOf = j => x.agents.get('dex' + j.id), home = () => x.folder();
  const enter = job => new Promise(ok => { if (!inFolder) { inFolder = job; ok(); } else turn.push([job, ok]); });
  const leave = job => { if (inFolder !== job) return; inFolder = null; const n = turn.shift(); if (n) { inFolder = n[0]; n[1](); } };
  const kill = job => { job.stopped = true; const a = agentOf(job); a?.ac?.abort(); a?.ws?.stopAll(); const i = turn.findIndex(t => t[0] === job); if (i >= 0) { const [, ok] = turn.splice(i, 1)[0]; ok(); } };

  /** ไฟล์ที่มากับงาน (รายงานของขั้นก่อน ข้อความยาวที่แนบ รูป): วางในโฟลเดอร์ที่ไม่นับเป็นผลงาน แล้วบอกโมเดลว่าอยู่ไหน */
  const inputs = async (run, cwd) => { const list = (Array.isArray(run.inp) ? run.inp : []).slice(0, 20), dir = path.join(HOLD, 'dex-in-' + run.id), out = []; if (list.length) await fs.promises.mkdir(path.join(cwd, dir), { recursive: true }); for (const [i, f] of list.entries()) { const n = String(f.name || 'file').split(/[\\/]/).pop().replace(/[<>:"|?*\x00-\x1f]/g, '_').replace(/^\.+/, '').slice(0, 80) || 'file', name = out.some(o => o.endsWith('/' + n)) ? `${i + 1}-${n}` : n; await fs.promises.writeFile(path.join(cwd, dir, name), f.b64 != null ? Buffer.from(String(f.b64), 'base64') : String(f.content ?? '')); out.push(L.fwd(path.join(dir, name))); } return out.length ? `\n\n[Kyber] Files that belong to this job (read them where they matter, do not change them): ${out.join(', ')}` : ''; };
  const boxOf = id => path.join(x.work, String(+id)), here = p => fs.existsSync(p);

  async function start(run) {
    const job = { id: run.id, dex: run.dex, place: 'wait', stopped: false }, sid = 'dex' + run.id, root = home(), alone = !jobs.size, own = !!run.acct && x.accts, box = own && run.tools !== 'all' ? boxOf(run.id) : ''; jobs.set(run.id, job); x.changed?.();
    let ok = false, final = '', files = [], extra = {}, lane = null, clash = [], res = null;
    const work = (text, maxRounds) => own ? x.accts.run({ sid, acct: run.acct, text, cwd: box || (lane ? lane.dir : root), copy: !!(box || lane), tools: box ? 'files' : 'all', model: run.amodel }).then(o => { res = o; }) : x.runTask({ sid, text, model: run.model || 'claude-sonnet-5.5-pure', mode: 'auto', style: 'code', slot: 'dex', preApproved: true, maxRounds, notify: false }, lane && { dir: lane.dir, home: root });
    const inTurn = f => putting = putting.then(f).catch(e => { x.report(e); return e; }); // เอาไฟล์เข้าโฟลเดอร์จริงทีละงาน
    const bring = async () => {
      const r = await L.bring(lane, job.id, agentOf(job)?.ws?.hist || []); files = [...new Set([...files, ...r.wrote])]; clash = r.clash; if (r.kept.length) extra.kept = r.kept; else delete extra.kept; if (r.gone) extra.gone = r.gone;
      if (r.packs) { const c = await L.installer(root), i = c && await x.run(c, root).catch(e => ({ code: 1, out: e.message })); if (i && i.code) extra.install = c; }
    };
    try {
      if (run.acct && !own) throw new Error('This version of the Kyber app cannot use AI accounts. Update the app and ask again.');
      if (box) { job.place = 'copy'; if (+run.from && here(boxOf(run.from))) await fs.promises.rename(boxOf(run.from), box).catch(() => fs.promises.cp(boxOf(run.from), box, { recursive: true })); await fs.promises.mkdir(box, { recursive: true }); }
      else if ((own || !alone) && !L.needsFolder(run.task)) {
        job.place = 'copying'; const before = () => { const m = new Map(); for (const h of (inFolder && agentOf(inFolder)?.ws?.hist) || []) { const p = L.fwd(path.relative(root, h.a)); if (!p.startsWith('..') && !m.has(p)) m.set(p, h.buf); } return m; };
        lane = await L.openLane(root, path.join(x.lanes, String(run.id)), { before }).catch(e => { x.report(e); return null; });
        if (lane && +run.from) await L.pickUp(lane, run.from).catch(e => x.report(e)); // ทำต่อจากงานที่หยุดกลางทาง: ไฟล์ที่ทำค้างไว้อยู่ในสำเนาตั้งแต่เริ่ม
      }
      if (lane) job.place = 'copy'; else if (!box && !job.stopped) { job.place = 'wait'; await enter(job); if (!job.stopped) job.place = 'folder'; }
      if (!job.stopped && own) {
        const cwd = box || (lane ? lane.dir : root), more = await inputs(run, cwd); await work(`${run.prompt || run.task}${more}${lane ? NOTE(root) : ''}`); final = res.final || ''; ok = !job.stopped && res.ok; if (!ok) final = [final, res.failed].filter(Boolean).join('\n\n');
        if (!box && !lane) await fs.promises.rm(path.join(cwd, HOLD, 'dex-in-' + run.id), { recursive: true, force: true }).catch(() => {});
      } else if (!job.stopped) {
        await work(`[OpenDex · ${run.dex}] งานที่ผู้ใช้อนุมัติบนเว็บแล้ว ผู้ใช้ไม่ได้นั่งดูอยู่ ทำให้เสร็จ แล้วปิดท้ายคำตอบด้วยบรรทัดเดียวที่ขึ้นต้นว่า "Summary:" บอกเป็นภาษาง่ายๆ 1-2 ประโยคว่าแก้อะไรและใช้ได้ไหม\n\n${run.task}${lane ? NOTE(root) : ''}`, 80);
        const a = agentOf(job); final = lastText(a); ok = !job.stopped && !!final && !a?.failed; if (!ok && a?.failed) final = [final, a.failed].filter(Boolean).join('\n\n');
      }
    } catch (e) { final = e.message; }
    const ws = agentOf(job)?.ws;
    if (lane) {
      ws?.stopAll(); job.place = 'putting'; const bad = e => { if (e instanceof Error) { ok = false; final = `${final}\n\nThe changed files could not be put into the folder: ${e.message}`; } };
      bad(await inTurn(async () => { if (ok) return bring(); extra.kept = await L.aside(lane, job.id, ws?.hist || []); extra.unfinished = true; }));
      if (ok && clash.length && !job.stopped) { // แก้บรรทัดเดียวกับงานอื่น: ให้งานนี้รวมเองต่อบนไฟล์ล่าสุดหนึ่งรอบ · รวมไม่ได้หรือถูกหยุด = เหมือนเดิม ฉบับของงานนี้อยู่ข้าง ๆ
        const both = clash; job.place = 'joining';
        if (!(await inTurn(() => L.refresh(lane, job.id)) instanceof Error)) {
          const fine = await work(JOIN(both, `.kyber/dex-${job.id}`), 30).then(() => !job.stopped && !agentOf(job)?.failed, e => { x.report(e); return false; });
          if (fine) { job.place = 'putting'; ws?.stopAll(); await inTurn(async () => { await bring(); const kept = extra.kept || [], left = both.filter(p => !files.includes(p) && !kept.includes(p)); /* ไม่ได้ใส่กลับ = ห้ามทิ้งเงียบ ๆ */ if (left.length) extra.kept = [...kept, ...left]; await L.clear(lane, job.id, extra.kept || []); }); const joined = both.filter(p => !extra.kept?.includes(p)); if (joined.length) extra.joined = joined; }
        }
      }
      final = final.split(lane.dir).join(root); await L.drop(lane); if (extra.kept) extra.where = `.kyber/dex-${job.id}`; if (ok && +run.from) await L.clear({ root }, run.from);
    } else if (box) {
      job.place = 'putting'; final = final.split(box + path.sep).join('').split(box).join('.'); const made = await collect(box).catch(e => { x.report(e); return { files: [], bins: [], left: [] }; }), lost = [];
      if (!ok && !job.stopped && (res?.limit || res?.signedOut)) extra.files = made.files; // หยุดกลางทาง: โมเดลของ Kyber หรือคอมเครื่องอื่นต้องทำต่อจากของที่ทำไว้ได้ · โฟลเดอร์ยังอยู่ที่เครื่องนี้
      if (ok) { extra.files = made.files; for (const [name, buf] of made.bins) if ((await x.upload(job.id, name, buf).catch(() => ({ error: 'net' })))?.error) lost.push(name); files = [...made.files.map(f => f.name), ...made.bins.map(([n]) => n)]; if (lost.length || made.left.length) final += `\n\nThese files could not be sent and stay on the computer in ${box}: ${[...lost, ...made.left].slice(0, 12).join(', ')}`; else await fs.promises.rm(box, { recursive: true, force: true }).catch(() => {}); }
    } else { files = ws?.changed?.() || []; leave(job); }
    if (own && !ok && !job.stopped && res?.limit) extra.limit = res.limit; if (own) { extra.acct = run.acct; extra.log = res?.log || []; if (!ok && res?.signedOut) extra.signedOut = true; }
    const body = { id: job.id, ok, stopped: job.stopped, final: String(final || '(no reply)').slice(0, own ? 6e4 : 8000), changed: files.slice(0, 200), ...extra };
    for (let i = 0; i < 8 && (await x.api('done', body))?.error === 'net'; i++) await new Promise(r => setTimeout(r, x.retry ?? 15e3)); // เน็ตหลุดตอนจบงาน: ผลต้องไม่หาย
    x.agents.delete(sid); pics.delete(job.id); jobs.delete(job.id); at = 0; x.changed?.();
    if (!job.stopped) x.said(job, ok, final, extra.limit ? 'limit' : extra.signedOut ? 'signin' : '');
    if (own && res && !res.gone) x.accts.check(run.acct);
  }

  /** ภาพเล็กของเบราว์เซอร์ซ่อน: ส่งเฉพาะตอนที่ลูกค้าเปิดกระดานงานดูอยู่ และเมื่อภาพเปลี่ยน */
  async function sendPics() { for (const j of jobs.values()) { const img = await x.shot('dex' + j.id).catch(() => null); if (!img || pics.get(j.id) === img) continue; pics.set(j.id, img); await x.api('shot', { id: j.id, img }); } }

  async function poll() {
    const on = x.on() && !!home(), acc = x.accts?.list() || []; if (busy || (!on && !x.accts?.any() && !jobs.size && (!told || told === '[]'))) return; busy = true; let again = false;
    try {
      const list = [...jobs.values()], there = on && fs.existsSync(home()), free = there || (acc.length && knows) ? Math.max(0, slots() - jobs.size) : 0; // knows = เซิร์ฟเวอร์รู้จักบัญชี จึงไม่ส่งงานที่ต้องใช้โฟลเดอร์มาให้เครื่องที่ยังไม่เปิดให้ใช้
      const tell = x.accts && JSON.stringify(acc.map(({ busy, ...a }) => a)), news = x.accts && (tell !== told || Date.now() - toldAt > 5 * 60e3);
      const note = j => j.place === 'wait' ? 'Waiting for its turn in the folder' : j.place === 'copying' ? 'Making its own copy of the folder' : j.place === 'joining' ? 'Joining its changes with another job' : j.place === 'putting' ? 'Putting the changed files into the folder' : stepNote(agentOf(j));
      const r = await x.api('next', { jobs: list.map(j => ({ id: j.id, note: note(j) })), free, slots: slots(), desk: x.desk, ...(boot ? { boot: 1 } : {}), folder: on ? path.basename(home()) : '', version: x.version, ...(x.accts ? { acctv: 1, machine: there, pc: String(x.accts.pc || '').slice(0, 40), acct_ids: x.accts.ready(), ...(news && knows ? { accts: acc.slice(0, 60), progs: x.accts.programs().map(({ install, ...p }) => p) } : {}) } : {}),
        ...(list.length ? { running: list[0].id, note: note(list[0]) } : free ? { ready: 1 } : {}) }); // สองช่องท้าย: เว็บรุ่นก่อนที่รู้จักทีละงาน
      if (!r || r.error) return; boot = false; look = !!r.look; if (r.who) x.accts?.claim(String(r.who)); if (news && knows) { told = tell; toldAt = Date.now(); } if (!!r.acctv !== knows) { knows = !!r.acctv; again = knows && !!news; } for (const id of Array.isArray(r.check) ? r.check.slice(0, 60) : []) x.accts?.check(String(id)); for (const id of Array.isArray(r.stop) ? r.stop : r.stop && list[0] ? [list[0].id] : []) { const j = jobs.get(id); if (j && !j.stopped) kill(j); }
      for (const run of (r.runs || (r.run ? [r.run] : [])).slice(0, 3)) if (!jobs.has(run.id)) start(run).catch(e => { jobs.delete(run.id); x.report(e); });
      if (look && jobs.size) await sendPics();
    } finally { busy = false; at = again ? 0 : Date.now(); }
  }
  /** เรียกถี่ ๆ ได้: ว่างอยู่ถามทุก 20 วินาที · มีงาน 8 วินาที · ลูกค้าดูกระดานอยู่ 4 วินาที */
  const tick = (now = Date.now()) => now - at >= (jobs.size ? look ? 4e3 : 8e3 : 20e3) ? poll() : undefined;
  /** งานที่ค้างรอทำต่อเก็บไว้ 14 วัน (ลิมิตเต็มแล้วรอรีเซ็ต) */
  const sweep = async () => { for (const n of await fs.promises.readdir(x.work).catch(() => [])) { const d = path.join(x.work, n), st = await fs.promises.stat(d).catch(() => null); if (st && Date.now() - st.mtimeMs > KEEP) await fs.promises.rm(d, { recursive: true, force: true }).catch(() => {}); } };
  return { sweep, soon: () => { at = 0; }, poll, tick, state: () => ({ jobs: [...jobs.values()].map(j => ({ id: j.id, dex: j.dex, place: j.place })), slots: slots() }), start, jobs, size: () => jobs.size };
}
module.exports = { createDexJobs, stepNote, collect };
