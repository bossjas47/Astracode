// คัดลอกจาก astracode/src/threads.js (แอปคอมและเครื่องคลาวด์ใช้ CommonJS): แก้ที่ไฟล์นั้นแล้วสร้างใหม่ เทสต์ใน test/shared.test.js บอกคำสั่ง
// ---------- อ่านกระทู้ทั้งกระทู้ ----------
// เว็บพูดคุยส่วนใหญ่วาดหน้าด้วยสคริปต์หรือกันบอต เปิดหน้าตรง ๆ จึงได้แค่หัวเรื่องหรือไม่ได้อะไรเลย
// ที่นี่อ่านจาก API สาธารณะของเว็บนั้นเอง (ไม่ใช้บัญชี ไม่ใช้คุกกี้) ได้โพสต์เต็มกับคำตอบและคอมเมนต์ เรียงตามที่คนเห็นด้วยมากก่อน
// เว็บที่บอกใน robots.txt ว่าไม่ให้อ่าน (reddit, x, lobsters, ซับของ youtube) ไม่อ่าน และบอกโมเดลตรง ๆ ว่าเพราะอะไร
const { bareHost, unent } = require('./textbits.js');

const UA = 'Mozilla/5.0 (compatible; KyberReader/1.0; +https://kyber.hypatir.dev/bot)', MAX = 220000;
const SE = { 'stackoverflow.com': 'stackoverflow', 'serverfault.com': 'serverfault', 'superuser.com': 'superuser', 'askubuntu.com': 'askubuntu', 'mathoverflow.net': 'mathoverflow.net', 'stackapps.com': 'stackapps' };
const SE_FILTER = '!tmlrJq5LhTV1uF1VlSEYRhQxEAV5S8D'; // ตัวกรองคงที่ของ Stack Exchange: คำถาม + คำตอบ + คอมเมนต์ ในการเรียกครั้งเดียว (โควตานับต่อครั้ง)
const LEMMY = /^(?:lemmy\.[\w-]+|(?:www\.)?lemmy\.world|beehaw\.org|programming\.dev|sh\.itjust\.works|lemm\.ee|feddit\.\w+|discuss\.tchncs\.de)$/, NOTDISC = /^(?:github\.com|gitlab\.com|bitbucket\.org|v2ex\.com|t\.me)$/;

/** ลิงก์นี้เป็นกระทู้ของเว็บไหน · null = ไม่ใช่กระทู้ที่เรารู้จัก */
function threadOf(url) {
  let u; try { u = new URL(url); } catch { return null; } if (!/^https?:$/.test(u.protocol) || u.port) return null;
  const h = bareHost(u.hostname), p = u.pathname, q = u.searchParams; let m;
  if (h === 'news.ycombinator.com' && p === '/item' && /^\d+$/.test(q.get('id') || '')) return { site: 'hn', id: q.get('id') };
  const se = SE[h] || (/^([a-z0-9-]+)\.stackexchange\.com$/.exec(h)?.[1] ?? ''); if (se && se !== 'api') { if ((m = /^\/(?:questions|q)\/(\d+)(?:\/|$)/.exec(p))) return { site: 'se', at: se, id: m[1] }; if ((m = /^\/a\/(\d+)(?:\/|$)/.exec(p))) return { site: 'se', at: se, answer: m[1] }; return null; }
  if (h === 'github.com' && (m = /^\/([\w.-]+\/[\w.-]+)\/(?:issues|pull)\/(\d+)\/?$/.exec(p))) return { site: 'gh', repo: m[1], id: m[2] };
  if (h === 'bsky.app' && (m = /^\/profile\/([\w.:-]+)\/post\/(\w+)\/?$/.exec(p))) return { site: 'bsky', who: m[1], id: m[2] };
  if (h === 'dev.to' && (m = /^\/([\w-]+)\/([\w-]+-[a-z0-9]{3,5})\/?$/.exec(p))) return { site: 'devto', who: m[1], id: m[2] };
  if (h === 'v2ex.com' && (m = /^\/t\/(\d+)/.exec(p))) return { site: 'v2ex', id: m[1] };
  if ((/^(?:m\.|music\.)?youtube\.com$/.test(h) && /^\/(?:watch|shorts\/|live\/)/.test(p)) || h === 'youtu.be') { const id = q.get('v') || p.split('/').pop(); return /^[\w-]{11}$/.test(id) ? { site: 'yt', id } : null; }
  if ((m = /^\/@[\w.@-]+\/(\d{12,})\/?$/.exec(p))) return { site: 'masto', host: u.hostname, id: m[1] };
  if (LEMMY.test(h) && (m = /^\/post\/(\d+)/.exec(p))) return { site: 'lemmy', host: u.hostname, id: m[1] };
  if (!NOTDISC.test(h) && (m = /^((?:\/[\w-]+)?)\/t\/(?:[^/]+\/)?(\d+)(?:\/\d+)?\/?$/.exec(p))) return { site: 'disc', host: u.hostname, base: m[1], id: m[2] };
  return null;
}
/** เว็บที่ขอไม่ให้อ่าน: บอกโมเดลให้พูดตรง ๆ แทนที่จะลองซ้ำหรือเดา */
function shutSite(url) {
  let h; try { h = bareHost(new URL(url).hostname); } catch { return ''; } const on = d => h === d || h.endsWith('.' + d);
  const name = ['reddit.com', 'redd.it', 'x.com', 'twitter.com', 'facebook.com', 'instagram.com', 'tiktok.com', 'linkedin.com', 'threads.net', 'threads.com', 'lobste.rs', 'quora.com'].find(on);
  return name ? `${name} does not let automated readers open its pages, so nothing from it was read. Do not guess what it says and do not try other addresses of the same site. Tell the user, and offer to work from the text if they paste it here.` : '';
}

