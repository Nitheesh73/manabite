// Builds public legal pages (app/public/{privacy,terms,guidelines}/index.html) from docs/legal/*.md.
// Run: node app/scripts/legal-pages.mjs  (supports the small Markdown subset the legal docs use)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s)
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  .replace(/\*(.+?)\*/g, '<i>$1</i>')
  .replace(/`(.+?)`/g, '<code>$1</code>')
  .replace(/\[(.+?)\]\((https?:\/\/[^)\s]+|mailto:[^)\s]+|\/[^)\s]*)\)/g, '<a href="$2">$1</a>')
  .replace(/(^|[\s(])([\w.+-]+@[\w-]+\.[\w.]+)(?=[\s).,]|$)/g, '$1<a href="mailto:$2">$2</a>');

function toHtml(md) {
  const out = [];
  let list = null;
  const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trimEnd();
    let m;
    if (!line.trim()) { close(); continue; }
    if ((m = /^(#{1,4})\s+(.*)$/.exec(line))) { close(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); continue; }
    if ((m = /^\s*[-*]\s+(.*)$/.exec(line))) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
    if ((m = /^\s*\d+\.\s+(.*)$/.exec(line))) { if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(m[1])}</li>`); continue; }
    close();
    out.push(`<p>${inline(line)}</p>`);
  }
  close();
  return out.join('\n');
}

const pages = { privacy: 'Privacy Policy', terms: 'Terms of Use', guidelines: 'Community Guidelines' };
for (const [slug, title] of Object.entries(pages)) {
  const body = toHtml(readFileSync(join(root, 'docs', 'legal', `${slug}.md`), 'utf8'));
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>ManaBite ${title}</title>
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:2rem auto;padding:0 1rem;line-height:1.6;color:#222}h1,h2{color:#C93A25}code{background:#f3eee8;padding:2px 6px;border-radius:4px}footer{margin-top:3rem;font-size:.9rem;color:#666}</style></head>
<body>
${body}
<footer><a href="/privacy/">Privacy</a> · <a href="/terms/">Terms</a> · <a href="/guidelines/">Guidelines</a> · <a href="/delete-account/">Delete your account</a></footer>
</body></html>
`;
  const dir = join(root, 'app', 'public', slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
  console.log(`wrote app/public/${slug}/index.html`);
}
