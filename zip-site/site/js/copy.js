// All prose on the site lives in content/copy.md. This file reads it.
//
// copy.md is a list of blocks. A block starts with a line  ## some.key  and runs until the next such line.
// Inside a block you can write:  paragraphs (separated by a blank line),  - bullet lists,  **bold**,  *italic*,
// [link text](https://example.com)  or  [link text](#/math)  for pages on this site,
// $inline maths$ and $$display maths$$ in LaTeX, and \$ for a literal dollar sign.
import { esc } from './ui.js';

const blocks = new Map();
export const hasCopy = (key) => blocks.has(key);

export function parseCopy(text) {
  const out = new Map();
  let key = null, buf = [];
  const flush = () => { if (key !== null) out.set(key, buf.join('\n').trim()); };
  for (const line of text.replace(/<!--[\s\S]*?-->/g, '').split('\n')) {
    const m = line.match(/^##\s+(\S+)\s*$/);
    if (m) { flush(); key = m[1]; buf = []; } else if (key !== null) buf.push(line);
  }
  flush();
  return out;
}

export async function loadCopy() {
  const res = await fetch(new URL('../content/copy.md', import.meta.url));
  if (!res.ok) throw new Error('Could not load content/copy.md (' + res.status + ')');
  for (const [k, v] of parseCopy(await res.text())) blocks.set(k, v);
}

// Markdown-lite to HTML. Maths is lifted out first so that * and _ inside LaTeX are never treated as formatting.
export function md(src) {
  const maths = [];
  const hold = (t, display) => { maths.push({ t: t.trim(), display }); return `\u0000${maths.length - 1}\u0000`; };
  let s = src.replace(/\\\$/g, '\u0001');
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => `\n\n${hold(t, true)}\n\n`);
  s = s.replace(/\$([^$\n]+?)\$/g, (_, t) => hold(t, false));
  s = esc(s);
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => `<a href="${u}"${/^https?:/.test(u) ? ' rel="noopener"' : ''}>${t}</a>`);
  const html = s.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean).map((b) => {
    if (/^\u0000\d+\u0000$/.test(b)) { const m = maths[+b.replace(/\u0000/g, '')]; if (m.display) return `<div class="eq"><div class="tex" data-display="1" data-tex="${esc(m.t)}"></div></div>`; }
    const lines = b.split('\n');
    if (lines.every((l) => /^[-*]\s+/.test(l.trim()) || /^\d+\.\s+/.test(l.trim()))) {
      const ordered = /^\d+\./.test(lines[0].trim());
      return `<${ordered ? 'ol' : 'ul'}>${lines.map((l) => `<li>${l.trim().replace(/^([-*]|\d+\.)\s+/, '')}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`;
    }
    return `<p>${lines.join(' ')}</p>`;
  }).join('\n');
  return html.replace(/\u0000(\d+)\u0000/g, (_, i) => `<span class="tex" data-tex="${esc(maths[+i].t)}"></span>`).replace(/\u0001/g, '$');
}

// C(key): block HTML.  CT(key): the same without the wrapping <p>, for headings, labels and button text.
export function C(key) {
  if (!blocks.has(key)) { console.warn('missing copy key: ' + key); return `<p class="missing">[missing text: ${esc(key)}]</p>`; }
  return md(blocks.get(key));
}
export function CT(key) {
  if (!blocks.has(key)) { console.warn('missing copy key: ' + key); return `<span class="missing">[missing text: ${esc(key)}]</span>`; }
  return md(blocks.get(key)).replace(/^<p>([\s\S]*)<\/p>$/, '$1');
}

// A formula block with an optional plain-language helper box beside it: copy keys  key  and  key.help
export function row(key) {
  const help = hasCopy(key + '.help');
  return `<div class="eqrow${help ? ' has-help' : ''}"><div class="eqmain">${C(key)}</div>${help ? `<aside class="helper">${C(key + '.help')}</aside>` : ''}</div>`;
}

// fill('{n}% done', { n: 5 }) -> '5% done'
export const fill = (str, vars) => str.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
