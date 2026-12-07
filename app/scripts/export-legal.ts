// Usage (from app/): node scripts/export-legal.ts  — writes ../docs/legal/*.md
import { mkdirSync, writeFileSync } from 'node:fs';
import { legal } from '../src/content/legal.ts';

const out = new URL('../../docs/legal/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const [key, doc] of Object.entries(legal)) {
  writeFileSync(new URL(`${key}.md`, out), `# ${doc.title}\n\n${doc.body}\n`);
}
console.log('wrote', Object.keys(legal).join(', '));
