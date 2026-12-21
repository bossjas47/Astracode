import test from 'node:test';
import assert from 'node:assert/strict';
import { compileSpec } from '../src/dexopenapi.js';

const base = paths => ({ openapi: '3.0.3', info: { title: 'Shop', version: '1' }, servers: [{ url: 'https://shop.example.org/v1' }], paths });

test('operations keep a short shape of their JSON response for the Dex', async () => {
  const item = { type: 'object', properties: { id: { type: 'string' }, price: { type: 'number' }, kind: { type: 'string', enum: ['a', 'b'] } } };
  const r = await compileSpec(base({
    '/items': { get: { operationId: 'list', responses: { 200: { description: 'ok', content: { 'application/json': { schema: { type: 'object', properties: { items: { type: 'array', items: item } } } } } } } } },
    '/raw': { get: { operationId: 'raw', responses: { 200: { description: 'text only' } } } },
    '/odd': { get: { operationId: 'odd', responses: { 200: { description: 'x', content: { 'application/json': { schema: { oneOf: [item] } } } } } } },
  }));
  const ops = Object.fromEntries(r.manifest.operations.map(o => [o.id, o]));
  assert.deepEqual(ops.list.returns, { items: [{ id: 'string', price: 'number', kind: 'a|b' }] });
  assert.equal(ops.raw.returns, null);
  assert.equal(ops.odd.returns, null); // unsupported response schema does not drop the operation
});
