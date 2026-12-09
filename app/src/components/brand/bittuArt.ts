// Bittu, ManaBite's mascot: a chubby, glossy clay biryani bowl with big shiny eyes.
// Original artwork. Plain data (no React) so the app component and the icon/README
// generator (scripts/brand/bittu.mjs) draw from one source. viewBox 0 0 256 256.

export type Stop = [offset: number, color: string, opacity?: number];
export type Gradient =
  | { id: string; kind: 'radial'; cx: number; cy: number; r: number; fx?: number; fy?: number; stops: Stop[] }
  | { id: string; kind: 'linear'; x1: number; y1: number; x2: number; y2: number; stops: Stop[] };

export type Shape =
  | { t: 'path'; d: string; fill?: string; stroke?: string; sw?: number; op?: number; cap?: 'round' }
  | { t: 'ellipse'; cx: number; cy: number; rx: number; ry: number; fill: string; op?: number; rot?: number }
  | { t: 'circle'; cx: number; cy: number; r: number; fill: string; op?: number };

/** Layers, back to front. `eyes` is its own layer so it can blink; `steam` can be left out. */
export type Part = 'shadow' | 'steam' | 'limbs' | 'rice' | 'bowl' | 'cheeks' | 'eyes' | 'mouth';
export const BITTU_PARTS: Part[] = ['shadow', 'steam', 'limbs', 'rice', 'bowl', 'cheeks', 'eyes', 'mouth'];

/** Eye line, for blinking around the right center. */
export const BITTU_EYES = { cy: 162, top: 132, bottom: 192 } as const;

export const BITTU_GRADIENTS: Gradient[] = [
  { id: 'bBody', kind: 'radial', cx: 0.36, cy: 0.18, r: 0.95, stops: [[0, '#FF9474'], [0.35, '#EE5236'], [0.72, '#C2311D'], [1, '#7E1A0F']] },
  { id: 'bRim', kind: 'linear', x1: 0, y1: 0, x2: 0, y2: 1, stops: [[0, '#FF8466'], [0.5, '#E2452B'], [1, '#A3271A']] },
  { id: 'bRice', kind: 'radial', cx: 0.42, cy: 0.25, r: 0.8, stops: [[0, '#FFFDF4'], [0.45, '#FFEFC2'], [1, '#EDB04A']] },
  { id: 'bWhite', kind: 'radial', cx: 0.42, cy: 0.32, r: 0.72, stops: [[0, '#FFFFFF'], [0.65, '#F7F0F2'], [1, '#D6C5CC']] },
  { id: 'bIris', kind: 'radial', cx: 0.5, cy: 0.72, r: 0.7, stops: [[0, '#7A4632'], [0.45, '#2E1913'], [1, '#0B0605']] },
  { id: 'bLimb', kind: 'radial', cx: 0.38, cy: 0.3, r: 0.8, stops: [[0, '#FF7A5A'], [0.6, '#D23C24'], [1, '#8F2213']] },
  { id: 'bLeaf', kind: 'linear', x1: 0, y1: 0, x2: 1, y2: 1, stops: [[0, '#7CCB86'], [1, '#1B5E30']] },
  { id: 'bCheek', kind: 'radial', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, '#FF8E9A', 0.85], [1, '#FF8E9A', 0]] },
  { id: 'bShadow', kind: 'radial', cx: 0.5, cy: 0.5, r: 0.5, stops: [[0, '#5A1A0C', 0.32], [1, '#5A1A0C', 0]] },
];

// Deterministic rice grains (fluffy biryani hair).
function grains(): Shape[] {
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const colors = ['#FFFFFF', '#FFF7E2', '#FFFFFF', '#F8CD66', '#EFA53A'];
  const out: Shape[] = [];
  for (let i = 0; out.length < 110 && i < 2000; i++) {
    const x = 40 + rnd() * 176;
    const y = 58 + rnd() * 66;
    const k = ((x - 128) / 88) ** 2 + ((y - 124) / 64) ** 2;
    if (k > 0.88) continue;
    out.push({ t: 'ellipse', cx: +x.toFixed(1), cy: +y.toFixed(1), rx: 5, ry: 2.1, rot: Math.round(rnd() * 180), fill: colors[Math.floor(rnd() * colors.length)] ?? '#FFFFFF', op: 0.95 });
  }
  return out;
}

// Cloud-like scalloped rice dome so Bittu's "hair" looks fluffy.
function dome(): string {
  const cx = 128, cy = 124, rx = 92, ry = 68, n = 12, bulge = 1.13;
  const pt = (a: number, k = 1) => [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k].map((v) => +v.toFixed(1));
  let d = `M${pt(Math.PI).join(' ')}`;
  for (let i = 1; i <= n; i++) {
    const a0 = Math.PI + (Math.PI * (i - 1)) / n, a1 = Math.PI + (Math.PI * i) / n;
    d += ` Q${pt((a0 + a1) / 2, bulge).join(' ')} ${pt(a1).join(' ')}`;
  }
  return d + ' Z';
}

