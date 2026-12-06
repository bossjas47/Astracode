import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// app.js loads on every page as a classic script, so a top-level name it declares must not be declared again
// by the page scripts loaded next to it (a clash stops the second script with "Identifier has already been declared")
const top = f => new Set([...readFileSync(new URL('../public/' + f, import.meta.url), 'utf8').matchAll(/^(?:async\s+)?(?:const|let|class|function\*?)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]));
test('page scripts do not redeclare a top-level name from app.js', () => {
  const app = top('app.js');
  for (const f of ['chat.js', 'code.js', 'cowork.js', 'admin.js']) {
    const dup = [...top(f)].filter(n => app.has(n));
    assert.deepEqual(dup, [], f + ' redeclares ' + dup.join(', '));
  }
});
