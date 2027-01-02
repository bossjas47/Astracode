import { CC, claudeCreditLeft } from './credits.js';
import { MODES, memMode } from './memory.js';
import { preload } from './prefetch.js';
import { withTimes } from './lanex.js';
import { trialOffer, nextPlan } from './trial.js';
import { priceDue, priceSoon, priceTick } from './planprice.js';
import { firstTeam, offerView, teamOffer } from './teamoffer.js';
import { canGetClips, clipOffer, clipView } from './teamclips.js';
import { capsOf, CAP_FROM, BKK, compactSet, subsStatus, mirrorPrimary, freeCap, freeIds, DAY, allowedModels, flat, limitBoost, walletModels, creditList, emailAuth, ensureCols, err, getUser, ip, json, limMult, limited, msgCost, offerOf, planOf, rand, reqUnits, startSession, usageStatus, viaProxy, WALLET_MIN } from './core.js';
import { outUpdates, unseenUpdates } from './updates.js';
import { callModel, chat, cleanPrefs, compact, ensureFb, isLong, logUsage, longExtra } from './ai.js';
import { handoffApi } from './handoff.js';
import { event, getSetting, getSettings, mail, mailBox, notify, pay, priceOf, promoOn, useToken } from './billing.js';
import { gh, projects, seal, unseal } from './projects.js';
import { admin, adminGate, ensureRoadmap, gateBlock } from './admin.js';
import { agentApi } from './agent.js';
import { bgApi, dropTasks } from './bg.js';
import { workApi } from './workstate.js';
import { toolsApi } from './mytools.js';
import { clarifyApi } from './clarify.js';
import { contextApi, estimateApi, modelStatsApi } from './context.js';
import { abuseApi, signalApi } from './abuse.js';
import { autoJoinTeam, oauth, totpOk, userRoutes } from './user.js';
import { v1 } from './api.js';
import { pushApi } from './push.js';
import { passkeyApi, passkeyPublic } from './passkey.js';
import { schedApi } from './schedules.js';
import { filesApi } from './files.js';
import { artPaid, artApi, artAdmin, artFrame, artGallery, artPublic, artReport, artShell, artPage } from './artifacts.js';
import { meetApi } from './meetings.js';
import { botsApi, widgetServe } from './bots.js';
import { extractApi } from './extract.js';
import { translateApi } from './translate.js';
import { canvasApi } from './canvas.js';
import { sitesApi, sitesAdmin, dexGallery, siteServe, siteReport, reportPage } from './sites.js';
import { blogIndex, blogPage, cron, robots, sitemap, status, statusNow } from './jobs.js';
import { handoff, moveSite } from './move.js';
import { crashed, noteCrash } from './crash.js';
import { logOut } from './steps.js';
import { appApi, appSession, assetLinks, sessionDrop, sessionEnd, sessionList } from './appapi.js';
// สิ่งที่ยังใช้ได้หลังยกเลิกเครื่อง (passkey, 2FA, API key, webhook, แจ้งเตือนเบราว์เซอร์) ตั้งจากแอปหรือหน้าเว็บในแอปไม่ได้: มือถือหายแล้วกดยกเลิกเครื่องต้องจบจริง
// LINE กันไว้ใน oauth() และตั๋วย้ายโดเมนใน move.js · เพิ่มทางใหม่ที่ออกกุญแจหรือโทเคนถาวรเมื่อไร ต้องเพิ่มที่นี่
const noMem = t => String(t || '').replace(/\n*\[\[mem(?::\d+\|[^\]\n]*|del:\d+)\]\]/g, ''); // แชตที่แชร์: ข้อความที่ AI จำไว้เป็นเรื่องของเจ้าของแชต ไม่ส่งให้คนอ่าน
const OUTLIVES = /^\/api\/(passkey\/|2fa\/|setup-cmd$|keys$|push\/sub$|dex\/\d+\/(hook|subscriptions)(\/|$))/;
// ---------- router ----------
// ข้อมูลหน้าราคา: ราคาขายต่อ 1M token (ไม่ส่งราคาทุนออกไป)
const pubCache = new Map();
// รายการโมเดลของแต่ละแพลน (ใช้ใน /api/me ทุกหน้า) แคชในหน่วยความจำ 30 วินาที
const modelCache = new WeakMap(); // แยกตามฐานข้อมูล (env.DB) กันปนกันระหว่าง env
const cachedModels = async (env, planId) => {
  let m = modelCache.get(env.DB); if (!m) modelCache.set(env.DB, m = new Map());
  const hit = m.get(planId); if (hit && hit.exp > Date.now()) return hit.body;
  const body = await withTimes(env, planId === 'wallet' ? await walletModels(env) : await allowedModels(env, String(planId).includes(',') ? String(planId).split(',').map(Number) : planId)); m.set(planId, { exp: Date.now() + 30e3, body }); return body;
};
async function pricingBody(env) {
    const [ms, ps, pm] = await Promise.all([
      env.DB.prepare('SELECT * FROM models WHERE active=1 AND public=1 ORDER BY sort,id').all(),
      env.DB.prepare('SELECT id,name,price,limit_week,compare,seats,once FROM plans WHERE active=1 ORDER BY sort').all(),
      env.DB.prepare('SELECT * FROM plan_models').all(),
    ]);
    const st = await getSettings(env, ['official_prices', 'price_note', 'price_markup']), mk = st.price_markup; // ค่าตั้งอ่านครั้งเดียว (เดิม priceOf อ่าน price_markup ซ้ำ 2 ครั้งต่อโมเดล)
    let official = {}; try { official = JSON.parse(st.official_prices || '{}') || {}; } catch { /* ค่าเสีย ไม่แสดงเทียบ */ }
    const shows = await import('./mediashow.js').then(S => S.homeShows(env)).catch(() => []); // ตัวอย่างวิดีโอและรูปบนหน้าแรก (เฉพาะเปิดขายแล้ว)
    return {
      note: st.price_note, ...(shows.length ? { shows } : {}),
      plans: ps.results.map(({ limit_week, ...p }) => ({ ...p, limit_week: limit_week > 0 ? 1 : 0 })), // ส่งเฉพาะสถานะว่ามีลิมิตหรือไม่ (ไม่เปิดเผยงบต้นทุนจริงเป็นบาท)
      models: await Promise.all(ms.results.map(async m => {
        const p = await priceOf(env, m, false, mk), b = await priceOf(env, m, true, mk), on = promoOn(m);
        return { id: m.id, name: m.name, provider: m.provider, vision: !!m.vision, effort: m.effort !== 'none', multiplier: m.multiplier, lim: limMult(m), offer: offerOf(m), note: m.note, pricey: /(^|,)\s*pricey\s*(,|$)/i.test(m.cats || ''), pick: /(^|,)\s*pick\s*(,|$)/i.test(m.cats || '') || undefined,
          in: p.in, out: p.out, cache: p.cache, cache_write: p.write, req: p.req || null, promo: on ? { pct: m.promo_pct, start: m.promo_start, end: m.promo_end, in: b.in, out: b.out, cache: b.cache, cache_write: b.write } : null,
          long: m.long_k > 0 ? { k: m.long_k, in: m.long_in > 0 ? m.long_in : 2, out: m.long_out > 0 ? m.long_out : 1.5 } : null, // ราคาขั้นที่ 2 เมื่อ context ยาว
          official: official[m.id] || null, plans: pm.results.filter(x => x.model_id === m.id).map(x => x.plan_id) };
      })),
    };
}
const capsView = p => { const c = capsOf(p); return c.h4 || c.d7 ? { h4: c.h4 || null, d7: c.d7 || null, from: CAP_FROM } : null; }; // รอบย่อยของลิมิตเดือน (%)
async function plansBody(env, also = 0) { // also = แพลนที่ปิดขายแล้วแต่หัวหน้าทีมคนนี้ยังต่ออายุได้ (/api/team/plans)
  const plans = (await env.DB.prepare('SELECT id,name,price,price_year,days,once,description,limit_week,limit_4h,use_4h,cap4_pct,cap7_pct,count_req,seats,shared_pool,api_limit,free_models,per_seat,compare,agent,cowork,price_next,price_next_at,contact FROM plans WHERE active=1 OR id=? ORDER BY sort').bind(also).all()).results;
  if (plans.some(p => priceDue(p)) && await priceTick(env)) return plansBody(env, also); // ราคาโปรหมดเวลาแล้ว ยังไม่ถึงรอบ cron
  const [featured, lists, offer, clips] = await Promise.all([getSetting(env, 'featured_plan'), Promise.all(plans.map(p => allowedModels(env, p.id))), teamOffer(env), clipOffer(env)]);
  const free = plans.find(p => !(p.price > 0) && !p.count_req)?.limit_week || 0;
  const base = plans.filter(p => p.price > 0 && !p.count_req && !(p.seats > 1) && !p.once && !(p.days > 0 && p.days < 28)).sort((a, b) => a.limit_week - b.limit_week).map(p => ({ of: p.name, n: +p.limit_week }))[0]; // แพลนรายเดือนที่เล็กที่สุด
  const solo = plans.filter(p => p.price > 0 && !p.count_req && !(p.seats > 1) && !p.once && !(p.days > 0 && p.days < 28)).map(p => ({ of: p.name, n: +p.limit_week }));
  plans.forEach((p, i) => { // ประมาณจำนวนข้อความ/สัปดาห์ ตามต้นทุนจริงของ 1 ข้อความทั่วไป
    if (p.count_req) p.req = { month: +p.limit_week, h4: p.use_4h === 0 ? null : +p.limit_4h }; // แพลนเหมา request: จำนวนครั้งคือสิ่งที่ขาย เปิดเผยได้
    p.x_free = free > 0 && p.price > 0 && !p.count_req ? Math.round(p.limit_week / free * 10) / 10 : null; // จำนวนจุดในภาพแพลน (สัดส่วนลิมิต) · ห้ามเขียนเทียบกับ Free ให้ลูกค้าเห็น: Free ไม่มีโควตา
    p.vs = base?.n > 0 && p.price > 0 && !p.count_req && !(p.days > 0 && p.days < 28) ? { of: base.of, x: Math.round(p.limit_week / base.n * 10) / 10 } : null; // ลิมิตเป็นกี่เท่าของแพลนรายเดือนที่เล็กที่สุด
    if (p.seats > 1 && p.shared_pool && solo.length) { const share = p.limit_week / p.seats, c = solo.reduce((a, b) => Math.abs(Math.log(b.n / share)) < Math.abs(Math.log(a.n / share)) ? b : a); p.each = { of: c.of, x: Math.round(share / c.n * 100) / 100 }; } // แพลนทีม: ลิมิตเฉลี่ยต่อคนเทียบกับแพลนเดี่ยวที่ใกล้ที่สุด
    const fr = freeIds(p); delete p.free_models;
    p.models = lists[i].filter(m => m.public !== 0).map(m => ({ name: m.name, week: p.count_req ? +p.limit_week : Math.floor(p.limit_week / Math.max(msgCost(m), 1e-6)), free: fr.includes(m.id) || undefined })).sort((a, b) => !!b.free - !!a.free); // โมเดลฟรีไม่จำกัดขึ้นก่อน
    const brand = new Set(p.models.map(m => m.name.split(' ')[0])); p.only = p.price > 0 && !p.req && brand.size === 1 && plans.length > 1 && lists.some(l => l.some(m => !brand.has(m.name.split(' ')[0]))) ? [...brand][0] : undefined; // แพลนที่ลิมิตใช้ได้กับโมเดลค่ายเดียว: หน้าแพลนแยกแท็บและบอกตรง ๆ ก่อนจ่าย
    p.featured = p.id === +featured;
    p.next = priceSoon(p); p.contact = !!p.contact || undefined; delete p.price_next; delete p.price_next_at; // next = ราคาหลังโปร: หน้าแพลนขีดค่าและบอกวันก่อนจ่าย
    p.offer = p.id === also ? undefined : offerView(p, offer); // ส่วนลดเดือนแรกของแพลน Business
    p.clips = p.id === also ? undefined : clipView(p, clips); // คลิปที่แถมให้ทีมแรก ๆ
    p.agent = !!p.agent; p.cloud = !!p.cowork; delete p.cowork; // หน้าแพลนโชว์เป็นแถวคุณสมบัติพร้อมไอคอน
    p.caps = capsView(p); // รอบย่อยเป็น % ของยอดทั้งเดือน บอกก่อนจ่ายเงิน
    delete p.limit_week; delete p.limit_4h; delete p.use_4h; delete p.cap4_pct; delete p.cap7_pct; delete p.count_req;
  });
  return plans;
}

