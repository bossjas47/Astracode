import { json, limited, schemaOnce } from './core.js';
import { OWN_URL } from './mytools.js';
import { digest, fail } from './dexassets.js';
import { DESIGN_SKILL_CHAT, CODING_SKILL_WEB, THREE_SKILL_WEB } from './skills.js';
import { COMPOSE, ICONS } from './layers.js';
import { TEMPLATES, expandTemplate, publicTarget, validateCheck } from './dextpl.js';

export function ensureLibrary(env) { return schemaOnce(env, 'dexlibrary', migrate.toString(), () => migrate(env.DB)); }
async function migrate(db) {
  try { await db.prepare("ALTER TABLE skills ADD COLUMN dex_trigger TEXT DEFAULT 'always'").run(); }
  catch (e) { if (!(await db.prepare('PRAGMA table_info(skills)').all()).results.some(c => c.name === 'dex_trigger')) throw e; }
  await db.prepare('CREATE TABLE IF NOT EXISTS dex_bundles(user_id INTEGER,slug TEXT,title TEXT,manifest_json TEXT,rev INTEGER, UNIQUE(user_id,slug))').run();
}
const builtin = { coding: CODING_SKILL_WEB, three: THREE_SKILL_WEB, design: DESIGN_SKILL_CHAT.replace(/\n- Open with the most characteristic thing[^\n]*/, () => '\n' + COMPOSE).replace('\n- Quality floor:', '\n' + ICONS + '\n- Quality floor:') };
const hash = value => digest(new TextEncoder().encode(JSON.stringify(value)));
const rows = async (db, sql, ...args) => (await db.prepare(sql).bind(...args).all()).results;
const table = (db, name) => db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").bind(name).first();

async function catalog(env, uid) {
  await ensureLibrary(env);
  const db = env.DB, groups = new Map();
  const skills = Object.entries(builtin).map(([name, content]) => ({ id:'builtin:' + name, name, content, source:'builtin', trigger:'always', enabled:true }));
  if (await table(db,'user_plugins') && await table(db,'plugins')) {
    for (const p of await rows(db, `SELECT p.slug,p.name FROM user_plugins u JOIN plugins p ON p.slug=u.slug
      WHERE u.user_id=? AND p.enabled=1 ORDER BY p.slug`, uid)) {
      if (!/^(ai|local):/.test(p.slug)) groups.set(p.slug, { slug:p.slug, title:p.name, source:'directory', skills:[] });
    }
  }
  for (const s of await rows(db, `SELECT id,user_id,name,description,content,enabled,plugin,dex_trigger AS trigger FROM skills
    WHERE (user_id=? OR user_id=0) AND coalesce(as_text,0)=0 ORDER BY id`, uid)) {
    const { name, description, content, trigger, plugin } = s;
    let id = 'user:' + s.id, source = s.user_id ? 'personal' : 'shared';
    if (plugin) {
      if (!s.enabled || s.user_id !== uid) continue;
      if (plugin.startsWith('ai:') && !groups.has(plugin)) groups.set(plugin, { slug:plugin, title:plugin.slice(3), source:'ai', skills:[] });
      const group = groups.get(plugin);
      if (!group) continue;
      source = group.source;
      id = 'plugin:' + encodeURIComponent(plugin) + '/' + encodeURIComponent(name) + '#' + await hash([content,trigger]);
      group.skills.push(id);
    } else if (!s.enabled && !s.user_id) continue;
    skills.push({ id, name, description, content, trigger, source, plugin, enabled:!!s.enabled });
  }
  const plugins = [...groups.values()];
  for (const p of plugins) p.id = p.slug + '#' + await hash([...p.skills].sort());
  for (const b of await rows(db,'SELECT slug,title,manifest_json,rev FROM dex_bundles WHERE user_id=? ORDER BY slug',uid)) {
    const slug = 'local:' + b.slug;
    plugins.push({ slug, title:b.title, rev:b.rev, source:'local', id:slug + '#' + await hash(b.manifest_json), ...JSON.parse(b.manifest_json) });
  }
  return { skills, plugins };
}

