// Baan Bakery demo API: a small keyed shop API that Kyber's demo Dex connects to.
// The key itself is never in this repo, only its SHA-256.
const KEY_SHA = 'a4698e1ad7289af168b3bfcc960def563b93cc0307b62499d04576805654569e';

const PRODUCTS = [
  { id: 'p1', name: 'Pandan chiffon cake', category: 'cake', price: 180, stock: 12, description: 'Soft chiffon with fresh pandan leaf juice.' },
  { id: 'p2', name: 'Thai tea croissant', category: 'pastry', price: 75, stock: 30, description: 'Butter croissant filled with Thai tea custard.' },
  { id: 'p3', name: 'Coconut custard tart', category: 'pastry', price: 55, stock: 24, description: 'Young coconut custard in a crisp shell.' },
  { id: 'p4', name: 'Mango sticky rice roll', category: 'dessert', price: 95, stock: 15, description: 'Nam dok mai mango with coconut sticky rice.' },
  { id: 'p5', name: 'Sourdough loaf', category: 'bread', price: 140, stock: 8, description: '48-hour fermented country loaf.' },
  { id: 'p6', name: 'Butter sugar toast', category: 'bread', price: 45, stock: 40, description: 'Thick toast with butter and condensed milk.' },
  { id: 'p7', name: 'Chocolate banana cake', category: 'cake', price: 220, stock: 6, description: 'Hom thong banana cake with dark chocolate.' },
  { id: 'p8', name: 'Salted egg lava bun', category: 'pastry', price: 35, stock: 50, description: 'Steamed bun with molten salted egg yolk.' },
];

const json = (data, status = 200) => new Response(JSON.stringify(data, null, 2), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

async function authed(req) {
  const m = /^Bearer\s+(\S+)$/i.exec(req.headers.get('authorization') || '');
  return !!m && await sha(m[1]) === KEY_SHA;
}

const PRODUCT = { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, category: { type: 'string', enum: ['cake', 'pastry', 'dessert', 'bread'] }, price: { type: 'number', description: 'THB' }, stock: { type: 'integer' }, description: { type: 'string' } } };
const ORDER = { type: 'object', properties: { id: { type: 'string' }, status: { type: 'string', enum: ['received', 'baking', 'ready', 'picked_up'] }, customer_name: { type: 'string' }, phone: { type: 'string' }, pickup_time: { type: 'string' }, total: { type: 'number', description: 'THB' }, created_at: { type: 'string' }, items: { type: 'array', items: { type: 'object', properties: { product_id: { type: 'string' }, name: { type: 'string' }, qty: { type: 'integer' }, price: { type: 'number' } } } } } };
const ok = (description, schema) => ({ description, content: { 'application/json': { schema } } });
const SPEC = {
  openapi: '3.0.3',
  info: { title: 'Baan Bakery API', version: '1.0.0', description: 'Products and pickup orders for Baan Bakery.' },
  servers: [{ url: 'https://bakery-api.panderx.xyz/v1' }],
  components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } },
  security: [{ bearer: [] }],
  paths: {
    '/products': { get: { operationId: 'listProducts', summary: 'List products', parameters: [{ name: 'category', in: 'query', schema: { type: 'string', enum: ['cake', 'pastry', 'dessert', 'bread'] } }], responses: { 200: ok('Products', { type: 'object', properties: { products: { type: 'array', items: PRODUCT } } }) } } },
    '/products/{id}': { get: { operationId: 'getProduct', summary: 'Get one product', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: ok('Product', { type: 'object', properties: { product: PRODUCT } }) } } },
    '/orders': { post: { operationId: 'createOrder', summary: 'Place a pickup order', requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['customer_name', 'items'], properties: { customer_name: { type: 'string', maxLength: 80 }, phone: { type: 'string', maxLength: 20 }, pickup_time: { type: 'string', maxLength: 40 }, items: { type: 'array', maxItems: 20, items: { type: 'object', required: ['product_id', 'qty'], properties: { product_id: { type: 'string' }, qty: { type: 'integer', minimum: 1, maximum: 20 } } } } } } } } }, responses: { 201: ok('Order', { type: 'object', properties: { order: ORDER } }) } } },
    '/orders/{id}': { get: { operationId: 'getOrder', summary: 'Get an order', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: ok('Order', { type: 'object', properties: { order: ORDER } }) } } },
  },
};

