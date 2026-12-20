import { selected, xml } from './dexparse.js';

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

// Configured checks never use the legacy crawler or its internal routes.

const bytes = new TextEncoder();
async function digest(value, size = 24) {
  const hash = await crypto.subtle.digest('SHA-256', bytes.encode(JSON.stringify(value)));
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('').slice(0, size);
}
class WatchError extends Error {}
function valid(ok, reason = 'Invalid check or response') {
  if (!ok) throw new WatchError(reason);
}
function hostname(name, env) {
  valid(typeof name === 'string' && name.length <= 253);
  const h = name.toLowerCase().replace(/\.$/, '');
  valid(h.includes('.') && h.split('.').every(p => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(p)));
  valid(safeUrl('https://' + h)?.hostname === h && !/(^|\.)(home|corp|arpa|kyber|panderx\.xyz|kyber\.ai)$/.test(h));
  if (env.PUBLIC_URL) {
    const own = new URL(env.PUBLIC_URL).hostname;
    valid(h !== own && !h.endsWith('.' + own));
  }
  return h;
}
function publicUrl(value, env) {
  const u = safeUrl(value);
  valid(/^https:\/\/[^/]/i.test(value) && u?.protocol === 'https:' && !/[#\\\s]/.test(value) && !/^https:\/\/[^/]*@/i.test(value));
  hostname(u.hostname, env);
  return u;
}

const records = { A: 1, AAAA: 28, CNAME: 5, MX: 15, TXT: 16, NS: 2 };
function target(c, watch, opt) {
  const env = opt.env || {}, headers = { 'User-Agent': 'KyberDex/1.0' };
  let url, host, request = opt.fetch || fetch;
  if (c.type === 'release') {
    valid(/^[a-z0-9][a-z0-9-]{0,38}\/(?!\.{1,2}$)[\w.-]{1,100}$/i.test(watch));
    valid(['tag','release'].includes(c.mode));
    url = new URL('https://api.github.com/repos/' + watch + (c.mode === 'tag' ? '/tags' : '/releases') + '?per_page=50');
    if (opt.token) headers.Authorization = 'Bearer ' + opt.token;
  } else if (c.type === 'dns') {
    host = hostname(watch, env);
    valid(Object.hasOwn(records, c.rr));
    url = new URL('https://cloudflare-dns.com/dns-query?name=' + host + '&type=' + c.rr);
    headers.Accept = 'application/dns-json';
  } else if (c.type === 'tls') {
    host = hostname(watch, env);
    const probe = env.DEX_TLS_PROBE || env.DEX_TLS_PROBE_URL;
    valid(probe, 'TLS unavailable. Configure a managed certificate probe or use latency for reachability.');
    const binding = typeof probe.fetch === 'function';
    url = new URL('/certificate?host=' + host, binding ? 'https://probe.invalid' : probe);
    valid(url.protocol === 'https:' && !url.username && !url.password && !url.port);
    if (binding) request = probe.fetch.bind(probe);
  } else {
    valid(['price','text','latency','sitemap','feed'].includes(c.type));
    url = publicUrl(watch, env);
    // The operator binding must validate all DNS answers and pin the public
    // destination on each connection. Injected fetch is a trusted test adapter.
    // ไม่มี DEX_EGRESS: ใช้ fetch ของ Worker (ยิงเครือข่ายภายใน/IP ส่วนตัวไม่ได้อยู่แล้ว · publicUrl กรอง IP/ชื่อภายใน/โดเมน Kyber ก่อน)
    if (!opt.fetch) request = env.DEX_EGRESS?.fetch ? env.DEX_EGRESS.fetch.bind(env.DEX_EGRESS) : (u, i) => fetch(u, i);
  }
  return { url, request, headers, host };
}

async function readWatch({ url, request, headers }, latency, clock) {
  const controller = new AbortController();
  let reader, timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new WatchError('Check timed out'));
      controller.abort();
      reader?.cancel().catch(() => {});
    }, 8000);
  });
  async function load() {
    const start = clock();
    const r = await request(url.href, { method: 'GET', headers, redirect: 'manual',
      signal: controller.signal, ...(latency ? { cache: 'no-store' } : {}) });
    const elapsed = clock() - start;
    if (latency || !r.ok || r.redirected || r.status === 206 || controller.signal.aborted) {
      void cancel(r.body);
      valid(r.ok && !r.redirected && r.status !== 206 && !controller.signal.aborted, 'HTTP ' + Number(r.status));
      return elapsed;
    }
    const max = 400 * 1024;
    if (!r.body) {
      valid(!Number(r.headers?.get('content-length')));
      const body = await r.text();
      valid(bytes.encode(body).length <= max);
      return body;
    }
    reader = r.body.getReader();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let size = 0, body = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        const declared = r.headers?.get('content-length');
        if (declared != null && !r.headers.get('content-encoding')) valid(size === Number(declared), 'Incomplete response');
        return body + decoder.decode();
      }
      size += value.byteLength;
      valid(size <= max, 'Response too large');
      body += decoder.decode(value, { stream: true });
    }
  }
  try { return await Promise.race([load(), deadline]); }
  catch (e) { controller.abort(); reader?.cancel().catch(() => {}); throw e; }
  finally { clearTimeout(timer); }
}

