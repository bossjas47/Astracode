// อ่านสำเนาครั้งเดียว ใช้นาฬิกาเดียวกันทั้งตอนเล่นและเลื่อนย้อน
(() => {
  const root = document.getElementById('replay'), data = JSON.parse(document.getElementById('replay-data').textContent);
  const { steps, duration, dexes } = data, reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function el(parent, tag, cls, value) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value != null) node.textContent = value;
    parent.append(node);
    return node;
  }
  function button(parent, label, action, cls) {
    const b = el(parent, 'button', cls, label);
    b.onclick = action;
    return b;
  }
  function copy(parent, label, value) {
    const b = button(parent, label, async () => {
      try { await navigator.clipboard.writeText(value); b.textContent = 'Copied'; }
      catch { b.textContent = 'Copy failed'; }
      setTimeout(() => { b.textContent = label; }, 1800);
    });
  }
  function clock(ms) {
    const s = Math.max(0, Math.floor(ms / 1000)), pad = n => String(n).padStart(2, '0');
    return (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60);
  }
  const dex = id => dexes.find(d => d.id === id) || { name: 'Dex' };
  // หน้า Dex จาก dots.js (โหลดก่อนไฟล์นี้) · ไม่มีหน้า (Dex ถูกลบไปแล้ว) = ตัวอักษรแรกของชื่อ
  if (window.DOTS) el(document.head, 'style', '', DOTS.css);
  function avatar(parent, d, state = '') {
    const a = el(parent, 'span', 'rp-avatar', d.name.slice(0, 1));
    if (window.DOTS && d.glyph) a.innerHTML = DOTS.face(d.glyph, d.color, state);
    return a;
  }
  const FEEL = { think: 'think', split: 'work', assemble: 'work', check: 'work', done: 'done', failed: 'fail' };

  const head = el(root, 'header'), top = el(head, 'div', 'rp-row');
  el(top, 'strong', 'rp-brand', 'OpenDex replay');
  el(top, 'span', 'rp-chip', clock(duration));
  el(top, 'span', 'rp-chip', data.helpers + (data.helpers === 1 ? ' helper' : ' helpers'));
  el(head, 'h1', '', data.title);
  el(head, 'p', 'rp-ask', data.ask);
  const team = el(head, 'div', 'rp-row rp-team');
  for (const d of dexes) {
    const chip = el(team, 'div', 'rp-chip');
    avatar(chip, d, 'idle'); el(chip, 'strong', '', d.name);
    el(chip, 'span', '', [d.model, d.effort].filter(Boolean).join(' · '));
  }

  let time = reduced.matches ? duration : 0, playing = time < duration, speed = 1, frame, last;
  const deck = el(root, 'main'), controls = el(deck, 'div', 'rp-row rp-controls');
  const play = button(controls, '', toggle, 'rp-play'), restart = button(controls, '↺', replay, 'rp-reset');
  restart.title = 'Restart'; restart.setAttribute('aria-label', 'Restart');
  const elapsed = el(controls, 'span'), range = el(controls, 'input');
  range.type = 'range'; range.min = 0; range.max = duration; range.disabled = !duration;
  range.setAttribute('aria-label', 'Replay time');
  range.oninput = () => { time = +range.value; playing = false; sync(); };
  el(controls, 'span', '', clock(duration));
  const rate = button(controls, '1x', () => { speed = 3 - speed; rate.textContent = speed + 'x'; });
  rate.title = 'Playback speed';
  const stepBox = el(deck, 'section', 'rp-step'), work = el(deck, 'div', 'rp-work');
  const result = el(deck, 'section', 'rp-result'), final = steps.at(-1);
  el(result, 'h2', '', 'Final report');
  const report = final.report || data.msgs.findLast(m => m.kind === 'report')?.body;
  if (report) el(result, 'p', '', report);
  if (data.site && /^\/s\/[\w-]+\/$/.test(data.site)) {
    const site = el(result, 'a', 'rp-site', 'Open the live site');
    site.href = data.site; site.target = '_blank'; site.rel = 'noopener';
  }
  if (data.files.length) el(result, 'h3', '', 'Files');
  for (const f of data.files) {
    const details = el(result, 'details'), summary = el(details, 'summary');
    el(summary, 'strong', '', f.name); el(summary, 'small', '', f.size.toLocaleString() + ' chars');
    copy(details, 'Copy', f.code); el(details, 'pre', '', f.code);
  }
  const actions = el(result, 'div', 'rp-row rp-actions');
  el(actions, 'a', '', 'Build your own team on OpenDex').href = '/dex';
  button(actions, 'Replay', replay); copy(actions, 'Copy link', location.href);

  const thread = el(root, 'section', 'rp-thread');
  el(thread, 'h2', '', 'Thread');
  const feed = el(thread, 'div');
  const messages = data.msgs.map(m => {
    const row = el(feed, 'article'), d = dex(m.who);
    if (m.who) avatar(row, d);
    const body = el(row, 'div');
    el(body, 'strong', '', m.who ? d.name : 'User');
    if (m.kind !== 'text') el(body, 'small', '', m.kind);
    el(body, 'p', '', m.body); el(row, 'time', '', clock(m.at));
    row.hidden = true;
    return { row, at: Math.min(duration, m.at) };
  });

  // trace เริ่มนับจากเวลาเปิดเลน ส่วน stages นับจากต้นงาน
  function chars(l, t) {
    let x = l.at, y = 0;
    for (const [ms, n] of l.trace) {
      const next = l.at + ms;
      if (next > t) return Math.floor(y + (n - y) * (t - x) / (next - x));
      x = next; y = n;
    }
    return Math.floor(y + (l.text.length - y) * (t - x) / (l.end - x));
  }
  function lane(l, i) {
    const card = el(work, 'section', 'rp-lane'), bar = el(card, 'div', 'rp-row');
    el(bar, 'strong', '', l.file || l.slot || 'Helper ' + (i + 1));
    const status = el(bar, 'span'), task = el(card, 'p', '', l.task), code = el(card, 'pre');
    task.tabIndex = 0;
    let prev, count;
    return t => {
      const done = t >= l.end, state = done ? (l.ok ? 'done' : 'failed') : t < l.at ? 'queued' : 'working';
      if (prev !== state) {
        card.dataset.state = prev = state;
        status.textContent = { done: '✓ Done', failed: '× Failed', queued: 'Queued', working: 'Working' }[state];
      }
      const n = done ? l.text.length : t < l.at ? 0 : Math.min(l.text.length, chars(l, t));
      if (n !== count) { code.textContent = l.text.slice(0, n); count = n; code.scrollTop = code.scrollHeight; }
    };
  }
  const names = ['think', 'split', 'assemble', 'check', 'done'];
  let current, rail, lanes, previous, lead;
  function showStep(s) {
    current = s; previous = null; stepBox.replaceChildren(); work.replaceChildren();
    const d = dex(s.dex_id), row = el(stepBox, 'div', 'rp-row');
    lead = avatar(row, d);
    const info = el(row, 'div');
    el(info, 'small', '', 'Step ' + (steps.indexOf(s) + 1) + ' of ' + steps.length + ' · ' + d.name);
    el(info, 'h2', '', s.title);
    rail = el(stepBox, 'ol');
    lanes = s.lanes.map(lane);
    work.style.setProperty('--cols', Math.min(4, lanes.length));
  }
  function render() {
    const end = time >= duration, s = steps.findLast(step => step.at <= time) || steps[0];
    if (current !== s) showStep(s);
    const stamp = clock(time);
    if (elapsed.textContent !== stamp) {
      elapsed.textContent = stamp;
      range.setAttribute('aria-valuetext', stamp + ' of ' + clock(duration));
    }
    range.value = Math.floor(time);
    range.style.setProperty('--pct', (duration ? time / duration * 100 : 100) + '%');
    const stage = time >= s.end ? s.status : s.stages.findLast(([at]) => at <= time)?.[1] || (time >= s.at ? 'think' : 'queued');
    if (stage !== previous) {
      previous = stage; rail.replaceChildren();
      const d = dex(s.dex_id); if (window.DOTS && d.glyph) lead.innerHTML = DOTS.face(d.glyph, d.color, FEEL[stage] || 'idle');
      const terminal = time >= s.end || stage === 'failed', active = terminal ? 4 : names.indexOf(stage);
      names.forEach((name, i) => {
        const reached = s.stages.some(([at, key]) => key === name && at <= time);
        const item = el(rail, 'li', i === active ? 'rp-current' : reached ? 'rp-past' : '', i === 4 && terminal ? stage : name);
        if (i === active) item.setAttribute('aria-current', 'step');
      });
      rail.dataset.stage = stage;
    }
    result.hidden = !end; work.hidden = end || !lanes.length || (stage === 'think' && time < s.lanes[0].at);
    if (!work.hidden) lanes.forEach(update => update(time));
    let changed = false, any = false;
    for (const { row, at } of messages) {
      if (row.hidden !== (time < at)) { row.hidden = time < at; changed = true; }
      if (!row.hidden) any = true;
    }
    thread.hidden = !any;
    if (changed) feed.scrollTop = feed.scrollHeight;
  }

  // หยุดนาฬิกาเมื่อสลับแท็บ ไม่ข้ามช่วงที่ไม่ได้ดู
  function tick(now) {
    if (now - last >= 32) {
      time = Math.min(duration, time + (now - last) * speed * duration / 30000); last = now;
      if (time >= duration) { playing = false; sync(); return; }
      render();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame); render();
    play.disabled = restart.disabled = rate.disabled = !duration;
    play.title = playing ? 'Pause' : 'Play'; play.setAttribute('aria-label', play.title);
    play.classList.toggle('rp-playing', playing);
    if (playing && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }
  function replay() { time = 0; playing = duration > 0; sync(); controls.scrollIntoView({ block: 'nearest' }); }
  function toggle() { if (time >= duration) return replay(); playing = !playing; sync(); }
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('keydown', e => {
    if (e.code !== 'Space' || e.target.closest('button,summary,a')) return;
    e.preventDefault(); if (!e.repeat) toggle();
  });
  sync();
})();
