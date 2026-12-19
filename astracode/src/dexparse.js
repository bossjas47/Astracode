function requireValid(ok) {
  if (!ok) throw new Error('Invalid document');
}

function decode(s) {
  return s.replace(/&(?:amp;|apos;|quot;|lt;|gt;|#(?:x[\da-fA-F]+|\d+);)?/g, entity => {
    requireValid(entity !== '&');
    if (entity[1] !== '#') return ({ amp: '&', apos: "'", quot: '"', lt: '<', gt: '>' })[entity.slice(1, -1)];
    const n = Number(entity.slice(2, -1).replace(/^x/, '0x'));
    requireValid([9,10,13].includes(n) || n >= 32 && (n < 0xd800 || n > 0xdfff && n < 0xfffe || n >= 65536));
    return String.fromCodePoint(n);
  });
}

// Only build a tree after bounding the decoded input. Never expand custom entities.
export function xml(s) {
  requireValid(!/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/.test(s));
  let i = 0, root;
  const stack = [];
  function take(re) {
    re.lastIndex = i;
    const match = re.exec(s);
    requireValid(match);
    i = re.lastIndex;
    return match[0];
  }
  function until(end, skip) {
    const j = s.indexOf(end, i + skip);
    requireValid(j >= 0);
    const value = s.slice(i + skip, j);
    i = j + end.length;
    return value;
  }
  const name = () => take(/[a-zA-Z_][\w.-]*(?::[a-zA-Z_][\w.-]*)?/y);
  const spaces = () => take(/[ \t\r\n]*/y);
  while (i < s.length) {
    const parent = stack.at(-1);
    if (s.startsWith('<!--', i)) {
      const comment = until('-->', 4);
      requireValid(!comment.includes('--') && !comment.endsWith('-'));
    } else if (s.startsWith('<?', i)) {
      const start = i, pi = until('?>', 2);
      requireValid(/^[a-zA-Z_][\w.-]*(?:\s|$)/.test(pi));
      if (/^xml(?:\s|$)/i.test(pi)) requireValid(!start && /^xml\s+version\s*=\s*(['"])1\.[01]\1(?:\s+encoding\s*=\s*(['"])UTF-8\2)?(?:\s+standalone\s*=\s*(['"])(?:yes|no)\3)?\s*$/i.test(pi));
    } else if (s.startsWith('<![CDATA[', i)) {
      requireValid(parent);
      parent.text += until(']]>', 9);
    } else if (s.startsWith('</', i)) {
      i += 2;
      requireValid(parent && parent.tag === name());
      spaces();
      requireValid(s[i++] === '>');
      stack.pop();
    } else if (s[i] === '<') {
      i++;
      const tag = name(), attrs = Object.create(null);
      const node = { tag, name: tag.split(':').pop(), attrs, children: [], text: '' };
      requireValid(stack.length < 32 && (parent || !root));
      if (parent) parent.children.push(node);
      else root = node;
      while (spaces() && s[i] !== '/' && s[i] !== '>') {
        const key = name();
        requireValid(!(key in attrs));
        spaces();
        requireValid(s[i++] === '=');
        spaces();
        attrs[key] = decode(take(/"[^"<]*"|'[^'<]*'/y).slice(1, -1));
      }
      if (s[i] === '/') i++;
      else stack.push(node);
      requireValid(s[i++] === '>');
    } else {
      const raw = take(/[^<]+/y);
      requireValid(!raw.includes(']]>'));
      if (parent) parent.text += decode(raw);
      else requireValid(!raw.trim());
    }
  }
  requireValid(root && !stack.length);
  return root;
}

export async function selected(html, selector, Rewriter = globalThis.HTMLRewriter) {
  requireValid(typeof selector === 'string' && /^(?:[.#][a-zA-Z_]|[a-zA-Z])[\w-]{0,99}$/.test(selector));
  let matches = 0, hidden = 0, active = false, value = '';
  const rewriter = new Rewriter().on('script, style', {
    element(e) { hidden++; e.onEndTag(() => hidden--); }
  }).on(selector, {
    element(e) {
      if (hidden || ['script','style'].includes(e.tagName)) return;
      requireValid(++matches === 1);
      active = true;
      e.onEndTag(() => { active = false; });
    },
    text(chunk) { if (active && !hidden) value += chunk.text; }
  });
  await rewriter.transform(new Response(html)).text();
  requireValid(matches === 1);
  return value.replace(/&(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-fA-F]+);/g, x => x === '&nbsp;' ? ' ' : decode(x))
    .normalize('NFC').replace(/\s+/gu, ' ').trim();
}
