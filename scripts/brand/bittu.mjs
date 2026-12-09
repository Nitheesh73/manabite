// Builds Bittu SVGs (static + animated) and renders app icons with the preinstalled Chromium.
// Usage: node scripts/brand/bittu.mjs   (needs Node 22.18+ for TS type stripping, and playwright)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BITTU, BITTU_GRADIENTS, BITTU_PARTS, BITTU_EYES } from '../../app/src/components/brand/bittuArt.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = (p, s) => { mkdirSync(dirname(resolve(root, p)), { recursive: true }); writeFileSync(resolve(root, p), s); };

const stops = (g) => g.stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');
export const defs = () => '<defs>' + BITTU_GRADIENTS.map((g) => g.kind === 'radial'
  ? `<radialGradient id="${g.id}" cx="${g.cx}" cy="${g.cy}" r="${g.r}">${stops(g)}</radialGradient>`
  : `<linearGradient id="${g.id}" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}">${stops(g)}</linearGradient>`).join('') + '</defs>';

const shape = (s, fill) => {
  const f = fill ?? s.fill;
  const op = s.op !== undefined ? ` opacity="${s.op}"` : '';
  if (s.t === 'path') return `<path d="${s.d}" fill="${s.stroke ? 'none' : f}"${s.stroke ? ` stroke="${fill ?? s.stroke}" stroke-width="${s.sw}" stroke-linecap="${s.cap ?? 'butt'}"` : ''}${op}/>`;
  if (s.t === 'circle') return `<circle cx="${s.cx}" cy="${s.cy}" r="${s.r}" fill="${f}"${op}/>`;
  return `<ellipse cx="${s.cx}" cy="${s.cy}" rx="${s.rx}" ry="${s.ry}" fill="${f}"${op}${s.rot ? ` transform="rotate(${s.rot} ${s.cx} ${s.cy})"` : ''}/>`;
};

/** opts: animate, steam, shadow, mono (single-color silhouette) */
export function bittuGroup({ animate = false, steam = true, shadow = true, mono } = {}) {
  const parts = BITTU_PARTS.filter((p) => (steam || p !== 'steam') && (shadow || p !== 'shadow'));
  const body = [];
  for (const p of parts) {
    if (mono && ['shadow', 'cheeks', 'steam'].includes(p)) continue;
    let g = BITTU[p].map((s) => shape(s, mono)).join('');
    if (mono && (p === 'eyes' || p === 'mouth')) continue;
    if (animate && p === 'eyes') {
      const c = BITTU_EYES.cy;
      g = `<g>` +
        `<g transform="translate(0 ${c})"><g><animateTransform attributeName="transform" type="scale" values="1 1;1 1;1 0.08;1 1;1 1" keyTimes="0;0.86;0.9;0.94;1" dur="4.2s" repeatCount="indefinite"/><g transform="translate(0 ${-c})">${g}</g></g></g></g>`;
    }
    if (animate && p === 'steam') {
      g = BITTU.steam.map((s, i) => `<g opacity="0">${shape(s)}<animate attributeName="opacity" values="0;0.9;0" dur="2.6s" begin="${i * 0.85}s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="translate" values="0 12;0 -10" dur="2.6s" begin="${i * 0.85}s" repeatCount="indefinite"/></g>`).join('');
    }
    if (animate && p === 'shadow') {
      body.push(`<g transform="translate(128 240)"><g><animateTransform attributeName="transform" type="scale" values="1 1;0.86 0.86;1 1" dur="2s" repeatCount="indefinite" calcMode="spline" keySplines="0.45 0 0.55 1;0.45 0 0.55 1"/><g transform="translate(-128 -240)">${g}</g></g></g>`);
      continue;
    }
    body.push(`<g data-part="${p}">${g}</g>`);
  }
  if (mono) {
    const holes = [...BITTU.eyes.filter((e) => e.t === 'circle' && e.r >= 20 && e.r < 25), ...BITTU.mouth.slice(0, 1)].map((e) => shape(e, '#000')).join('');
    return `<mask id="monoHoles"><rect x="-50" y="-50" width="400" height="400" fill="#fff"/>${holes}</mask><g mask="url(#monoHoles)">${body.join('')}</g>`;
  }
  if (!animate) return body.join('');
  const [sh, ...rest] = shadow && !mono ? body : [null, ...body];
  return (sh ?? '') + `<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="2s" repeatCount="indefinite" calcMode="spline" keySplines="0.45 0 0.55 1;0.45 0 0.55 1"/>${rest.join('')}</g>`;
}