// ไฟล์ติดตั้งและไฟล์อัปเดตของแอป: เก็บใน R2 (dl/<ชื่อไฟล์>, workflow desktop.yml / app.yml อัปขึ้น) เพื่อไม่ต้องพึ่ง GitHub Release ที่ต้องเป็น repo สาธารณะ
// ยังไม่มีใน R2 (ช่วงย้าย หรืออัปไม่สำเร็จ): ส่งต่อไป GitHub Release เหมือนเดิม
const GH_DL = 'https://github.com/bossjas47/Astracode/releases/download/';
const DL_DESKTOP = new Set(['latest.yml', 'latest-linux.yml', 'AstraCode-Desktop-Setup.exe', 'AstraCode-Desktop-Setup.exe.blockmap', 'AstraCode-Desktop-linux.AppImage']);
export async function dlFile(env, req, name, tag, type = 'application/octet-stream') {
  const o = env.SLIPS && await env.SLIPS.get('dl/' + name, { range: req.headers }).catch(() => null); // range: แอปโหลดอัปเดตเฉพาะส่วนที่เปลี่ยน (Range ช่วงเดียว)
  if (!o) return Response.redirect(GH_DL + tag + '/' + name, 302);
  const h = { 'content-type': type, 'accept-ranges': 'bytes', etag: o.httpEtag, 'cache-control': /\.(yml|txt)$/.test(name) ? 'no-cache' : 'public, max-age=300' };
  if (type === 'application/octet-stream' || name.endsWith('.apk') || name.endsWith('.zip')) h['content-disposition'] = `attachment; filename="${name.replace('AstraCode', 'Kyber')}"`;
  const part = req.headers.get('range') && o.range && o.range.length !== o.size;
  if (part) { const off = o.range.offset ?? o.size - o.range.suffix, len = o.range.length ?? o.range.suffix ?? o.size - off; h['content-range'] = `bytes ${off}-${off + len - 1}/${o.size}`; h['content-length'] = String(len); }
  else h['content-length'] = String(o.size);
  return new Response(o.body, { status: part ? 206 : 200, headers: h });
}
const dlText = async (env, name, tag) => { const o = env.SLIPS && await env.SLIPS.get('dl/' + name).catch(() => null); return o ? o.text() : fetch(GH_DL + tag + '/' + name).then(r => r.ok ? r.text() : '').catch(() => ''); };
export default {
  async fetch(req, env, ctx) { try { return await serve(req, env, ctx); } catch (e) { return crashed(req, env, ctx, e); } },
  scheduled(ev, env, ctx) { ctx.waitUntil(ev.cron === '* * * * *' ? import('./searchbot.js').then(B => B.crawlCron(env)).catch(e => console.log('search crawl', e.message)) : ev.cron === '*/5 * * * *' ? Promise.all([import('./studio.js').then(S => S.cronStudio(env)).then(() => import('./video.js')).then(V => V.cronWaiting(env)).catch(e => console.log('studio', e.message)), import('./bill.js').then(B => B.sweepBills(env)).catch(e => console.log('bill sweep', e.message)), import('./upfiles.js').then(F => F.upClean(env)).catch(e => console.log('up clean', e.message)), import('./webhookbox.js').then(H => H.hookClean(env)).catch(e => console.log('hook clean', e.message)), import('./memory.js').then(M => M.moveCloudMemory(env)).catch(e => console.log('cloud memory', e.message)), import('./billing.js').then(B => B.recheckSlips(env)).catch(e => console.log('recheckSlips', e.message)), import('./dexhook.js').then(H => H.sweepOutbox(env)).catch(e => console.log('dex outbox', e.message)), import('./dexsched.js').then(S => S.runDueSchedules(env)).catch(e => console.log('dex schedules', e.message)), import('./dex.js').then(D => D.recoverTasks(env)).catch(e => console.log('dex recover', e.message)), import('./bg.js').then(B => B.sweepBg(env)).catch(e => console.log('bg sweep', e.message)), import('./supply.js').then(S => S.supplyTick(env)).catch(e => console.log('supply', e.message)), import('./mediawall.js').then(W => W.wallQueue(env)).catch(e => console.log('media wall', e.message)), import('./mediatry.js').then(T => T.mediaTry(env)).catch(e => console.log('media try', e.message)), import('./injudge.js').then(J => J.judgeTry(env)).catch(e => console.log('injection judge', e.message))]) : cron(env)); }, // Cron Trigger: ทุกนาที = เก็บหน้าเว็บเข้าคลังค้น · ทุกชั่วโมง = งานประจำ · ทุก 5 นาที = ตรวจสลิปที่ธนาคารยังไม่พร้อมซ้ำ
};
async function serve(req, env, ctx) {
  const url = new URL(req.url), path = url.pathname, M = req.method; let r;
  // route wildcard ของ panderx.xyz มาก่อน custom domain: ส่งต่อให้ Worker ร้านจำลอง (demo-shop/) ทั้งคำขอ ไม่แตะอะไรใน Kyber
  if (url.hostname === 'bakery-api.panderx.xyz') return fetch(req);
  // เปิดหน้าเว็บผ่าน http:// → ส่งไป https:// ถาวร · ยกเว้น /v1/* และ /api/* (ห้าม redirect: POST จะกลายเป็น GET และโปรแกรมลูกค้า API พัง) · localhost ไว้ทดสอบ
  if (url.protocol === 'http:' && (M === 'GET' || M === 'HEAD') && !/^\/(v1|api)\//.test(path) && !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) { url.protocol = 'https:'; return Response.redirect(url.toString(), 301); }
  // หน้าตัวอย่างกดลิงก์ ส่งฟอร์ม หรือโหลดตัวเองใหม่: เบราว์เซอร์มาขอที่อยู่นั้นจากเว็บเรา ซึ่งห้ามแสดงในกรอบ (ลูกค้าเคยเห็น "refused to connect") · พาไปกรอบเปล่าที่ที่อยู่เดียวกัน แล้วหน้าแม่ส่งไฟล์ของหน้านั้นให้
  if (inFrame(req) && !FRAMED.test(path)) return new Response(null, { status: 303, headers: { location: '/preview' + path + url.search + (M === 'GET' ? '' : '#kyber-post'), 'cache-control': 'no-store' } });
  if (path.startsWith('/dex/replay/') && (M === 'GET' || M === 'HEAD')) return secure(await (await import('./dexlive.js')).replayPage(env, path.slice(12)));
  if (path.startsWith('/dex/team/') && (M === 'GET' || M === 'HEAD')) return secure(await (await import('./dexteam.js')).teamPage(env, path.slice(10)));
  if (path.startsWith('/in/')) { const { hookIn } = await import('./webhookbox.js'); return hookIn(req, env, url, path); } // กล่องรับ webhook ชั่วคราว (เครื่องมือ webhook_box): ใครก็ส่งเข้าได้ ตอบแค่ข้อความ
  if (path.startsWith('/hooks/dex/')) { // เว็บฮุกขาเข้าของ OpenDex: ไม่มีคุกกี้ ไม่มี CORS ไม่ redirect · ห้าม log path (มี token)
    try { return await (await import('./dexhook.js')).hookInbound(req, env, ctx, path.slice(11)); }
    catch { return new Response(JSON.stringify({ error: 'Webhook failed' }), { status: 500, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }); }
  }
  if (path.startsWith('/logo/')) return await (await import('./sitelogo.js')).serveLogo(req, env, ctx, path); // โลโก้ของเว็บที่ค้นเจอ (เราไปเอามาเอง เบราว์เซอร์ลูกค้าไม่แตะเว็บนั้น)
  if (path.startsWith('/lib3d/') || path.startsWith('/made3d/')) return await (await import('./lib3d.js')).serve3d(req, env, ctx, path); // โมเดลกับพื้นผิว 3 มิติฟรี และไฟล์ 3 มิติที่ทำให้ผู้ใช้ (หน้าเว็บอื่นเปิดได้)
  if (path.startsWith('/show/')) return secure(await (await import('./mediashow.js')).showFile(req, env, path)); // ตัวอย่างผลงานของหน้าวิดีโอและรูป (ไม่ต้องล็อกอินเมื่อเปิดขายแล้ว)
  const pre = path.startsWith('/v1/') ? preload(req, env, path) : null; // เริ่มอ่านไปพร้อมกับตรวจโครงสร้างฐานข้อมูล
  if (path.startsWith('/api/') || path.startsWith('/v1/')) await ensureCols(env);
  if (path.startsWith('/h/')) { const { coworkShareServe } = await import('./cowork.js'); const hr = await coworkShareServe(req, env, path); if (hr) return hr; } // ลิงก์แชร์ผลงาน Kyber Harness
  if (path.startsWith('/s/') || path === '/s') { await ensureCols(env); const sr = await siteServe(req, env, ctx, url, path, M); if (sr) return sr; } // Kyber Sites: เว็บของผู้ใช้ (sandbox · ไม่ผ่าน secure() เพราะมี CSP ของตัวเอง)
  if (path.startsWith('/w/')) { await ensureCols(env); const wr = await widgetServe(req, env, url, path, M); if (wr) return wr; } // บอทตอบแชตของร้าน (ฝังบนเว็บอื่น)
  if (path === '/dex/gallery' && M === 'GET') { await ensureCols(env); return secure(await dexGallery(env, url)); }
  if (path === '/sites/report' && M === 'GET') return secure(reportPage(url));
  if (path === '/handoff' && M === 'GET') return secure(await handoff(req, env, url)); // ย้ายโดเมน: รับตั๋วล็อกอินจากโดเมนเดิม
  if (path === '/.well-known/assetlinks.json' && (M === 'GET' || M === 'HEAD')) return secure(assetLinks()); // Android ตรวจว่าลิงก์ /app/return เป็นของแอปที่เซ็นด้วยกุญแจเรา
  if ((r = await moveSite(req, env, url, path, M, getUser))) return r; // ย้ายโดเมน: หน้าเว็บที่โดเมนเดิมพาไปโดเมนใหม่ (ไม่แตะ /api /v1)
  if (/^\/preview(?:\.html)?(?:\/|$)/.test(path)) { // กรอบเปล่าของหน้าตัวอย่าง: ทุกที่อยู่ใต้ /preview/ คือหน้าเดียวกัน (public/preview.html) · รูปหรือไฟล์ที่ไม่มีในงาน = 404 ไม่ใช่หน้านี้
    if (M === 'POST') return new Response(null, { status: 303, headers: { location: path + url.search + '#kyber-post', 'cache-control': 'no-store' } });
    const want = req.headers.get('sec-fetch-dest'); if (path.startsWith('/preview/') && want && !/^i?frame$|^document$/.test(want)) return new Response('Not found', { status: 404 });
    return sandboxed(await env.ASSETS.fetch(new Request(new URL('/preview', url))), '/preview.html');
  }
  if (path === '/api/artifacts/frame' && M === 'GET') return artFrame(await (await env.ASSETS.fetch(new Request(new URL('/preview', url)))).text()); // กรอบเปล่าของ Artifact · ไม่ต้องล็อกอิน: หน้าในกรอบโหลดตัวเองใหม่ไม่มีคุกกี้ติดไป
  if (path === '/pyworker.js') return sandboxed(await env.ASSETS.fetch(req), path);
  if (path === '/node-runner' || path === '/node-runner.html') return sandboxed(await env.ASSETS.fetch(req), '/preview.html'); // เทอร์มินัล Node: origin แยกเหมือนหน้าแสดงผล
  if (path.startsWith('/v1/')) return v1(req, env, ctx, path, pre); // API สำหรับนักพัฒนา (แบบ OpenAI)
  if ((r = path.match(/^\/setup\/([A-Za-z0-9_-]{16,48})(?:\.(sh|ps1))?$/)) && M === 'GET') { const { setupScript } = await import('./setup.js'); return setupScript(env, r[1], r[2]); } // สคริปต์ติดตั้งคำสั่งเดียว (ลิงก์ใช้ครั้งเดียว)
  if ((r = path.match(/^\/a\/([A-Za-z0-9]{8,40})(\/raw)?$/)) && M === 'GET') { await ensureCols(env); return r[2] ? artPublic(env, r[1]) : artShell(env, r[1]); } // กรอบ + เนื้อหา (sandbox)
  if (path === '/api/gallery' && M === 'GET') { await ensureCols(env); return secure(await artGallery(env)); } // หน้า Artifact ที่แชร์ (sandbox · noindex)
  if (path === '/api/sites/report' && M === 'POST') return secure(await siteReport(req, env));
  if ((r = path.match(/^\/api\/a\/([A-Za-z0-9]{8,40})\/report$/)) && M === 'POST') return secure(await artReport(env, r[1], ip(req, env)));
  if (path === '/robots.txt' || path === '/api/robots') return robots(req, env);
  if (path === '/sitemap.xml' || path === '/api/sitemap') return secure(await sitemap(req, env));
  if (path === '/blog' || path === '/api/page/blog') return secure(await blogIndex(req, env)); // รายชื่อบทความเป็น HTML ให้ Google
  if ((r = path.match(/^(?:\/api\/page)?\/blog\/([\w-]+)$/))) return secure(await blogPage(req, env, r[1])); // บทความ: ใส่ meta ให้ Google/social
  if (path === '/share-in' && M === 'POST') { // แชร์ไฟล์/ข้อความจากแอปอื่นบนมือถือ (manifest share_target) · เก็บชั่วคราวด้วยโทเคนสุ่ม แล้วให้หน้าแชตดึงไปแนบ
    const fd = await req.formData().catch(() => null), q = new URLSearchParams();
    for (const k of ['title', 'text', 'url']) { const v = String(fd?.get(k) || '').slice(0, 5000); if (v) q.set(k, v); }
    const files = (fd?.getAll('files') || []).filter(f => f instanceof File && f.size > 0 && f.size <= 10e6).slice(0, 4);
    if (files.length && env.SLIPS && !await limited(env, 'share:' + ip(req, env), 20, 3600e3)) {
      const tok = rand(8); // shortcut: ไฟล์ที่ไม่ถูกเปิดค้างใน R2 จนกว่าจะตั้ง lifecycle ลบ share/ อัตโนมัติ
      await Promise.all(files.map((f, i) => env.SLIPS.put(`share/${tok}/${i}`, f.stream(), { httpMetadata: { contentType: f.type || 'application/octet-stream' }, customMetadata: { name: f.name.slice(0, 120) } })));
      q.set('shared', tok + '.' + files.length);
    }
    return new Response(null, { status: 303, headers: { location: '/chat?' + q } });
  }
  if (path === '/api/desktop/pin' && M === 'GET') { // รุ่น + sha512 ของตัวติดตั้งที่ workflow desktop.yml build จริง: แอปเทียบก่อนติดตั้งอัปเดต (desktop/updatepin.js)
    let p = {}; try { p = JSON.parse(await getSetting(env, 'desktop_pin') || '{}'); } catch { /* ค่าเสีย: ตอบว่าง แอปจะไม่ติดตั้ง */ }
    const r = json(p); r.headers.set('cache-control', 'no-store'); return r;
  }
  if (path === '/api/desktop/latest' && M === 'GET') { // เวอร์ชันล่าสุดของแอป Desktop (จาก latest.yml ที่ workflow อัปไว้) · หน้าเว็บในแอปเก่าใช้เตือนให้อัปเดต
    const t = await dlText(env, 'latest.yml', 'desktop-latest'), r = json({ version: (t.match(/^version:\s*([\d.]+)/m) || [])[1] || null }); r.headers.set('cache-control', 'public, max-age=600'); return r;
  }
  if (path === '/api/app/android' && M === 'GET') { // เลข build ล่าสุดของแอป Android (version.txt ที่ workflow app.yml อัปตอนปล่อย) · แอปใช้ชวนอัปเดต
    const t = await dlText(env, 'version.txt', 'mobile-latest'), r = json({ build: +t.trim() || null }); r.headers.set('cache-control', 'public, max-age=600'); return r;
  }
  if (path.startsWith('/handoff/')) return handoffApi(req, env, path); // เบราว์เซอร์บนเซิร์ฟเวอร์หยิบ/ส่งไฟล์ของงานที่กำลังทำ (ใบส่งของอายุสั้น)
  if (path === '/download/android-beta' && M === 'GET') { // รุ่นทดลอง: เก่ากว่าหรือเท่ากับตัวจริงแล้ว = พาไปตัวจริง ลิงก์ในประกาศเก่าจึงได้แอปล่าสุดเสมอ
    const [b, r] = await Promise.all([dlText(env, 'beta.txt', 'mobile-beta'), dlText(env, 'version.txt', 'mobile-latest')]);
    return +r.trim() >= (+b.trim() || 0) ? Response.redirect(new URL('/download/android', req.url).href, 302) : dlFile(env, req, 'Kyber-beta.apk', 'mobile-beta', 'application/vnd.android.package-archive');
  }
  if (path === '/download/android' && M === 'GET') return dlFile(env, req, 'Kyber.apk', 'mobile-latest', 'application/vnd.android.package-archive'); // APK (workflow app.yml: release)
  if (path === '/download/cli' && M === 'GET') return dlFile(env, req, 'astra-cli.zip', 'desktop-latest', 'application/zip'); // Agent ในเทอร์มินัล (workflow desktop.yml)
  if (path === '/download/desktop' && M === 'GET') { // ตัวติดตั้ง Kyber Desktop
    const os = new URL(req.url).searchParams.get('os');
    if (os === 'mac') return Response.redirect(new URL('/#download', req.url).href, 302); // หยุดพัฒนาแอป Mac แล้ว: ใช้ผ่านเว็บ
    return dlFile(env, req, os === 'linux' ? 'AstraCode-Desktop-linux.AppImage' : 'AstraCode-Desktop-Setup.exe', 'desktop-latest');
  }
  if (path.startsWith('/download/desktop/') && M === 'GET') { // ช่องอัปเดตของแอป (electron-updater, provider generic): latest*.yml + ตัวติดตั้ง + blockmap
    const f = path.slice(18); if (!DL_DESKTOP.has(f)) return new Response('not found', { status: 404 });
    return dlFile(env, req, f, 'desktop-latest', f.endsWith('.yml') ? 'text/yaml; charset=utf-8' : undefined);
  }
  // งานจริงจากโมเดลที่โชว์บนหน้าแรก (HTML ที่โมเดลเขียน เก็บเป็น public/showcase/<ชื่อ>.txt): เสิร์ฟแบบเดียวกับ Artifact + sandbox ไม่มี origin ของเว็บ
  if (M === 'GET' && /^\/showcase\/[a-z0-9-]{1,40}$/.test(path)) {
    const a = await env.ASSETS.fetch(new Request(new URL(path + '.txt', req.url)));
    if (!a.ok) return new Response('not found', { status: 404 });
    const r = artPage(await a.text()), h = new Headers(r.headers);
    h.set('content-security-policy', h.get('content-security-policy') + '; sandbox allow-scripts'); h.set('cache-control', 'public, max-age=3600');
    return new Response(r.body, { headers: h });
  }
  if (path === '/topup') { const a = Math.round(+url.searchParams.get('amt')); return new Response(null, { status: 302, headers: { location: '/plans?topup=1' + (a > 0 && a <= 50000 ? '&amt=' + a : '') } }); } // ลิงก์สั้นในข้อความของ Codex / Claude Code
  if (!path.startsWith('/api/')) { // URL สะอาด: ไม่มี .html, หน้าแรกอยู่ที่ / (ไฟล์ home.html)
    const clean = path === '/index.html' || path === '/home' || path === '/home.html' ? '/' : path.endsWith('.html') ? path.slice(0, -5) : null;
    if (clean) return new Response(null, { status: 301, headers: { location: clean + url.search } }); // Location แบบ relative: ผ่าน Vercel แล้วไม่หลุดไปโดเมน workers.dev
    const res = await env.ASSETS.fetch(path === '/' ? new Request(new URL('/home', req.url), req) : req);
    if (res.status === 404 && M === 'GET') return secure(new Response((await env.ASSETS.fetch(new Request(new URL('/404', req.url), req))).body, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } })); // หน้าไม่มีจริง: แสดงหน้าแรก
    return secure(versioned(path === '/studio' ? await (await import('./mediashow.js')).showHead(env, url, res) : res, path, url, env)); // บังคับใช้ CSP จริง (เดิม report-only): XSS ในหน้าเว็บ + สะพานแอป Desktop = รันคำสั่งในเครื่องผู้ใช้ได้
  }
  if (M !== 'GET' && M !== 'HEAD') {
    const o = req.headers.get('origin'); // กัน CSRF: รับคำขอแก้ข้อมูลจากเว็บตัวเองเท่านั้น
    const ok = [url.origin, viaProxy(req, env) && 'https://' + req.headers.get('x-forwarded-host')];
    if (o && !ok.includes(o)) return err('forbidden', 403);
    if (+req.headers.get('content-length') > 40e6) return err('ไฟล์ใหญ่เกินไป', 413); // รูปแนบได้ 20 รูปต่อข้อความ
  }
  return secure(await route(req, env, ctx, url, path, M));
}

