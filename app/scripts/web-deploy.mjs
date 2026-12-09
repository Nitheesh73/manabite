// Builds the web app with the public Supabase URL/anon key from eas.json (preview profile)
// and deploys app/dist to Cloudflare Pages (https://manabite.pages.dev, SPA fallback). Run: npm run deploy
// The old address manabite.manabite.workers.dev (Worker "manabite", wrangler.jsonc) still serves the 2026-12-09 build; not updated anymore.
import { execSync } from 'node:child_process';
import { readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = JSON.parse(readFileSync(join(app, 'eas.json'), 'utf8')).build.preview.env;
for (const k of ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY']) {
  if (!env[k]) throw new Error(`${k} missing from eas.json preview env`);
}
const run = (cmd) => execSync(cmd, { cwd: app, stdio: 'inherit', env: { ...process.env, ...env, EXPO_OFFLINE: '1' } });
run('node scripts/legal-pages.mjs');
run('npx expo export -p web --clear');

// Cloudflare Pages never serves folders named node_modules, and Expo puts fonts and the SQLite wasm under
// dist/assets/node_modules. Move them to dist/assets/nm and point the bundles at the new path.
const dist = join(app, 'dist');
renameSync(join(dist, 'assets', 'node_modules'), join(dist, 'assets', 'nm'));
const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
for (const f of walk(dist).filter((f) => /.(js|html|json|css)$/.test(f))) {
  const txt = readFileSync(f, 'utf8');
  if (txt.includes('assets/node_modules/')) writeFileSync(f, txt.split('assets/node_modules/').join('assets/nm/'));
}
if (!process.argv.includes('--build-only')) run('npx wrangler pages deploy dist --project-name manabite --branch main --commit-dirty=true');