async function operations(db, uid) {
  if (!await table(db,'dex_specs')) return [];
  const result = [];
  for (const s of await rows(db,'SELECT id,manifest_json FROM dex_specs WHERE user_id=?',uid)) {
    const manifest = JSON.parse(s.manifest_json);
    for (const op of Array.isArray(manifest) ? manifest : manifest.operations || []) {
      const name = op.id || op.operationId;
      if (typeof name === 'string' && /^[\w.-]{1,100}$/.test(name)) result.push({ id:s.id + ':' + name, name });
    }
  }
  return result;
}

function lookup(items, id, key) {
  if (typeof id !== 'string') fail(key);
  const found = items.find(x => x.id === id || x.slug === id);
  if (found && found.enabled !== false) return found;
  if (id.includes('#') && items.some(x => x.id.split('#')[0] === id.split('#')[0])) fail(key,409,{ review:true });
  fail(key,404,{ missing:id });
}

// Save content-bound references. Resolve again for every turn, including workspace defaults.
export async function resolveLibrary(env, uid, c, workspace, task) {
  const global = !workspace;
  const defaults = workspace?.skills || [];
  const plugins = c.plugins || [], disabled = c.disabledSkills || [];
  if (c.operations?.length) {
    const available = await operations(env.DB,uid);
    for (const id of c.operations) lookup(available,id,'operations');
  }
  if (!(defaults.length || c.skills.length || plugins.length || disabled.length)) return [];
  const lib = await catalog(env,uid);
  const skill = id => lookup(lib.skills,id,'skills');
  const blocked = new Set([...disabled,...defaults.filter(x => x.enabled === false).map(x => x.id)]);
  const selected = new Set(defaults.map(x => x.id || x));
  for (const entry of c.skills) selected.add(global && entry?.id ? entry.id : entry);
  if (task === undefined) for (const id of disabled) skill(id);
  for (const [i,id] of plugins.entries()) {
    const p = lookup(lib.plugins,id,'plugins');
    if (task !== undefined && id !== p.id) fail('plugins',409,{ review:true });
    plugins[i] = p.id;
    if (p.connector) {
      if (!await env.DB.prepare('SELECT 1 FROM mcp_servers WHERE user_id=? AND id=? AND enabled=1').bind(uid,p.connector).first()) fail('connector',404);
      if (!c.connectors.some(s => s.id === p.connector && s.tools.length)) fail('connectors',409);
    }
    if (p.operations?.some(op => !c.operations.includes(op))) fail('operations',409);
    for (const ref of p.skills) selected.add(ref);
  }
  const active = [];
  for (const id of selected) {
    if (!global && blocked.has(id)) {
      if (task === undefined && c.skills.includes(id)) skill(id);
      continue;
    }
    const s = skill(id);
    if (global && c.skills.some(x => x.id === id && !x.enabled)) continue;
    if (s.trigger === 'always' || (task !== undefined && task.toLowerCase().includes(s.trigger.slice(9).toLowerCase()))) active.push({ id, text:s.content });
  }
  if (active.length > 3 && task === undefined) fail('skills',409,{ max:3 });
  return active;
}

const skillFields = ['name','description','trigger','content','enabled'];
function string(value, key, max, empty = false) {
  if (typeof value !== 'string' || value.length > max || (!empty && !value.trim())) fail(key);
  return value;
}
async function editSkill(req, db, uid, id, read) {
  const own = "id=? AND user_id=? AND coalesce(as_text,0)=0 AND coalesce(plugin,'')=''";
  if (req.method === 'DELETE') {
    if (req.body) await read(req,[]);
    return json(await db.prepare('DELETE FROM skills WHERE ' + own + ' RETURNING id').bind(id,uid).first() || fail('id',404));
  }
  const old = id ? await db.prepare('SELECT name,description,content,dex_trigger AS trigger,enabled FROM skills WHERE ' + own).bind(id,uid).first() : null;
  if (id && !old) fail('id',404);
  const b = { description:'', trigger:'always', ...old, enabled:old ? !!old.enabled : true, ...await read(req,skillFields) };
  string(b.name,'name',60);
  string(b.description,'description',200,true);
  string(b.content,'content',6000);
  if (b.trigger !== 'always' && !(typeof b.trigger === 'string' && /^contains:.{1,80}$/.test(b.trigger) && b.trigger.slice(9).trim())) fail('trigger');
  if (typeof b.enabled !== 'boolean') fail('enabled');
  const args = [b.name.trim(),b.description,b.content,b.trigger,+b.enabled];
  if (id) return json(await db.prepare('UPDATE skills SET name=?,description=?,content=?,dex_trigger=?,enabled=? WHERE ' + own + ' RETURNING id').bind(...args,id,uid).first() || fail('id',404));
  const row = await db.prepare(`INSERT INTO skills(name,description,content,dex_trigger,enabled,user_id,created_at,as_text)
    SELECT ?,?,?,?,?,?,?,0 WHERE (SELECT count(*) FROM skills WHERE user_id=?)<30 RETURNING id`).bind(...args,uid,Date.now(),uid).first();
  return json(row || fail('skills',409),201);
}