// เว็บตอบว่า "ขอบ่อยเกินไป" (429): หยุดถามเว็บนั้นตามเวลาที่มันบอก ไม่เวียนถามซ้ำ
const BUSY = new Map(), hostOf = u => new URL(u).hostname, rest = h => { const b = BUSY.get(h); if (b && b < Date.now()) BUSY.delete(h); return BUSY.has(h); };
const J = async (url, { ms = 6000, headers = {}, env = {}, get = fetch } = {}) => {
  const h = hostOf(url), no = status => Object.assign(new Error('status ' + status), { status }); if (rest(h)) throw no(429);
  const gh = h === 'api.github.com', r = await get(url, { headers: { 'user-agent': UA, accept: gh ? 'application/vnd.github+json' : 'application/json', ...(gh && env.GITHUB_TOKEN ? { authorization: 'Bearer ' + env.GITHUB_TOKEN } : {}), ...headers }, signal: AbortSignal.timeout(ms) });
  if (r.status === 429) { if (BUSY.size > 200) BUSY.clear(); BUSY.set(h, Date.now() + Math.min(900, Math.max(60, +r.headers.get('retry-after') || 300)) * 1000); }
  if (!r.ok) { r.body?.cancel().catch(() => {}); throw no(r.status); } return r.json();
};
/** HTML ของคอมเมนต์ → ข้อความ เก็บโค้ด ลิงก์ และรายการไว้ */
const plain = h => unent(String(h ?? '').replace(/<pre[^>]*>\s*(?:<code[^>]*>)?/gi, '\n```\n').replace(/(?:<\/code>)?\s*<\/pre>/gi, '\n```\n').replace(/<\/?code[^>]*>/gi, '`').replace(/<li[^>]*>/gi, '\n- ').replace(/<a\b[^>]*href="(https?:[^"]+)"[^>]*>([^]*?)<\/a>/gi, (_, u, t) => { const s = t.replace(/<[^>]+>/g, '').trim(); return !s || s.startsWith('http') || s.endsWith('…') || s.endsWith('...') ? u : `${s} (${u})`; }).replace(/<\/(?:p|h\d|ul|ol|blockquote|div|tr)>|<p>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const day = t => { const d = typeof t === 'number' ? new Date(t < 1e12 ? t * 1000 : t) : new Date(t || 0); return +d ? d.toISOString().slice(0, 10) : ''; };
const line = (by, up, at, tags = []) => '[' + [by, up > 0 ? `+${up}` : '', at, ...tags].filter(Boolean).join(' · ') + ']';
const pad = (s, n) => (n ? s.split('\n').map(l => '  '.repeat(Math.min(n, 6)) + l).join('\n') : s);
/** ต้นคอมเมนต์ [{ by, up, at, text, tags, kids }] → ข้อความ ย่อหน้าตามชั้นที่ตอบกัน */
function drawTree(list, depth = 0, out = [], left = { n: MAX }) {
  for (const c of list) { const t = c.text?.trim(); if (t) { const s = pad(`${line(c.by, c.up, c.at, c.tags)} ${t}`, depth); if ((left.n -= s.length + 1) < 0) { left.cut = true; break; } out.push(s); } if (c.kids?.length) drawTree(c.kids, depth + (t ? 1 : 0), out, left); }
  return out;
}
const page = (url, { title, head, body, list, total, word = 'comments', order = '', at = 0, note = '' }) => {
  const left = { n: MAX - (body?.length || 0) }, rows = drawTree(list || [], 0, [], left), count = l => l.reduce((n, c) => n + (c.text?.trim() ? 1 : 0) + count(c.kids || []), 0), have = count(list || []), n = Math.max(total || 0, have);
  const text = [head, body?.trim(), rows.length ? `## ${n} ${word}${rows.length < n ? ` (${rows.length} of them below${order ? ', ' + order : ''})` : order ? ` (${order})` : ''}\n${rows.join('\n\n')}` : n ? '' : `(No ${word} yet.)`, note].filter(Boolean).join('\n\n');
  return { title: String(title || '').slice(0, 200), text, at: +new Date(typeof at === 'number' && at < 1e12 ? at * 1000 : at || 0) || 0, n, url };
};

