import { fail } from './dexassets.js';
import { safeUrl } from './dexwatch.js';

function freeze(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
const field = (key, label, type = 'text', options = []) => ({ key, label, type, options, required: true });
const url = field('url', 'Public HTTPS URL', 'url');
const selector = field('selector', 'Tag, class or ID');
const connector = field('connector', 'Connection', 'connector');
function template(slug, title, description, role, [glyph, color], kind, every, fields, extra = {}, requires = []) {
  return { slug, version: 1, title, description, category: role, glyph, color, fields, requires,
    costMode: kind === 'apps' ? 'model' : 'code',
    defaults: { name: title, goal: description, role, glyph, color, kind, every, budget: 30, hour: 8, scheduled: true, ...extra } };
}
export const TEMPLATES = freeze([
  template('competitor-watch','Competitor watch','Report changes to the selected text.', 'research',['fox','#ff7a45'],'watch',6,
    [url, selector], { check: { type: 'text' } }),
  template('price-tracker','Price tracker','Report price drops.', 'research',['dragon','#f5b73b'],'watch',3,
    [url, field('currency','Currency code'), selector, field('percent','Minimum drop (%)','number')], { check: { type: 'price', direction: 'down' } }),
  template('daily-news-brief','Daily news brief','Search for recent news and summarize with sources.', 'research',['owl','#58b7ff'],'apps',24,
    [field('topic','Topic'), field('language','Language tag')], { tools: ['search'] }),
  template('site-caretaker','Site caretaker','Check site health and report issues.', 'site',['screen','#3fd6a0'],'url',1, [url]),
  template('inbox-triage','Inbox triage','List mail and suggest draft replies. Never send mail.', 'inbox',['penguin','#d98cff'],'apps',3,
    [connector, field('folder','Folder')], {}, [{ type:'connector', name:'Mail' }]),
  template('github-releases','GitHub releases','Report new releases or tags.', 'repo',['robot','#8f8bff'],'watch',1,
    [field('repo','Owner/repository'), field('mode','Track','select',['release','tag']), field('prerelease','Include prereleases','boolean')], { check: { type:'release' } }),
  template('social-mentions','Social mentions','Search for recent mentions and summarize with links.', 'research',['octopus','#ff7aa2'],'apps',6,
    [field('brand','Brand'), connector, field('tool','Search tool','tool')], {}, [{ type:'connector', name:'Search' }])
]);

export function publicTarget(value) {
  const u = typeof value === 'string' && safeUrl(value);
  if (!u || u.protocol !== 'https:' || value.length > 300) fail('watch');
  u.search = '';
  return u.href;
}

export function validateCheck(c) {
  const check = c.check;
  if (check?.type === 'release') {
    if (typeof c.watch !== 'string' || !/^[a-z0-9][a-z0-9-]{0,38}\/(?!\.{1,2}$)[\w.-]{1,100}$/i.test(c.watch)) fail('watch');
    if (!['release','tag'].includes(check.mode) || typeof check.prerelease !== 'boolean') fail('check');
  } else {
    if (!['price','text'].includes(check?.type) || typeof check.selector !== 'string' || !/^(?:[.#][a-zA-Z_]|[a-zA-Z])[\w-]{0,99}$/.test(check.selector)) fail('selector');
    if (check.type === 'price') {
      if (typeof check.currency !== 'string' || !/^[A-Z]{3}$/.test(check.currency)) fail('currency');
      if (!['up','down','either'].includes(check.direction) || !Number.isFinite(check.percent) || check.percent < 0 || check.percent > 100) fail('percent');
    }
  }
}

export async function expandTemplate(slug, body, connections) {
  const t = TEMPLATES.find(item => item.slug === slug);
  if (!t) fail('slug', 404);
  if (body.version !== t.version) fail('version', 409);
  if (body.activate !== true) fail('activate');
  const v = body.values;
  if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).some(k => !t.fields.some(f => f.key === k))) fail('values');
  for (const { key, type, options } of t.fields) {
    const x = v[key];
    if (type === 'boolean' ? typeof x !== 'boolean' : type === 'number' ? !Number.isFinite(x) :
      type === 'connector' ? !Number.isSafeInteger(x) || x <= 0 :
      typeof x !== 'string' || !x.trim() || x.length > (type === 'url' ? 300 : 140) || (options.length && !options.includes(x))) fail(key);
  }
  const c = { ...t.defaults, active: true };
  if (v.url) { publicTarget(v.url); c.watch = v.url; }
  if (v.selector) c.check = { ...c.check, selector: v.selector };
  if (v.currency) Object.assign(c.check, { currency: v.currency.toUpperCase(), percent: v.percent });
  if (v.repo) { c.watch = v.repo; c.check = { type:'release', mode:v.mode, prerelease:v.prerelease }; }
  if (c.check) validateCheck(c);
  if (v.topic) c.language = v.language;
  for (const key of ['topic','brand','folder']) if (v[key]) c.goal += ' ' + key + ' = ' + JSON.stringify(v[key]);
  if (v.connector) {
    const available = (await connections()).find(s => s.id === v.connector)?.tools || [];
    // Select only the requested capabilities. Normal connector approvals still apply.
    const tools = v.tool ? [v.tool] : [
      available.find(n => /^(?:(?:gmail|mail|outlook)_)?list(?:_messages|_emails|_mail)?$/i.test(n)),
      available.find(n => /^(?:(?:gmail|mail|outlook)_)?(?:create_)?draft(?:_reply|_email|_message)?$/i.test(n))
    ];
    if (tools.some(n => !available.includes(n)) || (v.tool && !/(^|_)search(_|$)/i.test(v.tool))) fail('connector',404);
    c.connectors = [{ id:v.connector, tools }];
  }
  return c;
}