async function editBundle(req, env, uid, slug, read) {
  const db = env.DB;
  if (req.method === 'DELETE') {
    if (req.body) await read(req,[]);
    return json(await db.prepare('DELETE FROM dex_bundles WHERE user_id=? AND slug=? RETURNING slug').bind(uid,slug).first() || fail('slug',404));
  }
  const { title, skills = [], connector = null, operations:ops = [] } = await read(req,['title','skills','connector','operations']);
  string(title,'title',60);
  for (const [key,a,max] of [['skills',skills,3],['operations',ops,40]]) if (!Array.isArray(a) || a.length > max || new Set(a).size !== a.length) fail(key);
  if (connector !== null && (!Number.isSafeInteger(connector) || !await db.prepare('SELECT 1 FROM mcp_servers WHERE id=? AND user_id=? AND enabled=1').bind(connector,uid).first())) fail('connector',404);
  const manifest = { skills, connector, operations:ops };
  await resolveLibrary(env,uid,manifest,{ skills:[] });
  const create = req.method === 'POST';
  const sql = create ? 'INSERT INTO dex_bundles(title,manifest_json,user_id,slug,rev) VALUES (?,?,?,?,1) ON CONFLICT(user_id,slug) DO NOTHING'
    : 'UPDATE dex_bundles SET title=?,manifest_json=?,rev=rev+1 WHERE user_id=? AND slug=?';
  const row = await db.prepare(sql + ' RETURNING slug,rev').bind(title,JSON.stringify(manifest),uid,slug).first();
  return json(row || fail('slug',create ? 409 : 404),create ? 201 : 200);
}

const portable = 'name goal glyph color role kind budget every hour scheduled model effort temperature personality tone language format'.split(' ');
const warning = 'Review all free text and URL paths for secrets before sharing.';
function only(o, keys) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) fail('card');
  for (const k of Object.keys(o)) if (!keys.includes(k)) fail(k);
}
function publicConfig(c, prompt) {
  const out = Object.fromEntries(portable.filter(k => Object.hasOwn(c,k)).map(k => [k,c[k]]));
  if (prompt && c.custom !== undefined) out.custom = c.custom;
  if (c.kind === 'watch') {
    validateCheck(c);
    const keys = c.check.type === 'release' ? ['type','mode','prerelease'] :
      c.check.type === 'text' ? ['type','selector'] : ['type','selector','direction','currency','percent'];
    only(c.check,keys);
    out.check = c.check;
  }
  if (c.kind === 'github' || out.check?.type === 'release') {
    if (typeof c.watch !== 'string' || !/^[\w.-]+\/[\w.-]+$/.test(c.watch)) fail('watch');
    out.watch = c.watch;
  } else if (['url','watch'].includes(c.kind)) out.watch = publicTarget(c.watch);
  return out;
}

async function exportCard(env, uid, c, prompt) {
  const requires = [];
  const need = (type,name) => requires.push({ type, name:(name || type).slice(0,100) });
  if (c.skills.length || c.plugins.length) {
    const lib = await catalog(env,uid);
    for (const id of c.skills) need('skill',lib.skills.find(s => s.id === id)?.name);
    for (const id of c.plugins) need('plugin',lib.plugins.find(p => p.id === id)?.title);
  }
  // Export capability names only. Connector account labels can contain private data.
  for (const server of c.connectors) need('connector',server.tools.join(', '));
  for (const id of c.operations) need('operation',id.split(':')[1]);
  for (const tool of c.tools) need('tool',tool);
  if (c.computer) need('computer',c.computer.place);
  return { schema:'kyber.dex/1', config:publicConfig(c,prompt), requires, warnings:[warning] };
}