const READ = {
  async hn(t, o) {
    const [d, k] = await Promise.all([J(`https://hn.algolia.com/api/v1/items/${t.id}`, o), J(`https://hacker-news.firebaseio.com/v0/item/${t.id}.json`, o).catch(() => null)]), rank = new Map((k?.kids || []).map((id, i) => [id, i]));
    const tree = l => (l || []).map(c => ({ id: c.id, by: c.author, at: day(c.created_at_i), text: plain(c.text), kids: tree(c.children) })), list = tree(d.children).sort((a, b) => (rank.get(a.id) ?? 1e6) - (rank.get(b.id) ?? 1e6)); // เรียงแบบเดียวกับที่หน้าเว็บจัดอันดับไว้
    return { title: d.title || (d.text ? plain(d.text).slice(0, 90) : 'Hacker News'), head: `Hacker News · by ${d.author} · ${d.points || 0} points · ${day(d.created_at_i)}${d.url ? `\nLinks to: ${d.url}` : ''}`, body: plain(d.text), list, total: k?.descendants, order: 'best first', at: d.created_at_i };
  },
  async se(t, o) {
    const key = o.env?.STACK_KEY ? '&key=' + encodeURIComponent(o.env.STACK_KEY) : '', api = 'https://api.stackexchange.com/2.3/', id = t.id || (await J(`${api}answers/${t.answer}?site=${t.at}${key}`, o)).items?.[0]?.question_id, q = (await J(`${api}questions/${id}?site=${t.at}&filter=${encodeURIComponent(SE_FILTER)}${key}`, o)).items?.[0]; if (!q) return null;
    const say = l => (l || []).filter(c => c.score > 0 || (l.length < 6)).sort((a, b) => b.score - a.score).slice(0, 8).map(c => ({ by: c.owner?.display_name && unent(c.owner.display_name), up: c.score, at: day(c.creation_date), text: plain(c.body) }));
    const list = (q.answers || []).sort((a, b) => (b.is_accepted ? 1e6 : 0) + b.score - (a.is_accepted ? 1e6 : 0) - a.score).map(a => ({ by: a.owner?.display_name && unent(a.owner.display_name), up: a.score, at: day(a.last_edit_date || a.creation_date), tags: a.is_accepted ? ['accepted answer'] : [], text: plain(a.body), kids: say(a.comments) }));
    return { title: unent(q.title), head: `${t.at} · question by ${unent(q.owner?.display_name || '?')} · score ${q.score} · asked ${day(q.creation_date)} · tags: ${(q.tags || []).join(', ')}`, body: plain(q.body), list, word: 'answers and comments', order: 'accepted answer first, then by votes', at: q.last_activity_date };
  },
  async gh(t, o) {
    const at = `https://api.github.com/repos/${t.repo}/issues/${t.id}`, [i, c] = await Promise.all([J(at, o), J(`${at}/comments?per_page=100`, o).catch(() => [])]), who = x => (/^(?:OWNER|MEMBER|COLLABORATOR)$/.test(x.author_association) ? ['maintainer'] : []), md = s => String(s || '').replace(/<!--[^]*?-->/g, '').trim();
    return { title: i.title, head: `GitHub ${t.repo} ${i.pull_request ? 'pull request' : 'issue'} #${t.id} · ${i.state}${i.state_reason ? ` (${i.state_reason})` : i.pull_request?.merged_at ? ' (merged)' : ''} · by ${i.user?.login} · ${day(i.created_at)}${i.labels?.length ? ` · ${i.labels.map(l => l.name || l).join(', ')}` : ''}`, body: md(i.body), total: i.comments, order: 'oldest first', at: i.updated_at,
      list: c.filter(x => !/\[bot\]$/.test(x.user?.login || '')).map(x => ({ by: x.user?.login, up: (x.reactions?.['+1'] || 0) + (x.reactions?.heart || 0) + (x.reactions?.hooray || 0), at: day(x.created_at), tags: who(x), text: md(x.body) })) };
  },
  async bsky(t, o) {
    const api = 'https://public.api.bsky.app/xrpc/', d = await J(`${api}app.bsky.feed.getPostThread?depth=6&parentHeight=20&uri=${encodeURIComponent(`at://${t.who}/app.bsky.feed.post/${t.id}`)}`, o), T = d.thread, one = p => ({ by: '@' + p.author?.handle, up: p.likeCount, at: day(p.record?.createdAt), text: p.record?.text || '' });
    const kids = l => (l || []).filter(x => x.post).sort((a, b) => (b.post.author?.did === T.post.author?.did ? 1e6 : 0) + (b.post.likeCount || 0) - (a.post.author?.did === T.post.author?.did ? 1e6 : 0) - (a.post.likeCount || 0)).map(x => ({ ...one(x.post), kids: kids(x.replies) })), up = []; for (let x = T.parent; x?.post; x = x.parent) up.unshift(one(x.post));
    return { title: `@${T.post.author?.handle} on Bluesky`, head: `Bluesky · ${T.post.author?.displayName || ''} @${T.post.author?.handle} · ${day(T.post.record?.createdAt)} · ${T.post.likeCount || 0} likes, ${T.post.repostCount || 0} reposts`, body: [up.length && `Earlier in the thread:\n${drawTree(up).join('\n')}`, T.post.record?.text].filter(Boolean).join('\n\n'), list: kids(T.replies), word: 'replies', order: 'the author first, then by likes', at: T.post.record?.createdAt };
  },
  async devto(t, o) {
    const a = await J(`https://dev.to/api/articles/${t.who}/${t.id}`, o), c = a.comments_count ? await J(`https://dev.to/api/comments?a_id=${a.id}`, o).catch(() => []) : [], tree = l => (l || []).map(x => ({ by: x.user?.name, at: day(x.created_at), text: plain(x.body_html), kids: tree(x.children) }));
    return { title: a.title, head: `dev.to · by ${a.user?.name} · ${day(a.published_at)} · ${a.positive_reactions_count || 0} reactions · tags: ${[a.tags || []].flat().join(', ')}`, body: a.body_markdown || plain(a.body_html), list: tree(c), total: a.comments_count, at: a.edited_at || a.published_at };
  },
  async v2ex(t, o) {
    const [a, r] = await Promise.all([J(`https://www.v2ex.com/api/topics/show.json?id=${t.id}`, o), J(`https://www.v2ex.com/api/replies/show.json?topic_id=${t.id}`, o).catch(() => [])]), x = a[0]; if (!x) return null;
    return { title: x.title, head: `V2EX ${x.node?.title || ''} · by ${x.member?.username} · ${day(x.created)}`, body: x.content, list: r.map(c => ({ by: c.member?.username, at: day(c.created), text: c.content })), total: x.replies, word: 'replies', order: 'oldest first', at: x.last_modified };
  },
  async yt(t, o) {
    const d = await J(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + t.id)}`, o);
    return { title: d.title, head: `YouTube video "${d.title}" by ${d.author_name} (${d.author_url})`, body: 'Only the title and the channel are known: YouTube does not let automated readers have the description, the comments or the subtitles. Do not describe what is said in the video. If the user needs that, ask them to paste the transcript (on YouTube: More, Show transcript).', list: [], short: true };
  },
  async masto(t, o) {
    const at = `https://${t.host}/api/v1/statuses/${t.id}`, [s, c] = await Promise.all([J(at, o), J(at + '/context', o).catch(() => null)]), one = x => ({ id: x.id, up_: x.in_reply_to_id, by: '@' + x.account?.acct, up: x.favourites_count, at: day(x.created_at), text: plain(x.content), kids: [] }), by = new Map([[s.id, { kids: [] }]]);
    for (const x of c?.descendants || []) { const n = one(x); by.set(x.id, n); (by.get(x.in_reply_to_id) || by.get(s.id)).kids.push(n); }
    return { title: `@${s.account?.acct} on Mastodon`, head: `Mastodon · ${s.account?.display_name || ''} @${s.account?.acct} · ${day(s.created_at)} · ${s.favourites_count || 0} favourites`, body: [c?.ancestors?.length && `Earlier in the thread:\n${drawTree(c.ancestors.map(one)).join('\n')}`, s.spoiler_text, plain(s.content), s.card?.url && `Links to: ${s.card.title} ${s.card.url}`].filter(Boolean).join('\n\n'), list: by.get(s.id).kids, word: 'replies', total: s.replies_count, at: s.created_at };
  },
  async lemmy(t, o) {
    const api = `https://${t.host}/api/v3/`, [p, c] = await Promise.all([J(`${api}post?id=${t.id}`, o), J(`${api}comment/list?post_id=${t.id}&limit=50&sort=Top&max_depth=6&type_=All`, o).catch(() => null)]), v = p.post_view, by = new Map(), top = [];
    const l = (c?.comments || []).filter(x => !x.comment.deleted && !x.comment.removed).sort((a, b) => a.comment.path.split('.').length - b.comment.path.split('.').length); for (const x of l) { const n = { by: x.creator?.name, up: x.counts?.score, at: day(x.comment.published), text: x.comment.content, kids: [] }, up = x.comment.path.split('.').at(-2); by.set(String(x.comment.id), n); (by.get(up)?.kids || top).push(n); }
    return { title: v.post.name, head: `Lemmy ${v.community?.name || ''}@${t.host} · by ${v.creator?.name} · ${day(v.post.published)} · score ${v.counts?.score || 0}${v.post.url ? `\nLinks to: ${v.post.url}` : ''}`, body: v.post.body, list: top.sort((a, b) => b.up - a.up), total: v.counts?.comments, order: 'best first', at: v.post.published };
  },
  // เว็บบอร์ดที่ใช้ Discourse (community ของ OpenAI, Python, Cloudflare ฯลฯ): เติม .json หลังที่อยู่กระทู้
  async disc(t, o) {
    const at = `https://${t.host}${t.base}/t/${t.id}`, d = await J(at + '.json', o); if (!d?.post_stream?.posts) return null; const have = new Set(d.post_stream.posts.map(p => p.id)), ids = d.post_stream.stream || [], big = ids.length > 100; let posts = d.post_stream.posts;
    const batch = l => Promise.all(Array.from({ length: Math.ceil(l.length / 20) }, (_, i) => J(`${at}/posts.json?${l.slice(i * 20, i * 20 + 20).map(x => 'post_ids[]=' + x).join('&')}`, o).then(x => x.post_stream?.posts || [], () => []))).then(x => x.flat());
    // กระทู้ยาว: ความเห็นที่คนตอบและถูกใจมากที่สุด + ท้ายกระทู้ · ไม่ยาว: ทั้งหมด
    if (big) { const s = await J(`${at}.json?filter=summary`, o).catch(() => null); posts = [...posts, ...(s?.post_stream?.posts || []).filter(p => !have.has(p.id))]; for (const p of posts) have.add(p.id); posts = [...posts, ...await batch([...(s?.post_stream?.stream || []).filter(x => !have.has(x)).slice(0, 40), ...ids.slice(-20).filter(x => !have.has(x))])]; } else posts = [...posts, ...await batch(ids.filter(x => !have.has(x)))];
    const l = [...new Map(posts.map(p => [p.id, p])).values()].filter(p => p.cooked && p.post_type === 1).sort((a, b) => a.post_number - b.post_number), first = l[0], like = p => p.actions_summary?.find(a => a.id === 2)?.count || p.reaction_users_count || 0, isAns = p => p.accepted_answer;
    return { title: d.title, head: `${t.host} · by ${first?.username} · ${day(d.created_at)} · ${d.views || 0} views${d.tags?.length ? ` · ${d.tags.map(x => x.name || x).join(', ')}` : ''}`, body: plain(first?.cooked), list: [...l.slice(1).filter(isAns), ...l.slice(1).filter(p => !isAns(p))].map(p => ({ by: p.username, up: like(p), at: day(p.created_at), tags: [`#${p.post_number}`, p.reply_to_post_number > 1 ? `to #${p.reply_to_post_number}` : '', p.staff ? 'staff' : '', isAns(p) ? 'accepted answer' : ''], text: plain(p.cooked) })), word: 'replies', total: (d.posts_count || 1) - 1, order: big ? 'most useful and latest, oldest first' : 'oldest first', at: d.last_posted_at };
  },
};
/** อ่านกระทู้ทั้งกระทู้ → { title, text, at, n, url } · null = ไม่ใช่กระทู้หรืออ่านไม่ได้ (ผู้เรียกเปิดหน้าแบบปกติต่อ) */
async function readThread(url, { env = {}, ms = 6000, get = fetch } = {}) {
  const t = threadOf(url); if (!t) return null; const no = why => { if (WHY.size > 200) WHY.clear(); WHY.set(url, why); return null; };
  try {
    const d = await READ[t.site](t, { env, ms, get }); if (!d) return no('gone'); WHY.delete(url);
    const x = page(url, d); return d.short ? { ...x, text: `${d.head}\n\n${d.body}`, thin: true } : x.text.length > 60 ? x : null;
  } catch (e) { console.log('thread', t.site, e?.message); return no(e?.status === 429 ? 'busy' : e?.status === 404 || e?.status === 410 ? 'gone' : ''); }
}
// อ่านกระทู้ไม่ได้เพราะอะไร: บอกโมเดลตรง ๆ จะได้ไม่เดาเนื้อหาและไม่ลองซ้ำ
const WHY = new Map();
function threadNote(url) {
  const w = WHY.get(url), t = w && threadOf(url); if (!t) return ''; const name = bareHost(new URL(url).hostname);
  return w === 'busy' ? `${name} is turning our server away for the moment (too many requests), so nothing from this discussion was read. Do not guess what it says and do not open it again in this answer. Use another source, or tell the user that this one could not be read.`
    : `${name} says this discussion does not exist (removed, or the address is wrong). Nothing was read. Do not guess what it said: search for it, or use another source.`;
}
/** เว็บนี้กำลังขอให้พัก: ไม่ต้องลองเปิดหน้าแบบปกติซ้ำ */
const threadShut = url => ['busy', 'gone'].includes(WHY.get(url));

