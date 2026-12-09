import { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { BITTU, BITTU_GRADIENTS, BITTU_PARTS, type Part, type Shape } from './bittuArt';

/** Gradient defs, ids prefixed so several Bittus can share a screen on web. */
export function BittuDefs({ prefix }: { prefix: string }) {
  return (
    <Defs>
      {BITTU_GRADIENTS.map((g) => {
        const stops = g.stops.map(([o, c, a], i) => <Stop key={i} offset={o} stopColor={c} stopOpacity={a ?? 1} />);
        return g.kind === 'radial'
          ? <RadialGradient key={g.id} id={prefix + g.id} cx={g.cx} cy={g.cy} r={g.r} gradientUnits="objectBoundingBox">{stops}</RadialGradient>
          : <LinearGradient key={g.id} id={prefix + g.id} x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} gradientUnits="objectBoundingBox">{stops}</LinearGradient>;
      })}
    </Defs>
  );
}

function fillOf(v: string | undefined, prefix: string) {
  return v?.startsWith('url(#') ? `url(#${prefix}${v.slice(5)}` : v;
}

function ShapeEl({ s, prefix }: { s: Shape; prefix: string }) {
  if (s.t === 'path') {
    return s.stroke
      ? <Path d={s.d} fill="none" stroke={s.stroke} strokeWidth={s.sw} strokeLinecap={s.cap ?? 'butt'} opacity={s.op ?? 1} />
      : <Path d={s.d} fill={fillOf(s.fill, prefix)} opacity={s.op ?? 1} />;
  }
  if (s.t === 'circle') return <Circle cx={s.cx} cy={s.cy} r={s.r} fill={fillOf(s.fill, prefix)} opacity={s.op ?? 1} />;
  return <Ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} fill={fillOf(s.fill, prefix)} opacity={s.op ?? 1} transform={s.rot ? `rotate(${s.rot} ${s.cx} ${s.cy})` : undefined} />;
}

/** The given layers of Bittu as <G>s (place inside an <Svg viewBox="0 0 256 256"> with <BittuDefs>). */
export function BittuParts({ parts, prefix }: { parts: Part[]; prefix: string }) {
  return <>{parts.map((p) => <G key={p}>{BITTU[p].map((s, i) => <ShapeEl key={i} s={s} prefix={prefix} />)}</G>)}</>;
}

/** Static Bittu. */
export function Bittu({ size = 64, steam = false, shadow = true, idPrefix }: { size?: number; steam?: boolean; shadow?: boolean; idPrefix?: string }) {
  const auto = useId().replace(/[^a-zA-Z0-9]/g, '');
  const prefix = idPrefix ?? `bt${auto}`;
  const parts = BITTU_PARTS.filter((p) => (steam || p !== 'steam') && (shadow || p !== 'shadow'));
  return (
    <Svg width={size} height={size} viewBox="0 0 256 256">
      <BittuDefs prefix={prefix} />
      <BittuParts parts={parts} prefix={prefix} />
    </Svg>
  );
}
