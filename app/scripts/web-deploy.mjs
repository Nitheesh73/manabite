// Builds the web app with the public Supabase URL/anon key from eas.json (preview profile)
// and deploys app/dist to Cloudflare (Workers static assets, SPA fallback). Run: npm run deploy
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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
if (!process.argv.includes('--build-only')) run('npx wrangler deploy');