// ---------- ค้นหาคนที่เคยคุยเรื่องนี้ ----------
// คำถามที่คำตอบอยู่ในประสบการณ์ของคน: ดีไหม เทียบกัน เจอปัญหา รีวิว · ถาม Hacker News (คลังค้นเปิดให้ใช้ฟรี) แล้วอ่านทั้งกระทู้
const TALK = /ดีไหม|ดีมั้ย|ดีป่าว|คุ้มไหม|คุ้มมั้ย|รีวิว|ประสบการณ์|ใครเคย|ใช้แล้วเป็น|ความเห็น|คนใช้|ข้อเสีย|น่าใช้|เทียบกับ|อันไหนดี|ตัวไหนดี|เลิกใช้|\breviews?\b|\bopinions?\b|\bexperiences?\b|\bworth (?:it|using)\b|\bvs\.?\b|\bversus\b|\bcompar(?:e|ed|ison)\b|\balternatives?\b|\bpros and cons\b|\bdownsides?\b|\bdrawbacks?\b|\banyone (?:used|tried|using)\b|\bin production\b|\bcomplain|\bdiscussions?\b|\bpeople (?:say|think)\b|\bcommunity\b|\bhacker ?news\b|\bhn\b/i;
const ASIDE = new Set('review reviews opinion opinions experience experiences worth it using vs versus compare compared comparison alternative alternatives pros cons downside downsides drawback drawbacks anyone used tried in production complain complaints discussion discussions people say think community hacker news hn the a an of for and or is are to with what how why does do about best better good bad 2024 2025 2026 2027'.split(' '));
const talkWords = Q => { const l = [...new Set((String(Q.raw || Q.text || '').toLowerCase().match(/[a-z0-9][a-z0-9.+#-]*/g) || []).map(w => w.replace(/[.-]+$/, '')).filter(w => w && !ASIDE.has(w)))]; return l.some(w => /[a-z]{2}/.test(w)) ? l.slice(0, 5) : []; };
const HN = 'https://hn.algolia.com/api/v1/search?';
async function talks(Q, o) { // หากระทู้ที่ตรงเรื่อง แล้วขอเฉพาะความเห็นที่คนพูดถึงมาก (ไม่ดึงทั้งกระทู้: กระทู้ใหญ่ช้าเกินเวลาที่ค้นมีให้)
  const ws = talkWords(Q); if (!ws.length) return null; const until = o.until || Date.now() + o.timeout, ask = (p, cap) => J(HN + new URLSearchParams(p), { ms: Math.max(250, Math.min(cap, until - Date.now() - 60)) });
  const d = await ask({ query: ws.join(' '), tags: 'story', hitsPerPage: '15', numericFilters: 'num_comments>9' }, 1300);
  const now = Date.now() / 1000, has = h => { const t = ' ' + `${h.title} ${h.url || ''}`.toLowerCase().replace(/[^a-z0-9.+#]+/g, ' ') + ' '; return ws.filter(w => t.includes(' ' + w + ' ') || t.includes(' ' + w.replace(/js$/, '') + '.js ') || t.includes(' ' + w + 's ')).length / ws.length; };
  const best = (d.hits || []).map(h => ({ h, s: has(h) })).filter(x => x.s >= (ws.length > 2 ? .6 : 1)).map(x => ({ h: x.h, s: x.s * 2 + Math.log10(1 + x.h.num_comments) * .6 + Math.max(0, 1 - (now - x.h.created_at_i) / (4 * 365 * 86400)) })).sort((a, b) => b.s - a.s).slice(0, 2).map(x => x.h);
  const got = await Promise.all(best.map(h => ask({ query: '', tags: `comment,story_${h.objectID}`, hitsPerPage: '60' }, 1500).catch(() => null)));
  return got.flatMap((g, i) => { const h = best[i], l = (g?.hits || []).filter(c => c.comment_text).map(c => ({ by: c.author, at: day(c.created_at_i), text: plain(c.comment_text).slice(0, 1800), top: c.parent_id === c.story_id })).filter(c => c.text.length > 60).sort((a, b) => b.top - a.top); if (!l.length) return [];
    return [{ title: `${h.title} (Hacker News discussion, ${h.num_comments} comments)`, url: `https://news.ycombinator.com/item?id=${h.objectID}`, at: h.created_at_i * 1000, soft: 1, content: `${day(h.created_at_i)} · ${h.points || 0} points${h.url ? ` · about ${h.url}` : ''}\nWhat people there say:\n${drawTree(l).join('\n\n')}`.slice(0, 60000) }]; });
}
module.exports = { threadOf, shutSite, plain, drawTree, readThread, threadNote, threadShut, TALK, talkWords, talks };