// cdn.jsdelivr.net: เฉพาะแพ็กเกจ+เวอร์ชันที่ใช้จริง (app.js / account.js / code.js · ล็อก SRI ด้วย) ไม่เปิดทั้งโดเมน เพราะใครก็อัปไฟล์ขึ้น npm/GitHub แล้วโหลดผ่าน jsdelivr ได้
export const JSDELIVR = ['pdfjs-dist@3.11.174', 'mammoth@1.8.0', 'jszip@3.10.1', 'xlsx@0.18.5', 'xlsx-js-style@1.2.0', 'pptxgenjs@3.12.0', 'html2pdf.js@0.10.2', 'docx@8.5.0', 'katex@0.16.11', 'mermaid@10.9.8', 'qrcode-generator@1.4.4', 'prettier@3.3.3', '@mediapipe/tasks-vision@0.10.14'].map(p => `https://cdn.jsdelivr.net/npm/${p}/`).join(' ');
export const CSP = `default-src 'self'; script-src 'self' 'inline-speculation-rules' 'wasm-unsafe-eval' ${JSDELIVR} https://challenges.cloudflare.com https://static.cloudflareinsights.com; frame-src 'self' https://challenges.cloudflare.com; worker-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net; img-src 'self' data: blob: https:; media-src 'self' blob: data:; connect-src 'self' https://cdn.jsdelivr.net https://cloudflareinsights.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'`;
/** ที่แสดงในกรอบได้เองอยู่แล้ว: เว็บที่เผยแพร่ บอทของร้าน ลิงก์แชร์ กล่องรับ webhook ไฟล์ดาวน์โหลด งานตัวอย่างหน้าแรก กรอบเปล่า เทอร์มินัล · ที่อื่นทั้งหมดห้ามแสดงในกรอบ (frame-ancestors) */
export const FRAMED = /^\/(?:(?:s|w|h|in|hooks|download|logo|lib3d|made3d)\/|preview(?:\.html)?(?:\/|$)|node-runner(?:\.html)?$|a\/\w+\/raw$|showcase\/[\w-]+$|api\/artifacts\/frame$)/;
const inFrame = req => req.headers.get('sec-fetch-dest') === 'iframe' && req.headers.get('sec-fetch-site') !== 'same-origin'; // หน้าใน sandbox ไม่มี origin คำขอของมันจึงนับเป็นข้ามเว็บ · กรอบที่หน้าเว็บเราเปิดเองเป็น same-origin
// หน้าแสดงผลโค้ดของผู้ใช้: รันใน iframe sandbox (origin แยก อ่าน cookie / เรียก API ในชื่อผู้ใช้ไม่ได้)
export function sandboxed(res, path) {
  const r = new Response(res.body, res), h = r.headers;
  h.set('x-content-type-options', 'nosniff');
  h.set('content-security-policy', path === '/preview.html'
    ? "default-src * data: blob: 'unsafe-inline' 'unsafe-eval'; frame-ancestors 'self'; sandbox allow-scripts allow-modals allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
    : "default-src 'none'; script-src https://cdn.jsdelivr.net 'wasm-unsafe-eval' 'unsafe-eval'; connect-src https://cdn.jsdelivr.net");
  return r;
}
// เก็บ JS/CSS ในเครื่องผู้ใช้ได้ยาว: HTML อ้างไฟล์เป็น /app.js?v=<commit> แล้วไฟล์ที่มี ?v= ตอบแบบ immutable
// ไฟล์ที่แก้ = ?v ใหม่ = โหลดไฟล์ใหม่ทันที · ETag ของ HTML ผูกกับ commit ด้วย ไม่งั้น cache ตรวจซ้ำแล้วได้ HTML เก่าที่ชี้ ?v เก่า
// เลขเวอร์ชันของไฟล์ในหน้า HTML = ETag ของไฟล์นั้น (แฮชเนื้อหา) · deploy ที่ไม่ได้แก้ไฟล์ ลิงก์จึงเหมือนเดิม เบราว์เซอร์ใช้ของที่เก็บไว้ต่อ
// (เดิมใช้เลข commit: ทุก deploy ทุกคนโหลด CSS/JS ใหม่ทั้งชุดราว 260 KB) · จำต่อ isolate ซึ่งผูกกับ deploy เดียว · ถาม ETag ไม่ได้ = เลข commit แบบเดิม
const FILE_V = new Map(); // เก็บเฉพาะเลขที่อ่านเสร็จแล้ว ห้ามเก็บ promise (ดู once ใน core.js)
const fileV = async (env, url, p, v) => {
  if (FILE_V.has(p)) return FILE_V.get(p);
  try { const r = await env.ASSETS.fetch(new Request(new URL(p, url), { method: 'HEAD' })), m = /[0-9a-f]{10}/i.exec(r.headers.get('etag') || ''); if (r.ok && m) { FILE_V.set(p, m[0]); return m[0]; } } catch { /* ใช้เลข commit */ }
  return v;
};
export function versioned(res, path, url, env) {
  const v = String(env.VERSION || '').slice(0, 10);
  if (!v || !res.ok) return res;
  if (/\.(js|css)$/.test(path) && url.searchParams.get('v')) { const r = new Response(res.body, res); r.headers.set('cache-control', 'public, max-age=31536000, immutable'); return r; }
  if (!(res.headers.get('content-type') || '').includes('text/html') || typeof HTMLRewriter === 'undefined') return res;
  const add = attr => ({ async element(e) { const x = e.getAttribute(attr); if (x && /^\/[\w./-]+\.(js|css)$/.test(x)) e.setAttribute(attr, x + '?v=' + await fileV(env, url, x, v)); } });
  const r = new HTMLRewriter().on('script[src]', add('src')).on('link[rel="stylesheet"][href]', add('href')).transform(res);
  const out = new Response(r.body, res), et = res.headers.get('etag'); if (et) out.headers.set('etag', 'W/"' + v + '-' + et.replace(/^W\/|"/g, '') + '"');
  return out;
}
export function secure(res, reportOnly = false) {
  const r = new Response(res.body, res), h = r.headers;
  if (!h.has('content-security-policy')) h.set(reportOnly ? 'content-security-policy-report-only' : 'content-security-policy', CSP);
  h.set('x-content-type-options', 'nosniff');
  if (h.get('x-frame-options') !== 'SAMEORIGIN' || !h.get('content-security-policy')?.startsWith('sandbox ')) h.set('x-frame-options', 'DENY');
  if (h.get('referrer-policy') !== 'no-referrer') h.set('referrer-policy', 'strict-origin-when-cross-origin');
  h.set('strict-transport-security', 'max-age=31536000; includeSubDomains');
  h.set('permissions-policy', 'camera=(), microphone=(self), geolocation=()');
  return r;
}

// กันยิงรัวจากคนที่ยังไม่ล็อกอิน: นับในหน่วยความจำของ isolate (ไม่เขียน D1 ทุกคำขอ) · shortcut: ไม่แชร์ข้าม isolate จึงเป็นเพดานหยาบ ถ้าต้องเข้มกว่านี้ใช้ Cloudflare Rate Limiting rule
export const burst = new Map();
export function burstHit(key, max, ms) {
  const now = Date.now(); let e = burst.get(key);
  if (!e || e.t < now) { if (burst.size > 5000) burst.clear(); e = { n: 0, t: now + ms }; burst.set(key, e); }
  return ++e.n > max;
}
export async function route(req, env, ctx, url, path, M) {
  let r;
  if (path === '/api/search-probe' && M === 'POST') return import('./search.js').then(S => S.searchProbe(env, req)); // วัดผลและเติมคลังค้นเว็บ · เปิดด้วย token ชั่วคราวใน settings เท่านั้น
  if (path === '/api/upstream-catalog') { // รายการโมเดลที่แต่ละ pool ของ vendor มีจริง (ใช้ตอนจัด pool/ราคาใหม่) · เปิดด้วย token ชั่วคราวใน settings เท่านั้น ไม่ส่ง key ออกไป
    const tok = req.headers.get('x-catalog-token') || '', row = await env.DB.prepare("SELECT value FROM settings WHERE key='catalog_token'").first().catch(() => null);
    const [hash, exp] = String(row?.value || '').split(':');
    const hex = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(tok)))].map(b => b.toString(16).padStart(2, '0')).join('');
    if (!tok || !hash || hex !== hash || Date.now() > +exp) return err('ไม่พบ', 404);
    const pools = (await env.DB.prepare('SELECT DISTINCT base_url, key_name, provider FROM models').all()).results.filter(p => env[p.key_name] && /^https:/.test(p.base_url));
    const out = await Promise.all(pools.map(async p => {
      const base = p.base_url.replace(/\/+$/, ''), url = /\/v1$/.test(base) ? base + '/models' : base + '/v1/models';
      try {
        const r = await fetch(url, { headers: { authorization: 'Bearer ' + env[p.key_name], 'x-api-key': env[p.key_name], 'anthropic-version': '2023-06-01' }, signal: AbortSignal.timeout(15000) });
        const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch { /* ไม่ใช่ JSON */ }
        return { base_url: p.base_url, key_name: p.key_name, status: r.status, models: d?.data || d?.models || null, raw: d ? undefined : t.slice(0, 300) };
      } catch (x) { return { base_url: p.base_url, key_name: p.key_name, error: String(x.message || x).slice(0, 200) }; }
    }));
    return json({ pools: out });
  }
  if (path === '/api/version') return json({ version: env.VERSION || 'dev' }); // workflow ใช้ยืนยันว่า deploy ขึ้นจริง
  if (path === '/api/try' && M === 'POST') return (await import('./try.js')).tryHit(req, env); // เปิดดูงานตัวอย่างในหน้า /try
  if (path === '/api/v' && M === 'POST') return (await import('./links.js')).visit(req, env); // เปิดเว็บจากลิงก์โพสต์ (public/theme.js)
  if (path === '/api/clienterr' && M === 'POST') { // error ที่เกิดในเบราว์เซอร์ผู้ใช้ → events (แอดมินดูที่แท็บระบบ)
    if (burstHit('ce:' + ip(req, env), 10, 600e3) || await limited(env, 'ce:' + ip(req, env), 30, 3600e3)) return new Response(null, { status: 204 }); // ในหน่วยความจำ + ในฐานข้อมูล (กันถูกยิงข้าม isolate จนตาราง events บวม)
    const b = await req.json().catch(() => null), s = v => String(v ?? '').replace(/\s+/g, ' ').slice(0, 300);
    if (b?.msg) await event(env, 'client', null, `${s(b.page).slice(0, 80)} · ${s(b.msg)} @ ${s(b.src).slice(0, 160)} · ${s(req.headers.get('user-agent')).slice(0, 90)}`);
    return new Response(null, { status: 204 });
  }
  if (path.startsWith('/api/') && !/(?:^|;\s*)sid=/.test(req.headers.get('cookie') || '') && !/^Bearer kya_/.test(req.headers.get('authorization') || '') && burstHit('anon:' + ip(req, env), 240, 60e3)) return err('ส่งคำขอถี่เกินไป รอสักครู่', 429);
    try {
      if (path === '/api/settings/public') { // ประกาศ, โหมดปิดปรับปรุง, ปุ่มล็อกอินที่เปิดใช้
        const s = await getSettings(env, ['opendex', 'ui_v1', 'announcement', 'announcement_level', 'popup_title', 'popup', 'maintenance', 'referral_bonus', 'search_enabled', 'image_enabled', 'uncen_notice', 'topup_min', 'model_icons', 'picker_filter', 'picker_mult', 'picker_logos', 'studio_on']);
        return json({ ...s, turnstile: env.TURNSTILE_SECRET ? await getSetting(env, 'turnstile_site') : '', google: !!(env.GOOGLE_CLIENT_ID || await getSetting(env, 'google_client_id')), line: !!env.LINE_CHANNEL_ID, search: !!(env.SEARCHIDX || env.TAVILY_KEY) && s.search_enabled !== '0', promo: await limitBoost(env), image: s.image_enabled === '1', mail: !!env.RESEND_KEY, cl_latest: Math.max(outUpdates()[0].at, (await env.DB.prepare('SELECT MAX(created_at) t FROM posts WHERE published=1 AND changelog=1').first().catch(() => null))?.t || 0) });
      }
      if (path === '/api/roadmap') { // Roadmap สาธารณะ: เรียงตามโหวต · ล็อกอินอยู่ = บอกว่าโหวตข้อไหนแล้ว
        await ensureRoadmap(env); const me0 = await getUser(req, env).catch(() => null);
        const rows = (await env.DB.prepare("SELECT r.id,r.title,r.body,r.status,(SELECT COUNT(*) FROM roadmap_votes v WHERE v.item_id=r.id) votes FROM roadmap r ORDER BY CASE r.status WHEN 'doing' THEN 0 WHEN 'planned' THEN 1 WHEN 'idea' THEN 2 ELSE 3 END, votes DESC, r.id DESC LIMIT 100").all()).results;
        const mine = me0 ? new Set((await env.DB.prepare('SELECT item_id FROM roadmap_votes WHERE user_id=?').bind(me0.id).all()).results.map(x => x.item_id)) : new Set();
        return json(rows.map(r => ({ ...r, mine: mine.has(r.id) })));
      }
      if (path === '/api/updates') return json(outUpdates().slice(0, 8), 200, { 'cache-control': 'public, max-age=300' }); // หน้าต่างประกาศอัปเดต (public/updates-ui.js) และแอปมือถือ
      if (path === '/api/changelog') return json([...outUpdates().map(x => ({ v: x.v, t: x.t, d: x.d, created_at: x.at })), ...(await env.DB.prepare('SELECT slug,title,summary,body,created_at FROM posts WHERE published=1 AND changelog=1 ORDER BY created_at DESC LIMIT 30').all()).results].sort((a, b) => b.created_at - a.created_at)); // เวอร์ชันจาก updates.js + โพสต์ที่ติ๊ก changelog
      if (path === '/api/blog') return json((await env.DB.prepare('SELECT slug,title,summary,cover,created_at FROM posts WHERE published=1 ORDER BY created_at DESC LIMIT 100').all()).results);
      if (path.startsWith('/api/blog/')) { const p = await env.DB.prepare('SELECT slug,title,summary,body,cover,created_at FROM posts WHERE slug=? AND published=1').bind(path.slice(10)).first(); return p ? json(p) : err('ไม่พบบทความ', 404); }
      if (path === '/api/pricing/calc' && M === 'POST') { // เครื่องคิดเลขหน้าราคา: คำนวณฝั่งเซิร์ฟเวอร์ ไม่ส่งราคาทุนออกไป
        if (await limited(env, 'pcalc:' + ip(req, env), 120, 60e3)) return err('คำนวณถี่เกินไป รอสักครู่', 429);
        const b = await req.json(), m = await env.DB.prepare('SELECT * FROM models WHERE id=? AND active=1 AND public=1').bind(+b.model_id).first();
        if (!m) return err('ไม่พบโมเดล', 404);
        const num = (v, max) => Math.min(max, Math.max(0, +v || 0)), n = num(b.n, 1e5), i = num(b.i, 2e6), o = num(b.o, 2e6), c = num(b.c, 100) / 100, p = await priceOf(env, m);
        const u = { fresh: i * (1 - c), read: i * c, write: 0, out: o }, L = !flat(m) && isLong(m, u) ? u : null; // ข้อความยาวถึงเกณฑ์: ราคาขั้นที่ 2 สูตรเดียวกับที่หักจริง (usageBill)
        const per1 = p.req > 0 ? p.req : (i * (1 - c) * p.in + i * c * p.cache + o * p.out) / 1e6 + longExtra(m, L, p);
        const perMsg = (flat(m) ? m.req_cost : (i * (1 - c) * m.cost_in + i * c * m.cost_cache + o * m.cost_out) / 1e6 + longExtra(m, L, { in: m.cost_in, cache: m.cost_cache, write: m.cost_cache_write, out: m.cost_out })) * limMult(m), weekUnits = n * 7 * perMsg; // วิธีนับเดียวกับระบบลิมิต: ต้นทุนจริง × ตัวคูณโมเดล
        const pls = (await env.DB.prepare('SELECT p.id, p.limit_week, p.price, p.count_req FROM plans p JOIN plan_models pm ON pm.plan_id=p.id WHERE pm.model_id=? AND p.active=1 AND p.limit_week>0').bind(m.id).all()).results;
        return json({ per1, month: per1 * n * 30, long: L ? m.long_k : undefined, plans: pls.map(x => ({ id: x.id, pct: (x.count_req ? n * 7 * (flat(m) ? 1 : reqUnits(x, perMsg)) : weekUnits) / x.limit_week * 100 })) }); // แพลนเหมา request: 1 ข้อความ ≈ 1 request
      }
      if (path === '/api/leaderboard') { // อันดับความพอใจจากผู้ใช้จริง (กดถูกใจ/ไม่ถูกใจใต้คำตอบ) 90 วัน · โมเดลที่มีอย่างน้อย 5 คะแนน · เรียงด้วย Wilson lower bound กันโมเดลที่มีคะแนนน้อยขึ้นนำ
        await ensureFb(env);
        const rows = (await env.DB.prepare('SELECT m.id, m.name, SUM(f.vote>0) up, SUM(f.vote<0) down FROM feedback f JOIN models m ON m.id=f.model_id WHERE f.created_at>? AND f.vote<>0 AND m.active=1 AND m.public=1 GROUP BY m.id HAVING COUNT(*)>=5').bind(Date.now() - 90 * DAY).all()).results;
        const wilson = (u, n) => { const z = 1.96, p = u / n; return (p + z * z / (2 * n) - z * Math.sqrt((p * (1 - p) + z * z / (4 * n)) / n)) / (1 + z * z / n); };
        return json(rows.map(x => ({ name: x.name, votes: x.up + x.down, pct: Math.round(x.up / (x.up + x.down) * 100), score: wilson(x.up, x.up + x.down) })).sort((a, b) => b.score - a.score).map(({ score, ...x }) => x), 200, { 'cache-control': 'public, max-age=300' });
      }
      if ((r = path.match(/^\/api\/share\/([a-f0-9]{12,48})$/))) {
        const c = await env.DB.prepare('SELECT id,title,created_at FROM chats WHERE share_token=? AND deleted_at IS NULL').bind(r[1]).first();
        if (!c) return err('ไม่พบแชตที่แชร์ หรือถูกยกเลิกแล้ว', 404);
        const ms = (await env.DB.prepare('SELECT m.role,m.content,m.sources,md.name model FROM messages m LEFT JOIN models md ON md.id=m.model_id WHERE m.chat_id=? ORDER BY m.id').bind(c.id).all()).results;
        return json({ ...c, messages: ms.map(m => ({ ...m, content: noMem(m.content) })) });
      }
      if (path.startsWith('/api/oauth/')) return await oauth(req, env, url, path);
      if (path === '/api/login/mfa' && M === 'POST') { // ขั้นที่ 2 หลังล็อกอิน Google/LINE ของคนที่เปิด 2FA
        const b = await req.json();
        if (await limited(env, 'mfa:' + ip(req, env), 10, 900e3)) return err('ลองผิดหลายครั้ง รอ 15 นาที', 429);
        const uid = await useToken(env, b.token, 'mfa'); const u = uid && await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(uid).first();
        if (!u) return err('หมดเวลา ล็อกอินใหม่อีกครั้ง', 401);
        if (!await totpOk(env, u, b.code)) return err('รหัส 2FA ไม่ถูกต้อง', 401);
        return await startSession(env, u.id, req);
      }
      if (path.startsWith('/api/passkey/login')) { const pr = await passkeyPublic(req, env, path); if (pr) return pr; }
      if (path === '/api/auth' && M === 'POST') return await emailAuth(req, env);
      if (path === '/api/app/session' && M === 'POST') return await appSession(req, env); // แอปมือถือ: แลกตั๋วเป็นโทเคน
      if (path === '/api/studio/plans' && M === 'GET') return json(await import('./studio.js').then(S => S.publicPlans(env)));
      if ((path === '/api/pricing' || path === '/api/plans' || path === '/api/status') && M === 'GET') { const ttl = path === '/api/status' ? 300 : 30; // /api/status สแกน usage 30 วัน (ราว 10 วิบน production) จึงเก็บ 5 นาที
        // ข้อมูลสาธารณะที่คิดหนัก (หลาย query): เก็บในหน่วยความจำ 30 วินาที แอดมินแก้แล้วเห็นผลภายใน 30 วิ
        const hit = pubCache.get(path), send = async body => new Response(path === '/api/status' ? await statusNow(env, body) : body, { headers: { 'content-type': 'application/json' } });
        if (hit && hit.exp > Date.now()) return await send(hit.body);
        const ck = new Request('https://cache.internal' + path), shared = typeof caches !== 'undefined' && caches.default; // แคชร่วมของศูนย์ข้อมูล (ทุก isolate ใช้ร่วมกัน)
        const c = shared && await shared.match(ck).catch(() => null);
        if (c) { const body = await c.text(); pubCache.set(path, { exp: Date.now() + ttl * 1e3, body }); return await send(body); }
        const body = JSON.stringify(await (path === '/api/pricing' ? pricingBody : path === '/api/status' ? status : plansBody)(env));
        pubCache.set(path, { exp: Date.now() + ttl * 1e3, body });
        if (shared) ctx.waitUntil(shared.put(ck, new Response(body, { headers: { 'cache-control': 'max-age=' + ttl } })).catch(() => {}));
        return await send(body);
      }
      const [u, maint] = await Promise.all([getUser(req, env), getSetting(env, 'maintenance')]); // อ่านพร้อมกัน: ประหยัดหนึ่งรอบไป-กลับทุกคำขอ
      if (!u || u.banned) return err('กรุณาเข้าสู่ระบบ', 401);
      if (u.role !== 'admin' && !['/api/me', '/api/logout'].includes(path) && maint === '1') return json({ error: 'ระบบปิดปรับปรุงชั่วคราว', maintenance: true }, 503);
      if (u.fromApp && M !== 'GET' && OUTLIVES.test(path)) return json({ error: 'เพื่อความปลอดภัย ทำรายการนี้ในเบราว์เซอร์ที่ kyber.hypatir.dev', code: 'use_browser' }, 403);
      const ap = await appApi(req, env, u, path, M, url); if (ap) return ap;
      const extra = await userRoutes(req, env, ctx, url, path, M, u); if (extra) return extra;
      const art = await artApi(req, env, u, path, M, url); if (art) return art;
      const st = await sitesApi(req, env, u, path, M, url); if (st) return st;
      const mt = await meetApi(req, env, ctx, u, path, M, url); if (mt) return mt;
      const bt = await botsApi(req, env, u, path, M, url); if (bt) return bt;
      const ex = await extractApi(req, env, u, path, M, url); if (ex) return ex;
      const tr = await translateApi(req, env, u, path, M); if (tr) return tr;
      const cvr = await canvasApi(req, env, u, path, M); if (cvr) return cvr;
      const uf = await filesApi(req, env, u, path, M, url); if (uf) return uf;
      const sch = await schedApi(req, env, u, path, M); if (sch) return sch;
      if (path.startsWith('/api/dex')) return await (await import('./dex.js')).dexApi(req, env, u, path, M, false, ctx);

      if (path === '/api/feedback' && M === 'POST') { // 👍 = 1, 👎 = -1, 0 = ยกเลิก
        const b = await req.json(), vote = +b.vote;
        if (![1, -1, 0].includes(vote)) return err('vote ไม่ถูกต้อง');
        const m = await env.DB.prepare("SELECT m.id,m.model_id FROM messages m JOIN chats c ON c.id=m.chat_id WHERE m.id=? AND c.user_id=? AND m.role='assistant'").bind(+b.message_id, u.id).first();
        if (!m) return err('ไม่พบข้อความ', 404);
        await ensureFb(env);
        if (vote) await env.DB.prepare('INSERT INTO feedback VALUES (?,?,?,?,?) ON CONFLICT(message_id,user_id) DO UPDATE SET vote=excluded.vote, created_at=excluded.created_at').bind(m.id, u.id, m.model_id, vote, Date.now()).run();
        else await env.DB.prepare('DELETE FROM feedback WHERE message_id=? AND user_id=?').bind(m.id, u.id).run();
        return json({ ok: true });
      }
      if (path === '/api/report' && M === 'POST') { // รายงานคำตอบที่ไม่เหมาะสม → แอดมินดูในหลังบ้านแท็บคุณภาพ
        if (await limited(env, 'report:' + u.id, 20, DAY)) return err('รายงานวันนี้ครบแล้ว', 429);
        const b = await req.json(), m = await env.DB.prepare("SELECT m.id,m.model_id,m.content FROM messages m JOIN chats c ON c.id=m.chat_id WHERE m.id=? AND c.user_id=? AND m.role='assistant'").bind(+b.message_id, u.id).first();
        if (!m) return err('ไม่พบข้อความ', 404);
        await ensureFb(env);
        await env.DB.prepare('INSERT INTO reports (message_id,user_id,model_id,reason,snippet,created_at) VALUES (?,?,?,?,?,?)').bind(m.id, u.id, m.model_id, String(b.reason || '').slice(0, 300), String(m.content || '').replace(/\u2063/g, '').slice(0, 600), Date.now()).run();
        ctx.waitUntil(notify(env, `🚩 มีรายงานคำตอบ AI #${m.id} จาก ${u.email.split('@')[0]}`));
        return json({ ok: true });
      }
      if (path === '/api/usage/export') { // CSV การใช้งานรายวันต่อโมเดล (สูงสุด 365 วัน)
        const days = Math.min(365, Math.max(1, +url.searchParams.get('days') || 90)), plan = await planOf(env, u), wk = plan?.limit_week || 0;
        const rows = (await env.DB.prepare("SELECT date((g.created_at+25200000)/1000,'unixepoch') d, COALESCE(m.name,'(รูป/อื่นๆ)') model, COUNT(*) n, SUM(g.tokens_in) tin, SUM(g.tokens_out) tout, SUM(g.tokens_cache) tc, SUM(g.units) units FROM usage g LEFT JOIN models m ON m.id=g.model_id WHERE g.user_id=? AND g.created_at>=? GROUP BY d, g.model_id ORDER BY d DESC, model").bind(u.id, Date.now() - days * DAY).all()).results;
        const q = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v;
        const csv = '\ufeffวันที่,โมเดล,ข้อความ,token เข้า,token ออก,token cache,ใช้ลิมิต (% ของงบเดือน)\n' + rows.map(r => [r.d, q(r.model), r.n, r.tin, r.tout, r.tc, wk > 0 ? Math.round(r.units / wk * 1000) / 10 : ''].join(',')).join('\n');
        return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="kyber-usage-${days}d.csv"` } });
      }
      if (path === '/api/sessions') { // อุปกรณ์ที่ล็อกอินอยู่: ดูรายการ / ออกจากระบบเครื่องอื่นทั้งหมด
        if (M === 'GET') return json(await sessionList(env, u));
        if (M === 'DELETE') { await sessionDrop(env, u); ctx.waitUntil(mail(env, u.email, 'Kyber: ออกจากระบบเครื่องอื่นแล้ว', mailBox('ออกจากระบบเครื่องอื่นแล้ว', 'มีการสั่งออกจากระบบทุกเครื่องยกเว้นเครื่องที่ใช้อยู่ ถ้าไม่ใช่คุณ ให้เปลี่ยนรหัสผ่านทันที'))); return json({ ok: true }); }
      }
      if ((r = path.match(/^\/api\/sessions\/([a-f0-9]{16})$/)) && M === 'DELETE') {
        await sessionDrop(env, u, r[1]); return json({ ok: true });
      }
      if (path === '/api/logout' && M === 'POST') { // POST เท่านั้น: GET ถูกเว็บอื่นสั่งให้ออกจากระบบได้ (คุกกี้ Lax ติดไปกับลิงก์)
        await sessionEnd(env, u);
        return json({ ok: true }, 200, { 'set-cookie': 'sid=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' });
      }
      if (path === '/api/recap' && M === 'GET') { const cy = new Date(Date.now() + BKK).getUTCFullYear(), y = +url.searchParams.get('year'); return json(await (await import('./recap.js')).recap(env, u, y === cy - 1 ? y : cy)); } // สรุปปีของตัวเอง (หน้า /recap)
      if (path === '/api/advisors' && M === 'GET') return json(await (await import('./advisor.js')).advisorList(env, u, await planOf(env, u))); // แผ่นตั้งค่า /advisor
      if (path === '/api/checkers' && M === 'GET') return json(await (await import('./checker.js')).checkerList(env, u, await planOf(env, u))); // แผ่นตั้งค่า /check
      if (path === '/api/rules' || path.startsWith('/api/rules/')) { const r = await (await import('./workrules.js')).rulesApi(req, env, u, path, M); if (r) return r; }
      if (path === '/api/team/plans' && M === 'GET') { // หัวหน้าทีม: แพลนที่ใช้อยู่ + ขนาดที่เพิ่มได้ · own = ข้อมูลเต็มของแพลนเดิมที่ปิดขายแล้ว ให้หน้าจ่ายเงินต่ออายุได้
        const o = await (await import('./teams.js')).teamPlans(env, u);
        o.first = await firstTeam(env, u.id); // false = เคยซื้อแพลน Business แล้ว ส่วนลดเดือนแรกใช้ไม่ได้
        o.clips = await canGetClips(env, u.id); // false = เคยซื้อหรือเคยได้คลิปแถมแล้ว
        if (o.plan?.old && o.plan.renew) o.own = (await plansBody(env, o.plan.id)).find(p => p.id === o.plan.id);
        return json(o);
      }
      if (path === '/api/me') {
        await autoJoinTeam(env, u).catch(() => null); // อีเมลโดเมนบริษัท: เข้าทีมเอง
        const plan = await planOf(env, u);
        const yearAsk = plan.price > 0 && !plan._team && u.plan_period !== 'year' && plan.price_year > 0 && plan.price * 12 > plan.price_year;
        // ทุกอย่างที่ไม่ขึ้นต่อกันยิงพร้อมกัน (เดิมเครดิตโมเดล, ข้อเสนอทดลอง, เครดิต Claude, นับการต่ออายุ, โมเดล Wallet รอทีละอัน = หลายรอบไป-กลับ D1 ทุกหน้า)
        const [mcList, usage, credits, models, pay, trial, cc, paidN, walletList, renewO, first] = await Promise.all([import('./credits.js').then(C => C.modelCredits(env, u.id)).catch(() => []), usageStatus(env, u, plan), creditList(env, u.id), cachedModels(env, plan._planIds?.length > 1 ? plan._planIds.join(',') : plan.id), getSettings(env, ['promptpay_id', 'bank_name', 'bank_account', 'bank_holder']),
          trialOffer(env, u.id).catch(() => null), claudeCreditLeft(env, u.id).catch(() => null), yearAsk ? env.DB.prepare("SELECT COUNT(*) n FROM payments WHERE user_id=? AND plan_id=? AND status='approved' AND kind='plan'").bind(u.id, plan.id).first().then(r => r.n) : 0, cachedModels(env, 'wallet'), import('./renew.js').then(R => R.renewOffer(env, u, plan)).catch(() => null), import('./firstweek.js').then(F => F.firstWeek(env, u, plan)).catch(() => null)]);
        const mcLeft = new Map(); // เครดิตเฉพาะโมเดล
        for (const c of mcList) if (c.active) for (const id of c.models) mcLeft.set(id, (mcLeft.get(id) || 0) + c.left);
        // แพ็กเหมา Token: token คงเหลือนับตามโมเดลอ้างอิงของแพ็ก (แบบเดียวกับที่ขาย) สำหรับป๊อปอัปลิมิต
        const packRef = mcList.some(c => c.active && /^แพ็ก /.test(c.note || '')) ? new Map((await env.DB.prepare('SELECT p.name, m.cost_in FROM token_packs p JOIN models m ON m.id=p.ref_model').all().catch(() => ({ results: [] }))).results.map(r => ['แพ็ก ' + r.name, r.cost_in])) : new Map();
        return json({
          // แพลนเสียเงินที่ถูกที่สุด (เช่น Go ฿69): หน้าแชตของผู้ใช้ Free ที่ไม่มีเครดิต แสดงปุ่มซื้อได้ทันที
          starter: !(plan.price > 0) && !models.length && !(u.balance >= WALLET_MIN) && !mcList.some(c => c.active) ? await env.DB.prepare('SELECT id, name, price FROM plans WHERE active=1 AND price>0 AND COALESCE(once,0)=0 ORDER BY (lower(name)=\'go\') DESC, price, sort LIMIT 1').first().catch(() => null) : null,
          id: u.id, email: u.email, role: u.role, trial_offer: trial, renew: renewO, first, next_plan: (usage?.pct4h >= 80 || usage?.pct7d >= 80 || usage?.pctWeek >= 80 || plan.once) ? await nextPlan(env, plan).catch(() => null) : null, claude_credit: cc?.left > 0 ? { left: Math.round(cc.left * 100) / 100, usd: Math.round(cc.left * CC.usdPerBaht), exp: cc.exp, first: u.cc_first === 1 } : null, plan: { id: plan.id, name: plan.name, caps: capsView(plan), free_models: freeIds(plan), free_cap: freeCap(plan), paid: plan.price > 0, once: !!plan.once, reset_buy: plan.price > 0 && !plan.count_req && !(plan._team?.shared_pool && plan._team.role !== 'owner') && (await getSetting(env, 'reset_buy_on')) === '1', artifacts: artPaid(plan), cowork: !!plan.cowork || +u.cloud_until > Date.now(), cloud_addon: !plan.cowork && +u.cloud_until > Date.now() ? u.cloud_until : null, agent: !!plan.agent, open: plan._open || null, api_limit: !!plan.api_limit, expires: plan._team ? plan._team.expires : (plan.price > 0 ? u.plan_expires : null), period: u.plan_period, team: plan._team ? { id: plan._team.id, name: plan._team.name, role: plan._team.role, max_seats: plan._team.max_seats, shared_pool: plan._team.shared_pool } : null },
          upsell_year: yearAsk && paidN >= 1 ? { save: Math.round(plan.price * 12 - plan.price_year), price_year: plan.price_year, plan_id: plan.id } : null, // ต่อรายเดือนมาแล้ว 2 ครั้ง: ชวนเปลี่ยนเป็นรายปี
          balance: u.balance, ref_code: u.ref_code, email_verified: !!u.email_verified, totp_on: !!u.totp_on, google: !!u.google_id, line: !!u.line_id, has_password: !!u.has_password,
          updates: unseenUpdates(u), bg: u.bg || null, prefs: cleanPrefs((() => { try { return JSON.parse(u.prefs || '{}'); } catch { return {}; } })()), instructions: u.instructions, webhook_url: u.webhook_url || '', auto_compact: u.auto_compact !== 0, compact_at: compactSet(u), auto_memory: MODES[memMode(u)], digest: !u.digest_off, wallet_overflow: !!u.wallet_overflow, wallet_day_cap: u.wallet_day_cap || null, auto_renew: !!u.auto_renew,
          usage, reset_credits: credits.reduce((a, x) => a + x.n, 0), reset_list: credits, model_credits: mcList.filter(c => c.active).map(({ names, left, amount, used, expires_at, created_at, models: ids, note }) => ({ names, left, amount, used, expires_at, created_at, models: ids, pack: /^แพ็ก /.test(note || '') ? note.slice(5) : null, tokens: packRef.get(String(note).replace(/ \(แถม\)$/, '')) > 0 ? Math.round(left / packRef.get(String(note).replace(/ \(แถม\)$/, '')) * 1e6) : null, tokens_total: packRef.get(String(note).replace(/ \(แถม\)$/, '')) > 0 ? Math.round(amount / packRef.get(String(note).replace(/ \(แถม\)$/, '')) * 1e6) : null })), models: [...models, ...walletList.filter(w => !models.some(x => x.id === w.id)).map(w => ({ ...w, wallet: !mcLeft.has(w.id), locked: !mcLeft.has(w.id) && !(u.balance >= WALLET_MIN) }))].map(({ cost_in, cost_out, cost_cache, ...m }) => mcLeft.has(m.id) ? { ...m, mcredit: Math.round(mcLeft.get(m.id) * 100) / 100, mtokens: cost_in > 0 ? Math.round(mcLeft.get(m.id) / cost_in * 1e6) : null } : m), // มียอดเครดิต: ใช้ได้ทุกโมเดล โมเดลนอกแพลนตัดเงินตามราคาขาย
          subs: plan._subs?.length ? await subsStatus(env, u, plan) : null, // หลายแพลน: ทุกใบพร้อมลิมิตของแต่ละใบ
          promptpay_id: pay.promptpay_id, pay_info: { bank_name: pay.bank_name, bank_account: pay.bank_account, bank_holder: pay.bank_holder },
        });
      }
      if ((r = path.match(/^\/api\/subs\/(\d+)\/(primary|renew)$/)) && M === 'POST') { // หลายแพลน: ตั้งใบหลัก · เปิด/ปิดต่ออายุอัตโนมัติรายใบ
        const sub = await env.DB.prepare("SELECT *, id sid FROM subscriptions WHERE id=? AND user_id=? AND status='active' AND expires_at>?").bind(+r[1], u.id, Date.now()).first().catch(() => null); if (!sub) return err('ไม่พบแพลนใบนี้', 404);
        if (r[2] === 'primary') await mirrorPrimary(env, u.id, sub);
        else await env.DB.prepare('UPDATE subscriptions SET auto_renew=? WHERE id=?').bind((await req.json().catch(() => ({}))).on ? 1 : 0, sub.id).run();
        return json({ ok: true });
      }
      if (path === '/api/chat' && M === 'POST') return await chat(req, env, u, ctx);
      if (path === '/api/first-week' || path === '/api/first-week/conn') return (await import('./firstweek.js')).firstWeekApi(req, env, u, path);
      if (path === '/api/context' && M === 'GET') return await contextApi(req, env, u);
      if (path === '/api/model-stats' && M === 'GET') return await modelStatsApi(env);
      if (path === '/api/estimate' && M === 'GET') return await estimateApi(req, env, u);
      if (path === '/api/signal' && M === 'POST') return await signalApi(req, env, u);
      if (path === '/api/clarify' && M === 'POST') return await clarifyApi(req, env, u);
      if (path === '/api/agent' || path.startsWith('/api/agent/')) return await agentApi(req, env, u, path);
      if (path.startsWith('/api/push/')) return await pushApi(req, env, u, path);
      if ((r = path.match(/^\/api\/roadmap\/(\d+)\/vote$/)) && M === 'POST') { // โหวต/ถอนโหวต 1 คน 1 เสียงต่อข้อ
        await ensureRoadmap(env); if (!await env.DB.prepare('SELECT 1 FROM roadmap WHERE id=?').bind(+r[1]).first()) return err('ไม่พบหัวข้อ', 404);
        const on = (await req.json().catch(() => ({}))).on !== false;
        await env.DB.prepare(on ? 'INSERT OR IGNORE INTO roadmap_votes (item_id,user_id) VALUES (?,?)' : 'DELETE FROM roadmap_votes WHERE item_id=? AND user_id=?').bind(+r[1], u.id).run();
        return json({ ok: true });
      }
      if (path.startsWith('/api/passkey')) { const pr = await passkeyApi(req, env, u, path); if (pr) return pr; }
      if ((path === '/api/chats/trash' || path === '/api/chats/archived') && M === 'GET') { // ถังขยะ (เก็บ 30 วัน แล้วลบถาวร) และแชตที่เก็บถาวร
        const trash = path.endsWith('trash');
        return json((await env.DB.prepare(`SELECT id,title,deleted_at FROM chats WHERE user_id=? AND project_id IS NULL AND title NOT LIKE '◆ %' AND ${trash ? 'deleted_at>?' : 'deleted_at IS NULL AND archived=1 AND ?>=0'} ORDER BY id DESC LIMIT 100`).bind(u.id, trash ? Date.now() - 30 * DAY : 0).all()).results);
      }
      if (path === '/api/chats/search') {
        const q = String(url.searchParams.get('q') || '').trim();
        if (q.length < 2) return json([]);
        // smart=1: ค้นตามความหมาย = ให้โมเดลถูกสุดแตกเป็นคำ/คำพ้องไทย-อังกฤษ แล้วจัดอันดับตามจำนวนคำที่เจอ (ไม่มีโมเดล embedding ในระบบ)
        const terms = url.searchParams.get('smart') === '1' && !await limited(env, 'ssearch:' + u.id, 30, 3600e3) ? await searchTerms(env, u, q) : [q];
        const like = terms.map(x => '%' + x.replace(/[%_]/g, '') + '%');
        const rows = (await env.DB.prepare(`SELECT m.chat_id, c.title, m.role, m.content, m.created_at, (${like.map(() => 'CASE WHEN m.content LIKE ? THEN 1 ELSE 0 END').join('+')}) score
          FROM messages m JOIN chats c ON c.id=m.chat_id
          WHERE c.user_id=? AND c.project_id IS NULL AND c.title NOT LIKE '◆ %' AND c.deleted_at IS NULL AND COALESCE(c.archived,0)=0 AND (${like.map(() => 'm.content LIKE ?').join(' OR ')})
          ORDER BY score DESC, m.id DESC LIMIT 30`).bind(...like, u.id, ...like).all()).results;
        const ql = (terms.find(x => rows[0]?.content.toLowerCase().includes(x.toLowerCase())) || q).toLowerCase();
        return json(rows.map(r => {
          const clean = r.content.replace(/\[\[file:[^\]]+\]\][\s\S]*?\[\[\/file\]\]/g, '').trim();
          const idx = clean.toLowerCase().indexOf(ql);
          const s = Math.max(0, idx - 35), e = Math.min(clean.length, (idx < 0 ? 0 : idx) + q.length + 65);
          return { chat_id: r.chat_id, title: r.title, role: r.role, snippet: (s > 0 ? '…' : '') + clean.slice(s, e) + (e < clean.length ? '…' : '') };
        }));
      }
      if (path === '/api/chats') { // แชตเบื้องหลัง (ชื่อขึ้นต้น ◆) ไม่ใส่ในรายการ: งานของ Dex ดูที่ /dex · งานเบื้องหลังของแชตและ Code ดูจากแชตที่สั่ง (bg.js)
        const pj = url.searchParams.get('project');
        return json((await env.DB.prepare(`SELECT id,title,folder_id,pinned,share_token,instructions,task,created_at,COALESCE(has_code,0) has_code,COALESCE(team_shared,0) team_shared FROM chats WHERE user_id=? AND deleted_at IS NULL AND COALESCE(archived,0)=0 AND title NOT LIKE '◆ %' AND ${pj ? 'project_id=?' : 'project_id IS NULL'} ORDER BY pinned DESC, id DESC LIMIT 100`).bind(...(pj ? [u.id, pj] : [u.id])).all()).results);
      }
      if (path === '/api/work' || path.startsWith('/api/work/')) return await workApi(req, env, u, path) || err('ไม่พบหน้านี้', 404); // กำลังทำ รอคุณ เสร็จแล้ว ของทุกโหมดในรายการเดียว
      if (path === '/api/tasks' || path.startsWith('/api/tasks/')) return await bgApi(req, env, u, path, url, ctx); // งานเบื้องหลังของแชตและ Code
      if (path === '/api/tools' || path.startsWith('/api/tools/')) return await toolsApi(req, env, u, path, M) || err('ไม่พบหน้านี้', 404); // เครื่องมือที่ลูกค้าให้ AI สร้าง
      if (path.startsWith('/api/projects')) return await projects(req, env, u, path, url);
      if (path === '/api/github/repos' && M === 'GET') { // repo ของผู้ใช้ (ล่าสุดก่อน) ให้เลือกแตะเดียวตอนเข้าหน้า Code ครั้งแรก
        if (!u.gh_token) return json([]);
        const list = await gh(await unseal(env, u.gh_token), '/user/repos?sort=pushed&per_page=30&affiliation=owner,collaborator,organization_member', { base: env.GITHUB_API }).catch(() => []);
        return json((Array.isArray(list) ? list : []).map(x => ({ full_name: x.full_name, private: !!x.private, branch: x.default_branch, size: x.size || 0, pushed_at: x.pushed_at, description: x.description || '' })));
      }
      if (path === '/api/github') { // เชื่อม GitHub ด้วย Personal Access Token
        if (M === 'GET') return json({ connected: !!u.gh_token, login: u.gh_login, secret: !!env.SECRET_KEY });
        if (M === 'DELETE') { await env.DB.prepare('UPDATE users SET gh_token=NULL, gh_login=NULL WHERE id=?').bind(u.id).run(); return json({ ok: true }); }
        const token = String((await req.json()).token || '').trim();
        if (!/^(gh[pousr]_|github_pat_)[\w]{20,}$/.test(token)) return err('รูปแบบ token ไม่ถูกต้อง (ขึ้นต้นด้วย github_pat_ หรือ ghp_)');
        const who = await gh(token, '/user', { base: env.GITHUB_API });
        await env.DB.prepare('UPDATE users SET gh_token=?, gh_login=? WHERE id=?').bind(await seal(env, token), who.login, u.id).run();
        return json({ ok: true, login: who.login });
      }
      if ((r = path.match(/^\/api\/chats\/(\d+)\/cost$/)) && M === 'GET') { // ต้นทุนโดยประมาณของแชตนี้ที่ราคาจ่ายตามใช้ (เครดิต/API) จากโทเคนที่บันทึกในแต่ละข้อความ
        if (!await env.DB.prepare('SELECT 1 FROM chats WHERE id=? AND user_id=? AND deleted_at IS NULL').bind(r[1], u.id).first()) return err('ไม่พบแชต', 404);
        const rows = (await env.DB.prepare("SELECT model_id, COUNT(*) n, COALESCE(SUM(tin),0) tin, COALESCE(SUM(tout),0) tout FROM messages WHERE chat_id=? AND role='assistant' GROUP BY model_id").bind(r[1]).all()).results;
        let baht = 0, tin = 0, tout = 0, replies = 0;
        const ids = [...new Set(rows.map(x => x.model_id).filter(Boolean))]; // โมเดลทั้งหมด + ส่วนบวกราคา อ่านครั้งเดียว (เดิมถามทีละแถว)
        const [ms, markup] = await Promise.all([ids.length ? env.DB.prepare(`SELECT * FROM models WHERE id IN (${ids.map(() => '?')})`).bind(...ids).all().then(r => new Map(r.results.map(m => [m.id, m]))) : new Map(), getSetting(env, 'price_markup')]);
        for (const x of rows) {
          tin += x.tin; tout += x.tout; replies += x.n;
          const m = ms.get(x.model_id); if (!m) continue;
          const pr = await priceOf(env, m, false, markup); baht += pr.req > 0 ? pr.req * x.n : (x.tin * pr.in + x.tout * pr.out) / 1e6; // shortcut: ไม่นับ cache hit/write จึงเป็นค่าประมาณสูงกว่าจริงเล็กน้อย
        }
        return json({ replies, tin, tout, baht: Math.round(baht * 10000) / 10000 });
      }
      if ((r = path.match(/^\/api\/chats\/(\d+)\/restore$/)) && M === 'POST') {
        const ch = await env.DB.prepare('UPDATE chats SET deleted_at=NULL, archived=0 WHERE id=? AND user_id=? RETURNING id').bind(r[1], u.id).first();
        return ch ? json({ ok: true }) : err('ไม่พบแชต', 404);
      }
      if ((r = path.match(/^\/api\/chats\/(\d+)\/branch$/)) && M === 'POST') { // แตกกิ่ง: แชตใหม่ที่มีข้อความถึงจุดที่เลือก (ของเดิมไม่ถูกแตะ)
        const c = await env.DB.prepare('SELECT title,project_id,folder_id FROM chats WHERE id=? AND user_id=? AND deleted_at IS NULL').bind(r[1], u.id).first();
        if (!c) return err('ไม่พบแชต', 404);
        const upto = +(await req.json().catch(() => ({}))).message_id || 1e15;
        const n = await env.DB.prepare('INSERT INTO chats (user_id,title,created_at,project_id,folder_id) VALUES (?,?,?,?,?) RETURNING id').bind(u.id, ('↳ ' + c.title).slice(0, 60), Date.now(), c.project_id, c.folder_id).first();
        await env.DB.prepare('INSERT INTO messages (chat_id,role,content,model_id,created_at,thinking,sources,tin,tout,work) SELECT ?1,role,content,model_id,created_at,thinking,sources,tin,tout,work FROM messages WHERE chat_id=?2 AND id<=?3 ORDER BY id').bind(n.id, r[1], upto).run();
        return json({ id: n.id });
      }
      if ((r = path.match(/^\/api\/chats\/(\d+)\/compact$/)) && M === 'POST') { // ผู้ใช้กดย่อแชต: สรุปข้อความเก่าเหลือ 2 ข้อความล่าสุด (ลด context)
        if (!await env.DB.prepare('SELECT 1 FROM chats WHERE id=? AND user_id=? AND deleted_at IS NULL').bind(r[1], u.id).first()) return err('ไม่พบแชต', 404);
        if (await limited(env, 'compact:' + u.id, 10, 3600e3)) return err('ย่อแชตบ่อยเกินไป ลองใหม่ภายหลัง', 429);
        return json({ ok: await compact(env, u, +r[1], true) });
      }
      // แชตที่สมาชิกเปิดให้ทีมอ่าน: เห็นได้เฉพาะคนในทีมเดียวกับ Workspace ตอนที่เปิดอ่าน (ออกจากทีม/เลิกแชร์ Workspace = หายทันที)
      const TEAM_CHAT = `FROM chats c JOIN folders f ON f.id=c.folder_id JOIN users ow ON ow.id=c.user_id WHERE c.team_shared=1 AND c.deleted_at IS NULL AND f.team_id IS NOT NULL AND f.team_id=(SELECT team_id FROM team_members WHERE user_id=?1) AND c.user_id IN (SELECT user_id FROM team_members WHERE team_id=f.team_id)`;
      if ((r = path.match(/^\/api\/folders\/(\d+)\/team-chats$/)) && M === 'GET') return json((await env.DB.prepare(`SELECT c.id,c.title,c.created_at,ow.email owner,(c.user_id=?1) mine ${TEAM_CHAT} AND f.id=?2 ORDER BY c.id DESC LIMIT 100`).bind(u.id, r[1]).all()).results);
      if ((r = path.match(/^\/api\/team-chats\/(\d+)$/)) && M === 'GET') {
        const c = await env.DB.prepare(`SELECT c.id,c.title,c.created_at,ow.email owner,f.name workspace ${TEAM_CHAT} AND c.id=?2`).bind(u.id, r[1]).first();
        if (!c) return err('ไม่พบแชตของทีม หรือเจ้าของเลิกแชร์แล้ว', 404);
        const ms = (await env.DB.prepare('SELECT m.role,m.content,m.sources,md.name model FROM messages m LEFT JOIN models md ON md.id=m.model_id WHERE m.chat_id=? ORDER BY m.id').bind(c.id).all()).results;
        return json({ ...c, messages: ms.map(m => ({ ...m, content: noMem(m.content) })) });
      }
      if ((r = path.match(/^\/api\/chats\/(\d+)\/share$/))) {
        if (!await env.DB.prepare('SELECT 1 FROM chats WHERE id=? AND user_id=? AND deleted_at IS NULL').bind(r[1], u.id).first()) return err('ไม่พบแชต', 404);
        if (M === 'DELETE') { await env.DB.prepare('UPDATE chats SET share_token=NULL WHERE id=?').bind(r[1]).run(); return json({ ok: true }); }
        if (M === 'POST') {
          const row = await env.DB.prepare('UPDATE chats SET share_token=COALESCE(share_token,?) WHERE id=? RETURNING share_token').bind(rand(12), r[1]).first();
          return json({ share_token: row.share_token });
        }
      }
      if (path === '/api/bookmarks') { // คำตอบที่บุ๊กมาร์กไว้ (ล่าสุดก่อน) · ?q= ค้นหา
        const q = (url.searchParams.get('q') || '').trim();
        return json((await env.DB.prepare(`SELECT m.id,m.chat_id,substr(m.content,1,400) content,m.created_at,c.title FROM messages m JOIN chats c ON c.id=m.chat_id WHERE c.user_id=? AND m.starred=1 AND c.deleted_at IS NULL ${q ? 'AND m.content LIKE ?' : ''} ORDER BY m.id DESC LIMIT 100`).bind(...(q ? [u.id, '%' + q + '%'] : [u.id])).all()).results);
      }
      if ((r = path.match(/^\/api\/messages\/(\d+)\/applied$/)) && M === 'POST') { // โหมด Code: จำว่าการแก้ไขของข้อความนี้ใช้กับไฟล์ไหนแล้ว (null = ย้อนกลับแล้ว)
        const b = await req.json().catch(() => ({})), paths = Array.isArray(b.paths) ? [...new Set(b.paths.map(x => String(x).slice(0, 300)))].slice(0, 200) : null;
        const ok = await env.DB.prepare('UPDATE messages SET applied=? WHERE id=? AND role=\'assistant\' AND chat_id IN (SELECT id FROM chats WHERE user_id=?)').bind(paths ? JSON.stringify(paths) : null, +r[1], u.id).run();
        return ok.meta.changes ? json({ ok: true }) : err('ไม่พบข้อความ', 404);
      }
      if ((r = path.match(/^\/api\/messages\/(\d+)\/steps$/)) && M === 'GET') { // รายละเอียดของขั้นตอนที่ AI ทำในคำตอบนี้ (คำสั่งและผล) · เจ้าของแชตเท่านั้น
        const row = await env.DB.prepare('SELECT m.work_log FROM messages m JOIN chats c ON c.id=m.chat_id WHERE m.id=? AND c.user_id=? AND c.deleted_at IS NULL').bind(+r[1], u.id).first();
        return row ? new Response(logOut(row.work_log), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store' } }) : err('ไม่พบข้อความ', 404);
      }
      if ((r = path.match(/^\/api\/messages\/(\d+)\/star$/)) && M === 'POST') {
        const b = await req.json().catch(() => ({})), ok = await env.DB.prepare('UPDATE messages SET starred=? WHERE id=? AND chat_id IN (SELECT id FROM chats WHERE user_id=?)').bind(b.on ? 1 : 0, +r[1], u.id).run();
        return ok.meta.changes ? json({ ok: true }) : err('ไม่พบข้อความ', 404);
      }
      if ((r = path.match(/^\/api\/chats\/(\d+)$/))) {
        const own = await env.DB.prepare('SELECT deleted_at FROM chats WHERE id=? AND user_id=?').bind(r[1], u.id).first();
        if (!own || (own.deleted_at && M !== 'DELETE')) return err('ไม่พบแชต', 404);
        if (M === 'DELETE') { // ลบครั้งแรก = ย้ายเข้าถังขยะ (กู้คืนได้ 30 วัน) · ลบซ้ำหรือสั่ง permanent=1 = ลบถาวร
          const forever = !!own.deleted_at || url.searchParams.get('permanent') === '1'; await dropTasks(env, u.id, { chat: +r[1] }, forever); // งานเบื้องหลังของแชตนี้หยุดด้วย
          if (forever) await env.DB.batch([env.DB.prepare('DELETE FROM messages WHERE chat_id=?').bind(r[1]), env.DB.prepare('DELETE FROM chats WHERE id=?').bind(r[1])]);
          else await env.DB.prepare('UPDATE chats SET deleted_at=?, share_token=NULL WHERE id=?').bind(Date.now(), r[1]).run();
          return json({ ok: true });
        }
        if (M === 'PUT') { // เปลี่ยนชื่อ / ย้ายโฟลเดอร์
          const b = await req.json();
          if ('title' in b) { const title = String(b.title || '').trim().slice(0, 80); if (!title) return err('ชื่อว่าง'); await env.DB.prepare('UPDATE chats SET title=? WHERE id=?').bind(title, r[1]).run(); }
          if ('pinned' in b) await env.DB.prepare('UPDATE chats SET pinned=? WHERE id=?').bind(b.pinned ? 1 : 0, r[1]).run();
          if ('archived' in b) await env.DB.prepare('UPDATE chats SET archived=? WHERE id=?').bind(b.archived ? 1 : 0, r[1]).run();
          if ('instructions' in b) await env.DB.prepare('UPDATE chats SET instructions=? WHERE id=?').bind(String(b.instructions || '').trim().slice(0, 2000) || null, r[1]).run(); // คำสั่งเฉพาะแชตนี้
          if ('folder_id' in b) {
            if (b.folder_id && !await env.DB.prepare('SELECT 1 FROM folders WHERE id=? AND (user_id=?2 OR (team_id IS NOT NULL AND team_id=(SELECT team_id FROM team_members WHERE user_id=?2)))').bind(b.folder_id, u.id).first()) return err('ไม่พบโฟลเดอร์', 404);
            await env.DB.prepare('UPDATE chats SET folder_id=?, team_shared=NULL WHERE id=?').bind(b.folder_id || null, r[1]).run(); // ย้าย Workspace = เลิกให้ทีมเห็น (ต้องเปิดใหม่เอง)
          }
          if ('team_shared' in b) { // ให้ทีมอ่านแชตนี้ได้ · เฉพาะแชตที่อยู่ใน Workspace ที่แชร์กับทีมของตัวเอง
            if (b.team_shared && !await env.DB.prepare('SELECT 1 FROM chats c JOIN folders f ON f.id=c.folder_id WHERE c.id=?1 AND f.team_id IS NOT NULL AND f.team_id=(SELECT team_id FROM team_members WHERE user_id=?2)').bind(r[1], u.id).first()) return err('ย้ายแชตเข้า Workspace ที่แชร์กับทีมก่อน');
            await env.DB.prepare('UPDATE chats SET team_shared=? WHERE id=?').bind(b.team_shared ? 1 : null, r[1]).run();
          }
          return json({ ok: true });
        }
        await ensureFb(env);
        const [ms, ch] = await env.DB.batch([env.DB.prepare('SELECT m.id,m.role,m.content,m.thinking,m.sources,m.work,m.tin,m.tout,m.tcr,m.tctx,m.starred,m.applied,md.name model,(SELECT vote FROM feedback f WHERE f.message_id=m.id AND f.user_id=?2) vote FROM messages m LEFT JOIN models md ON md.id=m.model_id WHERE m.chat_id=?1 ORDER BY m.id').bind(r[1], u.id), env.DB.prepare('SELECT summary_upto n FROM chats WHERE id=?').bind(r[1])]);
        const upto = ch.results[0]?.n || 0, last = upto && ms.results.findLast(x => x.id <= upto); if (last) last.sum = 1; // sum = ถึงข้อความนี้ถูกสรุปไว้แล้ว (เส้นบอกในแชต)
        return json(ms.results);
      }
      if ((r = path.match(/^\/api\/shared\/([0-9a-f]{16})\/([0-3])$/)) && env.SLIPS) { // ไฟล์ที่แชร์มาจากแอปอื่น: ส่งครั้งเดียวแล้วลบ
        const k = `share/${r[1]}/${r[2]}`, o = await env.SLIPS.get(k); if (!o) return err('ไฟล์หมดอายุแล้ว', 404);
        ctx.waitUntil(env.SLIPS.delete(k));
        // ไฟล์มาจากใครก็ได้ (ไม่ต้องล็อกอิน): ห้ามให้เบราว์เซอร์แสดง/รันบนโดเมนเรา · ส่งเป็นไฟล์ดาวน์โหลดเสมอ ชนิดจริงแยกไว้ใน x-type ให้หน้าแชตใช้
        const ty = String(o.httpMetadata?.contentType || '').split(';')[0].trim().toLowerCase();
        return new Response(o.body, { headers: { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment', 'content-security-policy': "default-src 'none'; sandbox", 'x-type': /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(ty) ? ty : 'application/octet-stream', 'x-name': encodeURIComponent(o.customMetadata?.name || 'file'), 'cache-control': 'no-store' } });
      }
      if (path === '/api/pay' && M === 'POST') return await pay(req, env, u);
      if ((r = path.match(/^\/api\/pay\/(\d+)\/review$/)) && M === 'POST') { // สลิปถูกปฏิเสธ: ลูกค้าขอให้แอดมินตรวจเอง (ครั้งเดียวต่อรายการ)
        const p = await env.DB.prepare("UPDATE payments SET review=1 WHERE id=? AND user_id=? AND status='rejected' AND review IS NULL RETURNING id,amount").bind(+r[1], u.id).first();
        if (!p) return err('ส่งคำขอไปแล้ว หรือรายการนี้ขอตรวจไม่ได้', 409);
        await notify(env, `🔎 ${u.email} ขอให้ตรวจสลิป #${p.id} (฿${p.amount}) ที่ถูกปฏิเสธ · หลังบ้าน → ชำระเงิน`);
        return json({ ok: true });
      }
      if (path === '/api/pay') { const rows = (await env.DB.prepare('SELECT p.id,p.plan_id,p.amount,p.status,p.created_at,p.kind,p.period,p.discount,p.review,p.seats,pl.name plan_name FROM payments p LEFT JOIN plans pl ON pl.id=p.plan_id WHERE user_id=? ORDER BY p.id DESC LIMIT 20').bind(u.id).all()).results; const pn = await import('./packs.js').then(P => P.packNames(env, [...new Set(rows.filter(p => p.kind === 'pack').map(p => p.plan_id))])); for (const p of rows) if (p.kind === 'pack') p.plan_name = 'แพ็ก ' + (pn.get(p.plan_id) || ''); const md = rows.filter(p => p.kind === 'media'); if (md.length) { const mn = await import('./studio.js').then(S => S.mediaPlanNames(env, [...new Set(md.map(p => p.plan_id))])); for (const p of md) p.plan_name = (mn.get(p.plan_id) || 'Video') + (p.seats > 1 ? ' ×' + p.seats : ''); } return json(rows); }

      if (path === '/api/admin-gate') return STAFF.includes(u.role) ? await adminGate(req, env, u) : err('forbidden', 403);
      if (path.startsWith('/api/admin/')) {
        if (!staffMay(u.role, M, path)) return err(STAFF.includes(u.role) ? 'สิทธิ์ของคุณทำรายการนี้ไม่ได้ (ติดต่อแอดมินหลัก)' : 'forbidden', 403);
        const gb = await gateBlock(env, u); if (gb) return gb;
        if (path.startsWith('/api/admin/abuse')) return await abuseApi(req, env, u, path, M);
        if (path.startsWith('/api/admin/sites')) { const r2 = await sitesAdmin(req, env, path, M); if (r2) return r2; }
        if (path.startsWith('/api/admin/artifacts')) { const r2 = await artAdmin(req, env, path, M); if (r2) return r2; } // ดูแล Artifact ที่แชร์ (รายงาน/แกลเลอรี)
        return await admin(req, env, path, url, u); // ต้องผ่านรหัสผ่านชั้นที่สองก่อน
      }
      return err('not found', 404);
    } catch (e) {
      if (e.user) return err(e.message, e.status);
      if (e instanceof SyntaxError && /JSON/.test(e.message)) return err('คำขอไม่ถูกต้อง (ต้องเป็น JSON)', 400); // body ว่าง/พัง = ความผิดของผู้เรียก ไม่ใช่ 500
      noteCrash(env, ctx, path, e);
      return err('เซิร์ฟเวอร์ผิดพลาด', 500);
    }
}
export { ChatRun } from './jobs.js';
export { AgentBox } from './cloud.js';
export { SearchIndex } from './searchindex.js';
export { ScratchDb } from './trysql.js';