const DOCS = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Baan Bakery API</title>
<style>body{font:16px/1.6 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 16px;color:#222}code,pre{background:#f4f1ec;border-radius:6px}pre{padding:12px;overflow:auto}code{padding:1px 5px}h2{margin-top:32px}</style>
<h1>Baan Bakery API</h1>
<p>Read our menu and take pickup orders. Prices are numbers in THB; there is no currency field. Base URL: <code>https://bakery-api.panderx.xyz/v1</code>. OpenAPI: <a href="/openapi.json">/openapi.json</a></p>
<h2>Authentication</h2><p>Send your secret key in every request: <code>Authorization: Bearer bk_live_…</code>. Never put the key in browser code.</p>
<h2>GET /products</h2><p>List products. Optional query <code>category</code>: cake, pastry, dessert, bread.</p>
<pre>{"products":[{"id":"p1","name":"Pandan chiffon cake","category":"cake","price":180,"stock":12,"description":"…"}]}</pre>
<h2>GET /products/{id}</h2><p>One product.</p>
<h2>POST /orders</h2><p>Place a pickup order. Prices are in THB.</p>
<pre>{"customer_name":"Nok","phone":"0812345678","pickup_time":"Sat 10:00","items":[{"product_id":"p2","qty":2}]}</pre>
<p>Returns <code>201</code> with <code>{"order":{"id":"BB-1042","status":"received","total":150,…}}</code>.</p>
<h2>GET /orders/{id}</h2><p>Order status: received, baking, ready, picked_up.</p>`;

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname.replace(/\/+$/, '') || '/';
    if (p === '/' || p === '/docs') return new Response(DOCS, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    if (p === '/openapi.json') return json(SPEC);
    if (!p.startsWith('/v1/')) return json({ error: 'not_found' }, 404);
    if (!await authed(req)) return json({ error: 'unauthorized', message: 'Send Authorization: Bearer <your key>.' }, 401);
    const r = p.slice(3);
    if (req.method === 'GET' && r === '/products') {
      const c = url.searchParams.get('category');
      return json({ products: c ? PRODUCTS.filter(x => x.category === c) : PRODUCTS });
    }
    let m = /^\/products\/([\w-]{1,20})$/.exec(r);
    if (req.method === 'GET' && m) { const x = PRODUCTS.find(y => y.id === m[1]); return x ? json({ product: x }) : json({ error: 'not_found' }, 404); }
    if (req.method === 'POST' && r === '/orders') {
      let b; try { b = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
      const name = String(b?.customer_name || '').trim().slice(0, 80);
      const items = Array.isArray(b?.items) ? b.items.slice(0, 20) : [];
      if (!name || !items.length) return json({ error: 'invalid', message: 'customer_name and items are required.' }, 400);
      const lines = [];
      for (const it of items) {
        const x = PRODUCTS.find(y => y.id === it?.product_id), q = Math.floor(Number(it?.qty));
        if (!x || !(q >= 1 && q <= 20)) return json({ error: 'invalid', message: `Unknown product or bad qty: ${String(it?.product_id).slice(0, 20)}` }, 400);
        lines.push({ product_id: x.id, name: x.name, qty: q, price: x.price });
      }
      const order = { id: 'BB-' + (1000 + Math.floor(Math.random() * 9000)), status: 'received', customer_name: name, phone: String(b.phone || '').slice(0, 20), pickup_time: String(b.pickup_time || '').slice(0, 40), items: lines, total: lines.reduce((s, l) => s + l.qty * l.price, 0), created_at: new Date().toISOString() };
      await env.ORDERS.put(order.id, JSON.stringify(order), { expirationTtl: 30 * 86400 });
      return json({ order }, 201);
    }
    m = /^\/orders\/(BB-\d{4})$/.exec(r);
    if (req.method === 'GET' && m) { const o = await env.ORDERS.get(m[1]); return o ? json({ order: JSON.parse(o) }) : json({ error: 'not_found' }, 404); }
    return json({ error: 'not_found' }, 404);
  },
};
