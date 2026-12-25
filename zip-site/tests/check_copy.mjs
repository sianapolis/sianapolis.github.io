import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import katex from './katex_loader.mjs';
// Checks content/copy.md before you publish. Run:  node tests/check_copy.mjs
// It reports: duplicate or missing keys, maths that will not typeset, Unicode maths symbols typed into the text, unbalanced $ signs.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
const { md } = await import(pathToFileURL(path.join(root, 'js/copy.js')).href);

const copyFile = process.argv[2] || path.join(root, 'content/copy.md');
const raw = fs.readFileSync(copyFile, 'utf8');
const lines = raw.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' ')).split('\n');   // keep line numbers
const blocks = new Map(); const problems = []; const warn = (msg) => problems.push(msg);
let key = null, start = 0, buf = [];
const flush = () => { if (key !== null) { if (blocks.has(key)) warn(`line ${start}: the key "${key}" appears twice`); blocks.set(key, { text: buf.join('\n').trim(), line: start }); } };
lines.forEach((l, i) => { const m = l.match(/^##\s+(\S+)\s*$/); if (m) { flush(); key = m[1]; start = i + 1; buf = []; } else if (key !== null) buf.push(l); });
flush();

const SYMBOLS = /[\u0370-\u03ff\u1f00-\u1fff\u00d7\u00b1\u00b2\u00b3\u2070-\u209f\u00b0\u2248\u2264\u2265\u2260\u2192\u2190\u2212\u2211\u220f\u221a\u221e\u221d\u2202\u2207\u2208\u222b]/;
for (const [k, { text, line }] of blocks) {
  const plain = text.replace(/\\\$/g, '').replace(/\$\$[\s\S]+?\$\$/g, ' ').replace(/\$[^$\n]+?\$/g, ' ');
  if (/\$/.test(plain)) warn(`line ${line} (${k}): a $ sign is not paired. Write \\$ for a literal dollar sign, or close the maths with a second $`);
  const bad = plain.match(SYMBOLS); if (bad) warn(`line ${line} (${k}): the symbol "${bad[0]}" is typed as text. Put maths symbols inside $ signs as LaTeX (for example $\\lambda$)`);
  for (const m of md(text).matchAll(/data-tex="([^"]*)"/g)) {
    const tex = m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    try { katex.renderToString(tex, { throwOnError: true, strict: 'ignore' }); } catch (e) { warn(`line ${line} (${k}): maths does not typeset: ${tex.slice(0, 60)}  [${String(e.message).split('\n')[0].slice(0, 90)}]`); }
  }
}
// every key a page asks for exists, and every block in the file is used somewhere
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const direct = new Set(), literals = new Set(), patterns = [];
const toRe = (k) => new RegExp('^' + k.replace(/[.*+?^()|[\]\\]/g, '\\$&').replace(/\\?\$\\?\{[^}]+\\?\}/g, '[^.]+') + '$');
for (const f of walk(path.join(root, 'js')).filter((f) => f.endsWith('.js'))) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/\b(?:C|CT|hasCopy)\(\s*([`'])([a-z][\w.${}]*)\1\s*[,)]/g)) { if (m[2].includes('${')) patterns.push(toRe(m[2])); else direct.add(m[2]); }
  for (const m of src.matchAll(/(['`])([a-z]+(?:\.[\w${}]+)+\.?)\1/g)) { if (m[2].includes('${')) patterns.push(toRe(m[2].replace(/\.$/, ''))); else literals.add(m[2]); }
}
for (const k of direct) if (!blocks.has(k)) warn(`a page asks for the text "${k}" but copy.md has no such key`);
const isUsed = (k) => direct.has(k) || [...literals].some((L) => k === L || k.startsWith(L.endsWith('.') ? L : L + '.')) || patterns.some((re) => re.test(k.replace(/\.help$/, ''))) || /^(home\.grid\.|math\.(pf|hpf|zipmf|ziphpf|pooled)\.|nav\.)/.test(k) || /\.help$/.test(k);
const unused = [...blocks.keys()].filter((k) => !isUsed(k));
console.log(`${blocks.size} text blocks checked in content/copy.md`);
if (unused.length) console.log(`note: ${unused.length} block(s) are not referenced by any page (harmless): ${unused.slice(0, 8).join(', ')}${unused.length > 8 ? ', ...' : ''}`);
if (problems.length) { console.log(`\n${problems.length} problem(s):\n- ` + problems.join('\n- ')); process.exit(1); }
console.log('All text blocks are fine: every formula typesets, no maths symbol is typed as plain text, no missing keys.');
