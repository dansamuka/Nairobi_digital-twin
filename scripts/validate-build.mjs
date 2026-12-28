// The published site must start without any third-party host.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url)), html = readFileSync(join(dist, 'index.html'), 'utf8');
assert(!/importmap|preconnect/.test(html), 'Import map or preconnect left in the build');
const refs = [...html.matchAll(/<(?:script|link|img)\b[^>]*?(?:src|href)="([^"]+)"/g)].map(m => m[1]);
assert(refs.some(r => r.endsWith('.js')) && refs.some(r => r.endsWith('.css')), 'Script or stylesheet missing');
for (const ref of refs) { assert(ref.startsWith('./'), 'Not self-hosted: ' + ref); assert(existsSync(join(dist, ref)), 'Missing file: ' + ref); }
const files = readdirSync(join(dist, 'assets'));
for (const name of files.filter(f => /\.(js|css)$/.test(f))) {
  const code = readFileSync(join(dist, 'assets', name), 'utf8');
  assert(!/cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|esm\.sh|fonts\.googleapis\.com/.test(code), 'Outside library host in ' + name);
  assert(!/\bfrom\s*["'](?:three|proj4)|\bimport\s*\(?["']https?:/.test(code), 'Unbundled import in ' + name);
}
console.log(`OK: self-contained build, ${files.length} assets, no outside libraries`);