async function importCard(env, uid, card, normalize, duplicate = false) {
  only(card,['schema','config','requires','warnings']);
  if (card.schema !== 'kyber.dex/1') fail('schema');
  if (card.warnings !== undefined && JSON.stringify(card.warnings) !== JSON.stringify([warning])) fail('warnings');
  only(card.config,[...portable,'custom','watch','check']);
  if (!Array.isArray(card.requires) || card.requires.length > 100) fail('requires');
  for (const r of card.requires) {
    only(r,['type','name']);
    if (!['skill','plugin','connector','operation','tool','model','computer'].includes(r.type)) fail('requires');
    string(r.name,'name',100);
  }
  for (const key of ['name','goal','role','kind','model','glyph','color']) {
    if (Object.hasOwn(card.config,key) && typeof card.config[key] !== 'string') fail(key);
  }
  const patch = publicConfig(card.config,true);
  if (Object.keys(card.config).some(k => !Object.hasOwn(patch,k))) fail('config');
  if (duplicate) patch.name = patch.name.slice(0,29) + ' (copy)';
  patch.active = false;
  const unresolved = [...card.requires];
  let config;
  try { config = await normalize(env,uid,patch); }
  catch (e) {
    if (e.studio?.field !== 'model' || e.status !== 403) throw e;
    unresolved.push({ type:'model', name:'Unavailable model' });
    config = await normalize(env,uid,{ ...patch, model:'auto', effort:null });
  }
  return json({ config, unresolved, warnings:[warning] });
}

export async function libraryApi(req, env, u, path, service) {
  const { read, current, configOf, normalize, commit, connectorList } = service;
  const { DB } = env, uid = u.id, method = req.method;
  if (method !== 'GET' && await limited(env,'dexlibrary:' + uid,60,60000)) fail('library',429);
  const connections = async () => {
    const servers = await rows(DB,'SELECT id,name,url,tools_json FROM mcp_servers WHERE user_id=? AND enabled=1 ORDER BY id LIMIT 30',uid);
    const selected = await connectorList(env,uid,servers);
    return selected.map(s => {
      const sv = servers.find(x => x.id === s.id), own = sv?.url === OWN_URL; // เครื่องมือที่ลูกค้าสร้างเอง: Studio ให้เลือกทีละตัวด้วยชื่อที่คนอ่าน
      return { ...s, name:sv?.name.split(' · ')[0], ...(own && { own:true, titles:Object.fromEntries(JSON.parse(sv.tools_json || '[]').map(t => [t.name,t.title || t.name])) }) };
    });
  };
  if (path === '/templates' && method === 'GET') return json({ items:TEMPLATES });
  const tpl = path.match(/^\/templates\/([a-z-]+)$/);
  if (tpl && method === 'POST') {
    const config = await expandTemplate(tpl[1],await read(req,['version','values','activate']),connections);
    return json(await commit(env,u,null,0,config,'template'),201);
  }
  const match = path.match(/^\/(\d+)\/(export|duplicate)$/);
  if (match) {
    const c = configOf(await current(env,uid,+match[1]));
    if (match[2] === 'export' && method === 'GET') {
      const include = new URL(req.url).searchParams.get('includePrompt');
      return json(await exportCard(env,uid,c,include === '1' || include === 'true'));
    }
    if (match[2] === 'duplicate' && method === 'POST') {
      if (req.body) await read(req,[]);
      return importCard(env,uid,await exportCard(env,uid,c,true),normalize,true);
    }
  }
  if (path === '/import' && method === 'POST') return importCard(env,uid,(await read(req,['card'])).card,normalize);
  await ensureLibrary(env);
  if (path === '/library' && method === 'GET') {
    const lib = await catalog(env,uid);
    for (const s of lib.skills) s.preview = s.content.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    return json({ ...lib, connectors:await connections(), operations:await operations(DB,uid) });
  }
  const skill = path.match(/^\/skills\/([1-9]\d*)$/);
  if ((path === '/skills' && method === 'POST') || (skill && ['PATCH','DELETE'].includes(method))) return editSkill(req,DB,uid,skill ? +skill[1] : null,read);
  const bundle = path.match(/^\/bundles\/([a-z0-9][a-z0-9_-]{0,59})$/);
  if (bundle && ['POST','PUT','DELETE'].includes(method)) return editBundle(req,env,uid,bundle[1],read);
  fail('path',404);
}