function eye(cx: number): Shape[] {
  const cy = BITTU_EYES.cy;
  return [
    { t: 'circle', cx, cy, r: 30, fill: 'url(#bWhite)' },
    { t: 'circle', cx: cx + 2, cy: cy + 3, r: 23, fill: 'url(#bIris)' },
    { t: 'ellipse', cx: cx + 2, cy: cy + 16, rx: 14, ry: 5.5, fill: '#C0705A', op: 0.45 },
    { t: 'circle', cx: cx + 10, cy: cy - 7, r: 8, fill: '#FFFFFF' },
    { t: 'circle', cx: cx - 7, cy: cy + 11, r: 3.4, fill: '#FFFFFF', op: 0.85 },
  ];
}

export const BITTU: Record<Part, Shape[]> = {
  shadow: [{ t: 'ellipse', cx: 128, cy: 240, rx: 80, ry: 10, fill: 'url(#bShadow)' }],
  steam: [
    { t: 'path', d: 'M62 72 C50 60 72 50 60 34', stroke: '#D4C2A2', sw: 6, cap: 'round', op: 0.8 },
    { t: 'path', d: 'M118 44 C108 32 128 22 118 6', stroke: '#D4C2A2', sw: 6, cap: 'round', op: 0.8 },
    { t: 'path', d: 'M210 78 C200 64 222 56 212 40', stroke: '#D4C2A2', sw: 6, cap: 'round', op: 0.8 },
  ],
  limbs: [
    { t: 'ellipse', cx: 98, cy: 228, rx: 22, ry: 13, fill: 'url(#bLimb)' },
    { t: 'ellipse', cx: 158, cy: 228, rx: 22, ry: 13, fill: 'url(#bLimb)' },
    { t: 'ellipse', cx: 91, cy: 222, rx: 8, ry: 3.5, fill: '#FFFFFF', op: 0.45 },
    { t: 'ellipse', cx: 151, cy: 222, rx: 8, ry: 3.5, fill: '#FFFFFF', op: 0.45 },
    { t: 'ellipse', cx: 24, cy: 180, rx: 11, ry: 15, rot: -40, fill: 'url(#bLimb)' },
    { t: 'ellipse', cx: 232, cy: 180, rx: 11, ry: 15, rot: 40, fill: 'url(#bLimb)' },
  ],
  rice: [
    { t: 'path', d: dome(), fill: 'url(#bRice)' },
    ...grains(),
    // curry-leaf sprig, like a hair clip
    { t: 'path', d: 'M150 66 C160 42 190 38 202 50 C192 70 166 76 150 66 Z', fill: 'url(#bLeaf)' },
    { t: 'path', d: 'M154 64 C168 56 182 52 196 51', stroke: '#C9EDC9', sw: 2, cap: 'round', op: 0.8 },
    { t: 'path', d: 'M146 68 C140 46 150 28 166 24 C172 42 162 62 146 68 Z', fill: 'url(#bLeaf)' },
    // boiled egg half
    { t: 'ellipse', cx: 84, cy: 88, rx: 17, ry: 12, rot: -12, fill: '#FFFFFF' },
    { t: 'circle', cx: 85, cy: 88, r: 7, fill: '#F7B320' },
    { t: 'circle', cx: 82, cy: 85, r: 2.2, fill: '#FFE08A' },
    // green chili
    { t: 'path', d: 'M110 66 C120 56 136 56 144 62', stroke: '#2F8A45', sw: 6, cap: 'round' },
  ],
  bowl: [
    { t: 'path', d: 'M22 118 C22 198 74 234 128 234 C182 234 234 198 234 118 Z', fill: 'url(#bBody)' },
    { t: 'path', d: 'M18 116 C18 108 238 108 238 116 C238 132 18 132 18 116 Z', fill: 'url(#bRim)' },
    { t: 'path', d: 'M40 114 C80 110 176 110 216 114', stroke: '#FFC2B0', sw: 3, cap: 'round', op: 0.8 },
    { t: 'ellipse', cx: 52, cy: 160, rx: 10, ry: 26, rot: 24, fill: '#FFFFFF', op: 0.32 },
    { t: 'circle', cx: 62, cy: 196, r: 4, fill: '#FFFFFF', op: 0.3 },
    // kolam dots
    ...[90, 104, 117, 128, 139, 152, 166].map((x, i): Shape => ({ t: 'circle', cx: x, cy: 222 - (i === 3 ? 2 : Math.abs(3 - i) < 2 ? 1 : 0), r: 3, fill: '#F6CB55', op: 0.85 })),
  ],
  cheeks: [
    { t: 'ellipse', cx: 60, cy: 194, rx: 19, ry: 11, fill: 'url(#bCheek)' },
    { t: 'ellipse', cx: 196, cy: 194, rx: 19, ry: 11, fill: 'url(#bCheek)' },
  ],
  eyes: [...eye(92), ...eye(164)],
  mouth: [
    { t: 'path', d: 'M112 198 Q128 220 144 198 Q128 204 112 198 Z', fill: '#3A0F08' },
    { t: 'ellipse', cx: 128, cy: 209, rx: 6.5, ry: 3.4, fill: '#FF7D8C' },
  ],
};