const unique = list => [...new Set(list)].sort();
function difference(old, current, label) {
  if (!old) return;
  const before = new Set(old), after = new Set(current);
  const added = current.filter(x => !before.has(x)), removed = old.filter(x => !after.has(x));
  if (added.length || removed.length) return {
    title: label + ' changed · +' + added.length + ' / −' + removed.length,
    examples: [...removed.slice(0, 5).map(x => x + ' removed'), ...added.slice(0, 5).map(x => x + ' added')]
  };
}
function dns(data, rr) {
  valid(!data.TC && [0,3].includes(data.Status) && Array.isArray(data.Answer ?? []));
  if (data.Status === 3) return ['NXDOMAIN'];
  const lower = s => s.toLowerCase().replace(/\.$/, '');
  const rows = [];
  for (const a of data.Answer || []) {
    valid(typeof a.name === 'string' && typeof a.data === 'string' && Number.isInteger(a.type));
    if (a.type !== records[rr] && a.type !== 5) continue;
    const type = a.type === 5 ? 'CNAME' : rr;
    let value = type === 'TXT' ? a.data : lower(a.data.trim());
    if (type === 'MX') {
      valid(/^\d+\s+\S+$/.test(value));
      value = value.replace(/\s+/, ' ');
    }
    rows.push(lower(a.name) + ' ' + type + ' ' + value);
  }
  return unique(rows);
}
const children = (node, name) => node.children.filter(x => x.name === name);
const field = (node, name) => children(node, name)[0]?.text.trim();
function sitemap(root, url, limit = 1000) {
  valid(root.name === 'urlset' && Number.isInteger(limit) && limit <= 1000 && root.children.length && root.children.length <= limit);
  const urls = unique(root.children.map(row => {
    const loc = field(row, 'loc');
    valid(row.name === 'url' && loc && children(row,'loc').length === 1 && !children(row,'loc')[0].children.length);
    const u = new URL(loc, url);
    valid(u.origin === url.origin && !u.username && !u.password);
    u.hash = '';
    return u.href;
  }));
  valid(bytes.encode(JSON.stringify(urls)).length <= 128 * 1024);
  return urls;
}
async function feed(root, url, limit = 20) {
  const atom = root.name === 'feed', channel = atom ? root : children(root,'channel')[0];
  valid((atom || root.name === 'rss' && channel) && Number.isInteger(limit) && limit >= 1 && limit <= 50);
  return Promise.all(children(channel, atom ? 'entry' : 'item').slice(0, limit).map(async row => {
    const title = field(row,'title'), date = field(row,'pubDate') || field(row,'published') || field(row,'updated');
    const link = atom ? children(row,'link').find(x => !x.attrs.rel || x.attrs.rel === 'alternate')?.attrs.href : field(row,'link');
    const id = field(row, atom ? 'id' : 'guid') || (link && new URL(link, url).href);
    valid(id || title);
    return [await digest(id || [title, date]), title || id];
  }));
}
function releases(data, c) {
  valid(Array.isArray(data));
  const rows = [];
  for (const row of data.slice(0,50)) {
    if (row.draft || c.mode === 'release' && !c.prerelease && row.prerelease) continue;
    const id = c.mode === 'tag' ? row.name : row.id;
    valid(typeof id === 'string' && id.length || Number.isSafeInteger(id));
    rows.push([String(id), row.tag_name || row.name || String(id)]);
  }
  return rows;
}
function windowChanges(s, rows, label) {
  const known = new Set(s.seen), fresh = [];
  for (const [id, name] of rows) {
    if (known.has(id)) continue;
    known.add(id);
    fresh.push(name);
  }
  s.seen = [...known].slice(-500);
  const seeded = s.baseline;
  s.baseline = true;
  if (seeded && fresh.length) return { title: fresh.length + ' new ' + label, examples: fresh };
}

