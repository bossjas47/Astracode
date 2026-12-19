import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv } from './helpers.mjs';
import { compileSaved } from '../src/dexcreative.js';
import { clean } from '../src/dex.js';

const base = { name:'Scout', goal:'Check progress' };
async function setup(t) {
  const app = await makeEnv(), db = app.DB.raw;
  db.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES ('opendex','all')").run();
  const owner = await app.user({ role:'admin' }), other = await app.user({ role:'admin' });
  const network = t.mock.method(globalThis,'fetch',async () => { throw new Error('Unexpected fetch'); });
  t.after(() => assert.equal(network.mock.callCount(),0));
  async function call(path, method = 'GET', body, status = 200, user = owner) {
    const r = await app.json('/api/dex' + path,{ method, body, cookie:user.cookie });
    assert.equal(r.status,status,JSON.stringify(r.data).slice(0,300));
    return r.data;
  }
  const saved = (id,text = '') => compileSaved(app.env,owner.id,db.prepare('SELECT * FROM dexes WHERE id=? AND user_id=?').get(id,owner.id),{ text });
  const connect = names => db.prepare("INSERT INTO mcp_servers(user_id,name,url,created_at,tools_json) VALUES (?,'Test','https://tools.example',0,?) RETURNING id")
    .get(owner.id,JSON.stringify(names.map(name => ({ name })))).id;
  return { db, owner, other, call, saved, connect };
}

test('personal skills respect tenant, task triggers, command quota and bundle conflicts',async t => {
  const { call, owner, other, db, saved } = await setup(t);
  const { id } = await call('/skills','POST',{ name:'Check', content:'<b>selected</b>', trigger:'contains:Check' },201);
  const skill = 'user:' + id;
  const lib = await call('/library');
  assert.equal(lib.skills.find(s => s.id === skill).preview,'&lt;b&gt;selected&lt;/b&gt;');
  assert.equal(lib.skills.filter(s => s.source === 'builtin').length,3);
  await call('/skills/' + id,'PATCH',{ enabled:false },404,other);
  await call('/studio','POST',{ config:{ ...base,skills:[skill] } },404,other);
  const bundle = { title:'Review', skills:[skill] };
  await call('/bundles/review','POST',bundle,201);
  await call('/bundles/review','POST',bundle,409);
  const profile = await call('/studio','POST',{ config:{ ...base, skills:[skill], plugins:['local:review'] } },201);
  assert.doesNotMatch((await saved(profile.id,'hello')).systemAppend,/selected/);
  assert.equal((await saved(profile.id,'CHECK')).systemAppend.match(/selected/g).length,1);
  await call('/skills/' + id,'PATCH',{ enabled:false });
  await assert.rejects(saved(profile.id,'check'),{ status:404 });
  await call('/bundles/review','DELETE',undefined,404,other);
  await call('/bundles/review','DELETE');
  await call('/skills/' + id,'DELETE');
  const command = db.prepare("INSERT INTO skills(user_id,name,content,as_text,created_at) VALUES (?,'command','never',1,0)");
  for (let i=0;i<30;i++) command.run(owner.id);
  await call('/skills','POST',{ name:'Extra',content:'x' },409);
  assert.ok(!(await call('/library')).skills.some(s => s.name === 'command'));
});

test('installed skills are pinned, commands excluded and directory access rechecked',async t => {
  const { db, owner, call, saved } = await setup(t);
  db.exec(`CREATE TABLE IF NOT EXISTS plugins(slug TEXT,name TEXT,enabled INTEGER);
    CREATE TABLE IF NOT EXISTS user_plugins(user_id INTEGER,slug TEXT,created_at INTEGER);
    INSERT INTO plugins(slug,name,enabled) VALUES ('market','Market',1)`);
  db.prepare("INSERT INTO user_plugins VALUES (?,'market',0)").run(owner.id);
  const add = db.prepare("INSERT INTO skills(user_id,name,content,plugin,as_text,created_at) VALUES (?,'Review',?,?,?,0)");
  const id = add.run(owner.id,'Original','market',0).lastInsertRowid;
  add.run(owner.id,'Forbidden','market',1);
  add.run(owner.id,'Generated','ai:test',0);
  const lib = await call('/library');
  assert.ok(lib.plugins.some(p => p.source === 'ai'));
  await call('/skills/' + id,'DELETE',undefined,404);
  const d = await call('/studio','POST',{ config:{ ...base, plugins:['market'] } },201);
  const p = await saved(d.id);
  assert.match(p.systemAppend,/Original/);
  assert.doesNotMatch(p.systemAppend,/Forbidden|Generated/);
  assert.deepEqual(p.studio.connectors,[]);
  db.prepare("UPDATE skills SET content='Replacement' WHERE id=?").run(id);
  await assert.rejects(saved(d.id),{ status:409 });
  db.exec('UPDATE plugins SET enabled=0');
  await assert.rejects(saved(d.id),{ status:404 });
  await call('/studio','POST',{ config:{ ...base, plugins:['market'] } },404);
});

