// Finds code that a // comment has swallowed. This project writes long lines; whoever puts a comment in the middle of one switches off all that follows, and nothing complains.
/** Every // comment of a source: [place, text]. Knows strings, patterns and templates, so that an address is not taken for one. */
export function comments(src) {
  const out = [], n = src.length, stack = []; let i = 0, last = '';
  /* a slash after such a word begins a pattern, after a name or a bracket it divides */ const word = () => /(?:^|[^\w$.])(?:return|typeof|case|in|of|delete|void|throw|new|else|do)$/.test(src.slice(Math.max(0, i - 12), i).trimEnd());
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { let e = src.indexOf('\n', i); if (e < 0) e = n; out.push([i, src.slice(i + 2, e)]); i = e; continue; }
    if (c === '/' && d === '*') { i = src.indexOf('*/', i + 2) + 2; continue; }
    if (c === "'" || c === '"') { let j = i + 1; while (src[j] !== c) j += src[j] === '\\' ? 2 : 1; i = j + 1; last = 'x'; continue; }
    if (c === '`' || (c === '}' && stack.at(-1) === 't')) { if (c === '}') stack.pop(); let j = i + 1; for (;;) { if (src[j] === '\\') j += 2; else if (src[j] === '`') { i = j + 1; last = 'x'; break; } else if (src[j] === '$' && src[j + 1] === '{') { stack.push('t'); i = j + 2; last = '{'; break; } else { if (src[j] === '/' && src[j + 1] === '/' && src[j - 1] !== ':') { let e = src.slice(j).search(/\n|`/); e = e < 0 ? n : j + e; out.push([j, src.slice(j + 2, e)]); j = e; } else j++; } } continue; } // a program for the graphics card has comments of its own
    if (c === '{') stack.push('b'); else if (c === '}') stack.pop();
    if (c === '/' && (!/[\w$)\]x]/.test(last) || word())) { let j = i + 1, cls = false; while (src[j] !== '/' || cls) { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; j++; } i = j + 1; last = 'x'; continue; }
    if (!/\s/.test(c)) last = c; i++;
  } return out;
}
/** What looks like code: a call or an end with ; or }, a declaration after a ; */
const CODE = /[\w)\]]\([^()]*(?:\([^()]*\)[^()]*)*\)\s*;|[^\s:]\s*[;{}]\s*$|;\s*(?:const|let|if|for|return|float|vec[234]|gl_)\b|=>\s*\{/;
/** The lines on which a comment that follows code goes on with more code: that code never runs. */
export function swallowed(src) { return comments(src).filter(([at, t]) => src.slice(src.lastIndexOf('\n', at) + 1, at).trim() && CODE.test(t)).map(([at, t]) => `line ${src.slice(0, at).split('\n').length}: ${t.trim().slice(-90)}`); }
