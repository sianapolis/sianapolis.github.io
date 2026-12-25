// Loads the vendored KaTeX (a UMD file) from Node, whatever the package "type" is.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'site', 'vendor', 'katex', 'katex.min.js');
const mod = { exports: {} };
new Function('module', 'exports', fs.readFileSync(file, 'utf8'))(mod, mod.exports);
export default mod.exports;