// คำค้นที่ใกล้เคียง (ไทย + อังกฤษ) จากโมเดลถูกสุด · ล้ม/ช้า = ใช้คำเดิม
async function searchTerms(env, u, q) {
  const m = (await env.DB.prepare("SELECT * FROM models WHERE active=1 AND provider NOT IN ('image','embedding') ORDER BY cost_in+cost_out").all()).results.find(x => env[x.key_name]);
  if (!m) return [q];
  let out = '', usage = null;
  try { for await (const e of callModel(env, m, [{ role: 'user', content: q.slice(0, 200) }], { effort: null, maxTokens: 80, signal: AbortSignal.timeout(6000), system: 'List up to 7 short keywords or phrases (Thai and English, synonyms and related terms) that would appear in past chat messages about this topic. Comma-separated, nothing else.' })) { if (e.back) out = ''; if (e.t) out += e.t; if (e.usage) usage = e.usage; } } catch { return [q]; }
  if (usage) await logUsage(env, u.id, m, usage, { units: false, src: 'system' });
  return [...new Set([q, ...out.split(/[,\n]/).map(x => x.replace(/^[\s\d.)\-*"']+|["']+$/g, '').trim()).filter(x => x.length >= 2 && x.length <= 40)])].slice(0, 8);
}


// สิทธิ์หลังบ้าน: admin = ทุกอย่าง · support = ดูแลลูกค้า (ชำระเงิน, ติดต่อ, รายงาน, ดูผู้ใช้) · viewer = ดูอย่างเดียว ไม่ดาวน์โหลดข้อมูลดิบ
export const STAFF = ['admin', 'support', 'viewer'];
export function staffMay(role, M, path) {
  if (role === 'admin') return true;
  if (!STAFF.includes(role) || /^\/api\/admin\/(export|backups|audit|prompts)/.test(path)) return false;
  if (M === 'GET') return role === 'viewer' || /^\/api\/admin\/(stats|payments|slip|tickets|users|quality|reports|fraud|churn|first-week|try)/.test(path);
  return role === 'support' && (/^\/api\/admin\/payments\/\d+\/(approve|reject)$/.test(path) || /^\/api\/admin\/tickets\/\d+$/.test(path) || /^\/api\/admin\/reports\/\d+$/.test(path));
}