const svg = (inner, vb = '0 0 256 256', w = 256, h = 256, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${extra}${defs()}${inner}</svg>`;

// App icon background: warm turmeric glow
const iconBg = `<defs><radialGradient id="iBg" cx="0.5" cy="0.38" r="0.75"><stop offset="0" stop-color="#FFF6DC"/><stop offset="0.6" stop-color="#FCE3A0"/><stop offset="1" stop-color="#F2B94A"/></radialGradient></defs><rect width="256" height="256" fill="url(#iBg)"/>`;

const files = {
  'docs/readme/bittu.svg': svg(bittuGroup({ animate: true }), '0 0 256 256', 320, 320),
  'app/public/bittu.svg': svg(bittuGroup({ animate: true })),
};
for (const [p, s] of Object.entries(files)) out(p, s);
// README hero: swap Bittu into the marked slot
{
  const hp = resolve(root, 'docs/readme/hero.svg');
  const hero = readFileSync(hp, 'utf8').replace(/<!--BITTU-->[\s\S]*<!--\/BITTU-->/, `<!--BITTU--><g transform="translate(-180 -200) scale(1.4)">${defs()}${bittuGroup({ animate: true })}</g><!--/BITTU-->`);
  writeFileSync(hp, hero);
}

// PNG renders
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
async function png(path, markup, size) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(`<html><body style="margin:0;background:transparent">${markup.replace('<svg ', `<svg style="display:block;width:${size}px;height:${size}px" `)}</body></html>`);
  await page.screenshot({ path: resolve(root, path), omitBackground: true });
  await page.close();
}
// Full icon (iOS/legacy/web): background + Bittu at ~82%
const iconSvg = svg(`<g transform="translate(128 132) scale(0.84) translate(-128 -128)">${bittuGroup({ steam: false })}</g>`, '0 0 256 256', 256, 256, iconBg);
// Adaptive foreground: content within the 66% safe zone
const fg = svg(`<g transform="translate(128 130) scale(0.6) translate(-128 -128)">${bittuGroup({ steam: false, shadow: false })}</g>`);
const mono = svg(`<g transform="translate(128 130) scale(0.6) translate(-128 -128)">${bittuGroup({ steam: false, shadow: false, mono: '#FFFFFF' })}</g>`);
const splash = svg(bittuGroup({ steam: true }));
// PWA maskable: Bittu inside the 80% safe circle
const maskable = svg(`<g transform="translate(128 134) scale(0.7) translate(-128 -128)">${bittuGroup({ steam: false })}</g>`, '0 0 256 256', 256, 256, iconBg);
out('docs/brand/icon.svg', iconSvg);
await png('app/assets/icon.png', iconSvg, 1024);
await png('app/assets/android-icon-foreground.png', fg, 1024);
await png('app/assets/android-icon-monochrome.png', mono, 1024);
await png('app/assets/splash-icon.png', splash, 1024);
await png('app/assets/favicon.png', iconSvg, 48);
await png('app/public/icon-192.png', iconSvg, 192);
await png('app/public/icon-512.png', iconSvg, 512);
await png('app/public/icon-maskable-512.png', maskable, 512);
await png('app/public/apple-touch-icon.png', iconSvg, 180);
await png('docs/brand/bittu-512.png', svg(bittuGroup({ steam: true })), 512);
await browser.close();
console.log('ok');
