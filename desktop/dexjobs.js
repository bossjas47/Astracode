// OpenDex ใช้เครื่องของลูกค้า: รับงานที่ลูกค้ากดอนุมัติบนเว็บแล้วเท่านั้น ทำได้หลายงานพร้อมกันตามแรมของเครื่อง
// · งานเดียว = ทำในโฟลเดอร์จริงเหมือนเดิม · งานที่เข้ามาระหว่างนั้นได้สำเนาของตัวเอง (lanes.js) เทอร์มินัลและเบราว์เซอร์ซ่อนแยกกันอยู่แล้วต่องาน
// · งานที่ต้องใช้โฟลเดอร์จริง (git) หรือโปรเจกต์ใหญ่เกินคัดลอก ต่อคิวทำในโฟลเดอร์จริงทีละงาน
'use strict';
const path = require('path'), fs = require('fs');
const L = require('./lanes');

const NOTE = home => `\n\n[Kyber] This job works in its own copy of the folder, because other jobs are running on this computer at the same time. The files you change are put into the real folder (${home}) when you finish. Work only inside the current folder, do not commit, push or switch branches, and use another port when one is taken. Name files by their path inside the project.`;
const JOIN = (files, box) => `[Kyber] While you worked, another job changed the same lines of these files in the real folder: ${files.slice(0, 40).join(', ')}. The current folder now holds the latest version of every file, with the other job's changes in it. Your own versions of those files are in ${box}/. Put your changes into the latest versions with edits, keep everything the other job did, and check that the result still works. Do nothing else. Finish with one line that starts with "Summary:" and says whether both changes are in.`;
/** ความคืบหน้าสั้น ๆ ให้หน้าเว็บ: เครื่องมือล่าสุดที่งานนี้เรียก */
const stepNote = a => { const f = a?.messages?.filter(m => m.role === 'assistant' && m.tool_calls?.length).at(-1)?.tool_calls?.at(-1)?.function; if (!f) return a ? 'Starting' : ''; let x = {}; try { x = JSON.parse(f.arguments || '{}'); } catch { /* ยังไม่ครบ */ } return `Step ${a.ws?.step || 1} · ${f.name} ${String(x.command || x.path || x.pattern || x.url || '').slice(0, 90)}`.trim(); };
const lastText = a => a?.messages.filter(m => m.role === 'assistant' && typeof m.content === 'string' && m.content.trim()).at(-1)?.content || '';