test('portable cards exclude rights and query strings, duplicates remain unsaved',async t => {
  const { call, other, db } = await setup(t);
  const config = { ...base, kind:'url', watch:'https://site.example/about?q=omit', custom:'Private instruction', tools:['search'], memoryEnabled:true, rules:[{ effect:'deny',tool:'publish' }] };
  const { id } = await call('/studio','POST',{ config },201);
  const path = '/' + id;
  await call(path + '/export','GET',undefined,404,other);
  const card = await call(path + '/export');
  assert.doesNotMatch(JSON.stringify(card),/omit|Private instruction|memoryEnabled|publish/);
  assert.equal((await call(path + '/export?includePrompt=1')).config.custom,config.custom);
  const draft = await call('/import','POST',{ card },200,other);
  assert.equal(draft.config.active,false);
  assert.deepEqual(draft.config.tools,[]);
  assert.equal(draft.unresolved.length,1);
  card.config.connectors = [];
  await call('/import','POST',{ card },400);
  const copy = await call(path + '/duplicate','POST',{});
  assert.notEqual(copy.config.name,config.name);
  assert.equal(copy.config.active,false);
  assert.deepEqual(copy.config.rules,[]);
  assert.equal(db.prepare('SELECT count(*) n FROM dexes').get().n,1);
});

test('all seven templates create editable profiles with no dispatch or arbitrary overrides',async t => {
  const { call, other, connect } = await setup(t);
  const connector = connect(['list_messages','create_draft','search_posts','send']);
  const values = {
    'competitor-watch':{ url:'https://site.example',selector:'#news' },
    'price-tracker':{ url:'https://site.example/item',selector:'.price',currency:'USD',percent:5 },
    'daily-news-brief':{ topic:'Weather',language:'en' },
    'site-caretaker':{ url:'https://site.example' },
    'inbox-triage':{ connector, folder:'Inbox' },
    'github-releases':{ repo:'sample/repo',mode:'release',prerelease:false },
    'social-mentions':{ brand:'Example',connector,tool:'search_posts' }
  };
  const { items } = await call('/templates');
  assert.equal(items.length,7);
  for (const t of items) {
    const path = '/templates/' + t.slug, b = { version:t.version,values:values[t.slug],activate:true };
    await call(path,'POST',{ ...b, version:0 },409);
    await call(path,'POST',{ ...b, values:{ ...b.values, budget:100 } },400);
    if (t.requires.length) await call(path,'POST',b,404,other);
    const { id,rev } = await call(path,'POST',b,201);
    const { config } = await call('/' + id + '/studio');
    assert.equal(clean(config).kind,t.defaults.kind);
    assert.equal(config.budget,30);
    assert.equal(config.hour,8);
    assert.equal(config.active,true);
    assert.ok(config.connectors.every(s => !s.tools.includes('send')));
    await call('/' + id + '/studio','PUT',{ baseRev:rev,config:{ goal:'Edited' } });
  }
});

test('bundle dependencies require explicit selection and stay tenant scoped',async t => {
  const { call, db, owner, other, connect, saved } = await setup(t);
  const connector = connect(['list_messages']);
  db.exec('CREATE TABLE dex_specs(id INTEGER PRIMARY KEY,user_id INTEGER,manifest_json TEXT)');
  db.prepare('INSERT INTO dex_specs VALUES (8,?,?)').run(owner.id,JSON.stringify({ operations:[{ id:'getQuote' }] }));
  const operations = ['8:getQuote'], skills = ['builtin:coding'];
  const body = { title:'Lookup', skills, connector, operations };
  await call('/bundles/lookup','POST',body,404,other);
  await call('/bundles/lookup','POST',body,201);
  const config = { ...base, plugins:['local:lookup'] };
  await call('/studio','POST',{ config },409);
  config.connectors = [{ id:connector, tools:['list_messages'] }];
  await call('/studio','POST',{ config },409);
  config.operations = operations;
  const { id } = await call('/studio','POST',{ config },201);
  const p = await saved(id);
  assert.deepEqual(p.studio.connectors,config.connectors);
  assert.match(p.systemAppend,/coding discipline/);
  await call('/bundles/lookup','PUT',{ ...body,skills:['builtin:design'] });
  await assert.rejects(saved(id),{ status:409 });
  assert.deepEqual((await call('/library','GET',undefined,200,other)).operations,[]);
  db.exec('DELETE FROM dex_specs');
  await assert.rejects(saved(id),{ status:404 });
});

test('rejects malformed triggers, excess skills and unsafe or ill-typed template inputs',async t => {
  const { call } = await setup(t);
  for (const trigger of ['contains:', 'contains:' + 'x'.repeat(81), 'regex:.*']) {
    await call('/skills','POST',{ name:'Invalid', content:'x', trigger },400);
  }
  const { id } = await call('/skills','POST',{ name:'Fourth',content:'x' },201);
  await call('/studio','POST',{ config:{ ...base, skills:['builtin:coding','builtin:design','builtin:three','user:' + id] } },409);
  const create = (slug,values) => call('/templates/' + slug,'POST',{ version:1,activate:true,values },400);
  await create('github-releases',{ repo:'sample/repo',mode:'tag',prerelease:'false' });
  await create('site-caretaker',{ url:'https://localhost/' });
  await create('price-tracker',{ url:'https://site.example',currency:'USD',percent:'5',selector:'.price' });
  await create('competitor-watch',{ url:'https://site.example',selector:'a b' });
});
