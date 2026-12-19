// ตัวเฝ้าของ OpenDex ที่เป็นโค้ดธรรมดา (ไม่เรียกโมเดล): เว็บ (ไล่หน้า/ไฟล์/ฟอร์ม) และ GitHub repo · ทุกฟังก์ชันรับตัวดึง f เพื่อทดสอบ
export function safeUrl(s) {
  let u; try { u = new URL(String(s || '').trim()); } catch { return null; }
  const h = u.hostname.toLowerCase().replace(/\.+$/, '');
  if (!/^https?:$/.test(u.protocol) || u.port || u.username || u.password || !h.includes('.') || /^(localhost|.*\.local|.*\.internal|.*\.localhost|.*\.lan|.*\.intranet|\d+\.\d+\.\d+\.\d+|\[.*\])$/.test(h)) return null;
  u.hash = ''; return u;
}
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; KyberDex/1.0)', accept: 'text/html,*/*' };
export const get = (u, ms, init) => fetch(u, { headers: UA, ...init, redirect: 'manual', signal: AbortSignal.timeout(ms) }).catch(e => ({ ok: false, status: 0, _err: String(e.message || e).slice(0, 80) }));
const bad = s => !s || s === 404 || s === 410 || s >= 500;
const binary = /\.(zip|pdf|png|jpe?g|gif|webp|svg|ico|bmp|avif|tiff?|mp4|exe|dmg|apk)$/i;
const byPath = (a, b) => a.path.localeCompare(b.path);
function sig(data) {
  let n = 2166136261;
  for (const c of JSON.stringify(data)) n = Math.imul(n ^ c.codePointAt(0), 16777619);
  return (n >>> 0).toString(36);
}
async function cancel(body) { try { await body?.cancel(); } catch { /* closed */ } }
async function readHtml(r) {
  let left = 400e3, html = '';
  const decoder = new TextDecoder(), reader = r.body?.getReader?.();
  if (!reader) return decoder.decode(new TextEncoder().encode((await r.text()).slice(0, left)).subarray(0, left));
  try {
    while (left > 0) {
      const { done, value } = await reader.read();
      if (done) break;
      html += decoder.decode(value.subarray(0, left), { stream: true });
      left -= value.length;
    }
    return html + decoder.decode();
  } finally { await cancel(reader); }
}
function attrs(tag) {
  const a = Object.create(null);
  for (const m of tag.matchAll(/([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))
    a[m[1].toLowerCase()] = (m[2] ?? m[3] ?? m[4] ?? '').replace(/&amp;/gi, '&');
  return a;
}
function fields(html) {
  const params = new URLSearchParams();
  let named = false;
  for (const m of html.matchAll(/<input\b([^>]*)>|<(select|textarea)\b([^>]*)>([\s\S]*?)<\/\2\s*>/gi)) {
    const a = attrs(m[1] ?? m[3]), type = (a.type || 'text').toLowerCase();
    if (!a.name) continue;
    named = true;
    if ('disabled' in a) continue;
    const add = value => params.append(a.name, value);
    if (m[2]?.toLowerCase() === 'select') {
      const opts = [...m[4].matchAll(/<option\b([^>]*)>([^<]*)/gi)].map(o => ({ ...attrs(o[1]), text: o[2].trim() })).filter(o => !('disabled' in o));
      const chosen = opts.filter(o => 'selected' in o);
      if (!chosen.length && opts.length && !('multiple' in a)) chosen.push(opts[0]);
      for (const o of chosen) add(o.value ?? o.text);
    } else if (m[2] || /^(text|email|search|url|tel|password)$/.test(type)) add('test');
    else if (/^(checkbox|radio)$/.test(type)) { if ('checked' in a) add(a.value ?? 'on'); }
    else if (!/^(button|submit|reset|file|image)$/.test(type)) add(a.value || '');
  }
  return { named, params };
}
async function batch(items, fn) {
  const results = [];
  for (let i = 0; i < items.length; i += 6) results.push(...await Promise.all(items.slice(i, i + 6).map(fn)));
  return results;
}

export async function checkSite(url, f = get, opt = {}) {
  let root = safeUrl(url); const limit = Math.min(60, Math.max(1, Math.floor(opt.pages ?? 25)));
  const out = { ok: false, status: 0, ms: 0, err: '', title: '', forms: 0, checked: 0, broken: [], assets_broken: [], slow: [], form_issues: [] };
  const seen = new Set([root?.href]), assets = new Map(), probes = [];
  let remaining = 60;
  function local(value, base) {
    try {
      const u = safeUrl(new URL(value, base));
      if (u?.origin === root.origin) return u;
    } catch { /* malformed */ }
  }
  async function request(u, page = false, first = false) {
    const start = Date.now(), timeout = first ? 12000 : 8000;
    try {
      for (let i = 0; i <= 5 && remaining; i++) {
        remaining--;
        const r = await f(u, Math.max(1, timeout - (Date.now() - start)), { method: 'GET', redirect: 'manual' });
        const loc = r.status >= 300 && r.status < 400 && r.headers?.get('location');
        if (loc) {
          await cancel(r.body);
          let next = local(loc, u);
          if (first && !next) { try { next = safeUrl(new URL(loc, u)); } catch { /* เสีย */ } if (next) { root = next; seen.add(next.href); } } // หน้าแรกย้ายโดเมน (เช่นไป www): ตามไป แล้วใช้โดเมนนั้นเป็นหลัก
          if (!next || !remaining) return { u, status: r.status, ok: false };
          u = next; continue;
        }
        let html = '';
        if (page && r.ok && /html/i.test(r.headers?.get('content-type') || '')) html = await readHtml(r);
        else await cancel(r.body);
        return { u, html, ok: r.ok, status: r.status, err: r._err || '' };
      }
      throw Error('redirect limit');
    } catch (e) { return { u, status: 0, ok: false, err: String(e.message || e).slice(0, 80) }; }
  }
  function forms(html, u) {
    for (const m of html.matchAll(/<form\b([^>]*)>([\s\S]*?)(?:<\/form\s*>|$)/gi)) {
      out.forms++;
      const a = attrs(m[1]), method = (a.method || 'get').toLowerCase(), action = a.action || u.pathname;
      const issue = issue => out.form_issues.push({ page: u.pathname, action, method, issue });
      const { named, params } = fields(m[2]);
      if (!named) issue('no-named-fields');
      let target; try { target = new URL(a.action || u.href, u); } catch { continue; }
      if (u.protocol === 'https:' && target.protocol === 'http:') issue('insecure-action');
      const dest = local(target, u);
      if (!dest || probes.length >= 60) continue;
      const probe = { u: dest, issue: () => issue('action-broken') };
      probes.push(probe);
      if (method === 'get') {
        const submit = new URL(dest);
        submit.search = params.toString();
        if (submit.href === dest.href) probe.issue = () => { issue('action-broken'); issue('get-form-fails'); };
        else probes.push({ u: submit, issue: () => issue('get-form-fails') });
      }
    }
  }
  if (!root) out.err = 'bad url';
  let queue = root ? [{ u: root, from: root.pathname }] : [];
  for (let depth = 0; depth <= 2 && queue.length && remaining; depth++) {
    const current = queue;
    queue = [];
    await batch(current, async ({ u, from }) => {
      if (!remaining) return;
      out.checked++;
      const start = Date.now(), r = await request(u, true, !depth), ms = Date.now() - start;
      return { r, path: u.pathname, from, ms };
    }).then(results => {
      for (const item of results) {
        if (!item) continue;
        const { r, path, from, ms } = item, { u, html, status } = r;
        if (!depth) Object.assign(out, { ok: r.ok, status, ms, err: r.err || '', title: (html?.match(/<title[^>]*>([^<]{0,120})/i)?.[1] || '').trim() });
        else if (bad(status)) out.broken.push({ path, status, from });
        if (ms > (opt.slowMs ?? 3000)) out.slow.push({ path, ms });
        if (!html) continue;
        const clean = html.replace(/<!--[\s\S]*?-->/g, '').replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/gi, '$1');
        forms(clean, u);
        for (const m of clean.matchAll(/<(a|img|script|link)\b([^>]*)>/gi)) {
          const tag = m[1].toLowerCase(), a = attrs(m[2]);
          if (tag === 'link' && !/\bstylesheet\b/i.test(a.rel)) continue;
          const ref = tag === 'a' || tag === 'link' ? a.href : a.src;
          const dest = ref && local(ref, u);
          if (!dest) continue;
          const job = { u: dest, from: u.pathname };
          if (tag !== 'a') {
            if (assets.size < 30 && !assets.has(dest.href)) assets.set(dest.href, job);
          } else if (depth < 2 && seen.size < limit && !seen.has(dest.href) && !binary.test(dest.pathname)) {
            seen.add(dest.href); queue.push(job);
          }
        }
      }
    });
  }
  const jobs = [...assets.values(), ...probes].slice(0, remaining);
  const checks = await batch(jobs, job => remaining ? request(job.u) : null);
  checks.forEach((r, i) => {
    if (!r || !bad(r.status)) return;
    const { u, from, issue } = jobs[i];
    if (issue) issue();
    else out.assets_broken.push({ path: u.pathname, status: r.status, from });
  });
  for (const key of ['broken', 'assets_broken'])
    out[key] = [...new Map(out[key].map(x => [x.path, x])).values()].sort(byPath);
  out.sig = sig([!out.ok, ...[out.broken, out.assets_broken].map(list => list.map(x => x.path)), out.form_issues.map(x => JSON.stringify(x)).sort()]);
  return out;
}

export const GH = 'https://api.github.com';
const ghFetch = get;
export async function checkGithub(repo, token, f = ghFetch, since = 0) {
  const out = { ok: false, err: '', repo, branch: '', head: '', failing: [], prs: { open: 0, stale: [] }, issues_new: [], alerts: null, release: null, sig: '' };
  const headers = { authorization: 'Bearer ' + token, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'Kyber' };
  async function api(path) {
    try {
      const r = await f(GH + '/repos/' + repo + path, 8000, { headers, redirect: 'manual' });
      if (!r.ok) { await cancel(r.body); throw Error(r._err || 'GitHub ' + r.status); }
      return JSON.parse(await r.text());
    } catch (e) { if (!path) out.err = String(e.message || e); return null; }
  }
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || repo.split('/').some(s => /^\.{1,2}$/.test(s))) out.err = 'bad repo';
  if (out.err) return out;
  const info = await api('');
  if (!info) return out;
  out.ok = true;
  out.branch = info.default_branch;
  // Combined status resolves the branch to a SHA in the same request.
  const [status, pulls, issues, alerts, release] = await Promise.all([
    api('/commits/' + encodeURIComponent(out.branch) + '/status'),
    api('/pulls?state=open&per_page=50'),
    api('/issues?state=open&sort=created&direction=desc&per_page=20'),
    api('/dependabot/alerts?state=open&per_page=100'), api('/releases/latest')
  ]);
  out.head = status?.sha || '';
  const runs = out.head && await api('/commits/' + out.head + '/check-runs?per_page=50');
  for (const c of runs?.check_runs || []) if (['failure', 'timed_out', 'cancelled', 'action_required'].includes(c.conclusion))
    out.failing.push({ name: c.name, url: c.html_url || c.details_url || '' });
  for (const c of status?.statuses || []) if (['failure', 'error'].includes(c.state))
    out.failing.push({ name: c.context, url: c.target_url || c.url || '' });
  out.prs.open = pulls?.length || 0;
  for (const { number, title, updated_at } of pulls || []) {
    const days = Math.floor((Date.now() - Date.parse(updated_at)) / 864e5);
    if (days >= 7 && out.prs.stale.length < 5) out.prs.stale.push({ number, title, days });
  }
  for (const i of issues || []) if (!i.pull_request && Date.parse(i.created_at) > since && out.issues_new.length < 5)
    out.issues_new.push({ number: i.number, title: i.title, url: i.html_url });
  out.alerts = alerts?.length ?? null;
  if (release) out.release = { tag: release.tag_name, at: Date.parse(release.published_at) };
  out.sig = sig([out.failing.map(c => c.name).sort(), out.prs.stale.map(p => p.number).sort(), out.alerts]);
  return out;
}
