import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// app.js loads on every page as a classic script, so a top-level name it declares must not be declared again
// by the page scripts loaded next to it (a clash stops the second script with "Identifier has already been declared")
const top = f => new Set([...readFileSync(new URL('../public/' + f, import.meta.url), 'utf8').matchAll(/^(?:async\s+)?(?:const|let|class|function\*?)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]));
test('page scripts do not redeclare a top-level name from app.js', () => {
  const app = top('app.js');
  for (const f of ['chat.js', 'code.js', 'canvas.js', 'tasks.js', 'memory.js', 'mytools.js', 'cowork.js', 'quiz.js', 'slides.js', 'workpanel.js', 'admin.js', 'dexaccts.js']) {
    const dup = [...top(f)].filter(n => app.has(n));
    assert.deepEqual(dup, [], f + ' redeclares ' + dup.join(', '));
  }
});
// Chat, Code and Harness live in one tab: whichever loads later silently replaces a function of the same name
// (a file card in Chat used to call the Code page's openFile and did nothing)
test('chat, code, canvas, harness and background task scripts do not share a top-level name', () => {
  const seen = new Map();
  for (const f of ['chat.js', 'code.js', 'canvas.js', 'tasks.js', 'memory.js', 'mytools.js', 'cowork.js', 'quiz.js', 'slides.js', 'workpanel.js']) for (const n of top(f)) {
    assert.ok(!seen.has(n), `${n} is declared in ${seen.get(n)} and ${f}`);
    seen.set(n, f);
  }
});
