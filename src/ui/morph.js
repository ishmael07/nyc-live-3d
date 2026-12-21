// Updates a card in place: only changed text and attributes are touched, so scrolling, focus, open notes and presses survive the once-a-second refresh.
const tpl = document.createElement('template');
export function morph(node, html) { tpl.innerHTML = html; walk(node, tpl.content); }
function walk(a, b) {
  let x = a.firstChild, y = b.firstChild;
  while (y) {
    const nx = x && x.nextSibling, ny = y.nextSibling;
    if (!x) a.appendChild(y);
    else if (x.nodeName !== y.nodeName || (x.nodeType === 1 && x.dataset?.go !== y.dataset?.go && x.tagName !== 'BUTTON')) a.replaceChild(y, x);
    else if (x.nodeType !== 1) { if (x.data !== y.data) x.data = y.data; }
    else {
      for (const t of y.attributes) if (x.getAttribute(t.name) !== t.value) x.setAttribute(t.name, t.value);
      for (const t of [...x.attributes]) if (!y.hasAttribute(t.name) && !(t.name === 'open' && x.tagName === 'DETAILS')) x.removeAttribute(t.name);
      walk(x, y);
    }
    x = nx; y = ny;
  }
  while (x) { const n = x.nextSibling; x.remove(); x = n; }
}