function price(s, c, value) {
  const match = /^(?:([A-Z]{3}|[$€£¥])\s*)?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?(?:\s*([A-Z]{3}|[$€£¥]))?$/.exec(value);
  valid(match && !(match[1] && match[4]), 'Ambiguous or missing price');
  const marker = match[1] || match[4];
  const currency = ({ '$':'USD', '€':'EUR', '£':'GBP', '¥':'JPY' })[marker] || marker || c.currency;
  valid(currency && (!c.currency || c.currency === currency) && (!s.baseline || s.baseline.currency === currency));
  const digits = new Intl.NumberFormat('en', { style:'currency', currency }).resolvedOptions().maximumFractionDigits;
  const fraction = match[3] || '';
  const minor = Number(match[2].replaceAll(',', '') + fraction.padEnd(digits,'0'));
  valid(fraction.length <= digits && minor > 0 && Number.isSafeInteger(minor));
  const direction = c.direction ?? 'either', threshold = c.percent ?? 0;
  valid(['up','down','either'].includes(direction) && Number.isFinite(threshold) && threshold >= 0);
  const old = s.baseline?.minor;
  if (!old) { s.baseline = { currency, minor }; return; }
  const delta = minor - old, change = 100 * Math.abs(delta) / old, way = delta > 0 ? 'up' : 'down';
  if (!delta || change < threshold || direction !== 'either' && direction !== way) return;
  s.baseline = { currency, minor };
  const show = n => (n / 10 ** digits).toFixed(digits);
  return { title: currency + ' ' + show(old) + ' → ' + show(minor) + ' · ' + way + ' ' + Number(change.toFixed(2)) + '%' };
}
function certificate(s, c, data, host) {
  const { fingerprint, notAfter, observedAt } = data;
  const utc = x => typeof x === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(x) ? Date.parse(x) : NaN;
  const remaining = (utc(notAfter) - s.checked_at) / 864e5;
  valid(host === data.host && typeof fingerprint === 'string' && fingerprint.length && fingerprint.length <= 256 &&
    Number.isFinite(remaining) && Math.abs(utc(observedAt) - s.checked_at) <= 3600000, 'Invalid or stale certificate observation');
  const days = c.days ?? [30,14,7,1,0];
  valid(Array.isArray(days) && days.length && days.every(x => Number.isInteger(x) && x >= 0));
  const band = [...days].sort((a,b) => a-b).find(x => remaining <= x);
  if (s.baseline?.fingerprint !== fingerprint) s.baseline = { fingerprint, notAfter, band: null };
  if (band == null || s.baseline.band != null && band >= s.baseline.band) return;
  s.baseline.band = band;
  return { sev:'urgent', title: remaining <= 0 ? 'Certificate expired' : 'Certificate expires in ' + Math.ceil(remaining) + ' days', examples:[notAfter] };
}
function latency(s, c, ms) {
  const ratio = c.ratio ?? 1.5, min = c.minMs ?? 500;
  valid(Number.isFinite(ratio) && ratio > 1 && Number.isFinite(min) && min >= 0 && ms >= 0);
  s.samples = [...s.samples, ms].slice(-10);
  if (s.samples.length < 10) return;
  const median = values => values.sort((a,b) => a-b)[Math.floor(values.length / 2)];
  const ref = s.alarm ? s.baseline : median(s.samples.slice(0,7)), recent = median(s.samples.slice(-3));
  s.baseline = ref;
  const slow = recent >= min && recent >= ref * ratio;
  const latched = s.alarm === 'slow' || s.alarm === 'recovering';
  if (!latched && slow && s.alarm === 'rising') {
    s.alarm = 'slow';
    return { title: 'Response rose ' + ref + ' → ' + recent + ' ms', examples:['Edge timing varies by region.'] };
  }
  if (latched && !slow && s.alarm === 'recovering') {
    s.alarm = null;
    return { sev:'ok', title: 'Response recovered to ' + recent + ' ms' };
  }
  s.alarm = latched ? (slow ? 'slow' : 'recovering') : (slow ? 'rising' : null);
}
async function compare(s, c, body, dest, opt) {
  switch (c.type) {
    case 'price': return price(s, c, await selected(body, c.selector, opt.HTMLRewriter));
    case 'text': {
      let value = await selected(body, c.selector, opt.HTMLRewriter);
      if (c.contains) value = (value.match(/[^.!?。！？]+[.!?。！？]*/gu) || []).filter(x => x.includes(c.contains.normalize('NFC'))).join(' ').replace(/\s+/g,' ').trim();
      const old = s.baseline;
      s.baseline = { hash: await digest(value,64), excerpt: value.slice(0,200) };
      if (old && old.hash !== s.baseline.hash) return { title:'Text changed', examples:[(old.excerpt || '∅') + ' → ' + (s.baseline.excerpt || '∅')] };
      return;
    }
    case 'tls': return certificate(s, c, JSON.parse(body), dest.host);
    case 'latency': return latency(s, c, body);
    case 'feed': return windowChanges(s, await feed(xml(body), dest.url, c.limit), 'posts');
    case 'release': return windowChanges(s, releases(JSON.parse(body), c), 'versions');
    case 'dns':
    case 'sitemap': {
      const old = s.baseline;
      s.baseline = c.type === 'dns' ? dns(JSON.parse(body), c.rr) : sitemap(xml(body), dest.url, c.limit);
      return difference(old, s.baseline, c.rr || 'Sitemap');
    }
  }
}
const escapeCard = value => String(value).replace(/[&<>"']/g, x => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[x]);

export async function checkWatch(check, watch, state, opt = {}) {
  const clock = typeof opt.now === 'function' ? opt.now : Date.now;
  const now = typeof opt.now === 'number' ? opt.now : clock();
  const configHash = await digest([watch, Object.entries(check).sort(([a],[b]) => a.localeCompare(b))]);
  const s = { configHash, seq:0, baseline:null, seen:[], samples:[], alarm:null, errors:0,
    ...(state?.configHash === configHash ? state : {}), checked_at:now };
  const cards = [];
  let event, source, log = 'Checked. No change.';
  try {
    const dest = target(check, watch, opt);
    source = check.type === 'release' ? 'https://github.com/' + watch : check.type === 'tls' ? 'https://' + dest.host : dest.url.href;
    const body = await readWatch(dest, check.type === 'latency', clock);
    event = await compare(s, check, body, dest, opt);
    if (s.errors >= 3) { if (!event) s.seq++; log = 'Check recovered.'; }
    s.errors = 0;
    delete s.errorKey;
    if (event) log = 'Change detected.';
  } catch (e) {
    log = e instanceof WatchError ? e.message : 'Check failed. Could not read the response.';
    if (log.includes('unavailable')) return { state:s, cards, log };
    if (++s.errors === 3) event = { sev:'fix', title:'Check failed three times', examples:[log] };
  }
  if (event) {
    const type = typeof check.type === 'string' && /^[a-z]{1,16}$/.test(check.type) ? check.type : 'unknown';
    const key = 'w:' + type + ':' + configHash + ':' + ++s.seq + ':' + await digest(event);
    if (s.errors) s.errorKey = key;
    const lines = (event.examples || []).slice(0,5).map(x => String(x).slice(0,410));
    if (['feed','release'].includes(type)) lines.push('A limited window can miss bursts of updates.');
    if (source) lines.push(source);
    lines.push(new Date(now).toISOString());
    cards.push({ key, sev:event.sev || 'info', title:escapeCard(event.title), body:escapeCard(lines.join('\n')), next:'View source', source });
  }
  return { state:s, cards, log };
}

export function watchConfig(d) {
  let config = d.config ?? d.extra_json;
  if (typeof config === 'string') {
    try { config = JSON.parse(config); } catch { return null; }
  }
  const check = config?.check ?? d.check;
  return check && typeof check === 'object' && !Array.isArray(check) ? check : null;
}

// The caller owns the busy timestamp. Guard every write in the same D1 batch.
export async function runConfiguredWatch(env, d, u, state, busy, opt, unseal, notify) {
  const { DB } = env, check = watchConfig(d);
  const release = () => DB.prepare('UPDATE dexes SET busy=NULL WHERE id=? AND user_id=? AND busy=?').bind(d.id,d.user_id,busy).run();
  try {
    valid(u.id === d.user_id && check);
    const token = check.type === 'release' && u.gh_token && await unseal(env, u.gh_token).catch(() => null);
    const result = await checkWatch(check, d.watch, state, { ...opt, env, token });
    const card = result.cards[0], now = Date.now();
    const status = result.log.includes('unavailable') ? 'unavailable' : result.state.errors ? 'failed' : 'ok';
    let guard = 'id=? AND user_id=? AND busy=? AND state IS ? AND watch IS ? AND kind=?';
    const args = [d.id,u.id,busy,d.state,d.watch,d.kind];
    if (d.rev != null) { guard += ' AND rev=?'; args.push(d.rev); }
    const statements = [];
    if (card) {
      statements.push(DB.prepare("INSERT INTO dex_items (dex_id,user_id,kind,sev,key,title,body,next,thread,status,created_at) " +
        "SELECT id,user_id,'card',?,?,?,?,?,id,'new',? FROM dexes WHERE " + guard +
        " AND NOT EXISTS (SELECT 1 FROM dex_items WHERE user_id=? AND dex_id=? AND kind='card' AND key=? AND status IN ('new','working'))")
        .bind(card.sev,card.key,card.title,card.body,card.next,now,...args,u.id,d.id,card.key));
      statements.push(DB.prepare("INSERT INTO dex_msgs (user_id,dex_id,who,kind,body,data,created_at) " +
        "SELECT user_id,dex_id,dex_id,'finding',title,json_object('item_id',id),? FROM dex_items WHERE changes()=1 AND id=last_insert_rowid() AND user_id=? AND dex_id=? AND key=?")
        .bind(now,u.id,d.id,card.key));
    }
    if (state.errorKey && !result.state.errors) {
      statements.push(DB.prepare("UPDATE dex_items SET status='done',done_at=? WHERE user_id=? AND dex_id=? AND kind='card' AND key=? AND status='new' AND EXISTS (SELECT 1 FROM dexes WHERE " + guard + ')')
        .bind(now,u.id,d.id,state.errorKey,...args));
    }
    statements.push(DB.prepare('UPDATE dexes SET busy=NULL,last_run=?,last_note=?,state=? WHERE ' + guard)
      .bind(now,status === 'ok' ? null : result.log,JSON.stringify(result.state),...args));
    const batch = await DB.batch(statements);
    if (!batch.at(-1).meta.changes) { await release(); return { status:'stale', cards:0 }; }
    const cards = card ? batch[0].meta.changes : 0;
    if (cards && card.sev === 'urgent') await notify(env,u.id,'finding',{ itemId: batch[0].meta.last_row_id, dexId: d.id, title: d.name + ' found something urgent', body: card.title });
    return { status, cards, log:result.log };
  } catch {
    await release();
    return { status:'failed', cards:0 };
  }
}