/** x: { api(path, body), runTask(o, lane), agents, folder(), on(), want(), ram, lanes, version, desk, shot(sid), run(cmd, cwd), said(job, ok, final), report(e), changed() } */
function createDexJobs(x) {
  const jobs = new Map(), turn = []; let inFolder = null, putting = Promise.resolve(), busy = false, boot = true, at = 0, look = false; const pics = new Map();
  const slots = () => L.howMany(x.ram, x.want()), agentOf = j => x.agents.get('dex' + j.id), home = () => x.folder();
  const enter = job => new Promise(ok => { if (!inFolder) { inFolder = job; ok(); } else turn.push([job, ok]); });
  const leave = job => { if (inFolder !== job) return; inFolder = null; const n = turn.shift(); if (n) { inFolder = n[0]; n[1](); } };
  const kill = job => { job.stopped = true; const a = agentOf(job); a?.ac?.abort(); a?.ws?.stopAll(); const i = turn.findIndex(t => t[0] === job); if (i >= 0) { const [, ok] = turn.splice(i, 1)[0]; ok(); } };

  async function start(run) {
    const job = { id: run.id, dex: run.dex, place: 'wait', stopped: false }, sid = 'dex' + run.id, root = home(), alone = !jobs.size; jobs.set(run.id, job); x.changed?.();
    let ok = false, final = '', files = [], extra = {}, lane = null, clash = [];
    const work = (text, maxRounds) => x.runTask({ sid, text, model: run.model || 'claude-sonnet-5.5-pure', mode: 'auto', style: 'code', slot: 'dex', preApproved: true, maxRounds, notify: false }, lane && { dir: lane.dir, home: root });
    const inTurn = f => putting = putting.then(f).catch(e => { x.report(e); return e; }); // เอาไฟล์เข้าโฟลเดอร์จริงทีละงาน
    const bring = async () => {
      const r = await L.bring(lane, job.id, agentOf(job)?.ws?.hist || []); files = [...new Set([...files, ...r.wrote])]; clash = r.clash; if (r.kept.length) extra.kept = r.kept; else delete extra.kept; if (r.gone) extra.gone = r.gone;
      if (r.packs) { const c = await L.installer(root), i = c && await x.run(c, root).catch(e => ({ code: 1, out: e.message })); if (i && i.code) extra.install = c; }
    };
    try {
      if (!alone && !L.needsFolder(run.task)) {
        job.place = 'copying'; const before = () => { const m = new Map(); for (const h of (inFolder && agentOf(inFolder)?.ws?.hist) || []) { const p = L.fwd(path.relative(root, h.a)); if (!p.startsWith('..') && !m.has(p)) m.set(p, h.buf); } return m; };
        lane = await L.openLane(root, path.join(x.lanes, String(run.id)), { before }).catch(e => { x.report(e); return null; });
      }
      if (lane) job.place = 'copy'; else if (!job.stopped) { job.place = 'wait'; await enter(job); if (!job.stopped) job.place = 'folder'; }
      if (!job.stopped) {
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
      final = final.split(lane.dir).join(root); await L.drop(lane); if (extra.kept) extra.where = `.kyber/dex-${job.id}`;
    } else { files = ws?.changed?.() || []; leave(job); }
    const body = { id: job.id, ok, stopped: job.stopped, final: String(final || '(no reply)').slice(0, 8000), changed: files.slice(0, 200), ...extra };
    for (let i = 0; i < 8 && (await x.api('done', body))?.error === 'net'; i++) await new Promise(r => setTimeout(r, x.retry ?? 15e3)); // เน็ตหลุดตอนจบงาน: ผลต้องไม่หาย
    x.agents.delete(sid); pics.delete(job.id); jobs.delete(job.id); at = 0; x.changed?.();
    if (!job.stopped) x.said(job, ok, final);
  }

  /** ภาพเล็กของเบราว์เซอร์ซ่อน: ส่งเฉพาะตอนที่ลูกค้าเปิดกระดานงานดูอยู่ และเมื่อภาพเปลี่ยน */
  async function sendPics() { for (const j of jobs.values()) { const img = await x.shot('dex' + j.id).catch(() => null); if (!img || pics.get(j.id) === img) continue; pics.set(j.id, img); await x.api('shot', { id: j.id, img }); } }

  async function poll() {
    if (busy) return; const on = x.on() && !!home(); if (!on && !jobs.size) return; busy = true;
    try {
      const list = [...jobs.values()], there = on && fs.existsSync(home()), free = there ? Math.max(0, slots() - jobs.size) : 0;
      const note = j => j.place === 'wait' ? 'Waiting for its turn in the folder' : j.place === 'copying' ? 'Making its own copy of the folder' : j.place === 'joining' ? 'Joining its changes with another job' : j.place === 'putting' ? 'Putting the changed files into the folder' : stepNote(agentOf(j));
      const r = await x.api('next', { jobs: list.map(j => ({ id: j.id, note: note(j) })), free, slots: slots(), desk: x.desk, ...(boot ? { boot: 1 } : {}), folder: home() ? path.basename(home()) : '', version: x.version,
        ...(list.length ? { running: list[0].id, note: note(list[0]) } : free ? { ready: 1 } : {}) }); // สองช่องท้าย: เว็บรุ่นก่อนที่รู้จักทีละงาน
      if (!r || r.error) return; boot = false; look = !!r.look; for (const id of Array.isArray(r.stop) ? r.stop : r.stop && list[0] ? [list[0].id] : []) { const j = jobs.get(id); if (j && !j.stopped) kill(j); }
      for (const run of (r.runs || (r.run ? [r.run] : [])).slice(0, 3)) if (!jobs.has(run.id)) start(run).catch(e => { jobs.delete(run.id); x.report(e); });
      if (look && jobs.size) await sendPics();
    } finally { busy = false; at = Date.now(); }
  }
  /** เรียกถี่ ๆ ได้: ว่างอยู่ถามทุก 20 วินาที · มีงาน 8 วินาที · ลูกค้าดูกระดานอยู่ 4 วินาที */
  const tick = (now = Date.now()) => now - at >= (jobs.size ? look ? 4e3 : 8e3 : 20e3) ? poll() : undefined;
  return { poll, tick, state: () => ({ jobs: [...jobs.values()].map(j => ({ id: j.id, dex: j.dex, place: j.place })), slots: slots() }), start, jobs, size: () => jobs.size };
}
module.exports = { createDexJobs, stepNote };
