import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { useAppTheme } from '@/theme/ThemeProvider';

export type ArtName = 'plate' | 'chai' | 'map' | 'chat' | 'bell' | 'search';

/** Original, lightweight food-themed illustrations (drawn for ManaBite, no licensing needed). */
export function Illustration({ name, size = 96 }: { name: ArtName; size?: number }) {
  const { accent, colors } = useAppTheme();
  const gold = '#F6C453', green = '#78B77B', ink = colors.textMuted;
  const art = {
    plate: (<G>
      <Ellipse cx="48" cy="58" rx="34" ry="12" fill={colors.surfaceAlt} />
      <Ellipse cx="48" cy="54" rx="30" ry="10" fill={colors.surface} stroke={ink} strokeWidth="2" />
      <Path d="M26 50q22-24 44 0q-22 10-44 0z" fill={gold} />
      <Circle cx="40" cy="46" r="3" fill={green} /><Circle cx="54" cy="45" r="2.5" fill={accent} />
      <Path d="M40 26q-3-5 0-9M50 24q-3-5 0-9M60 26q-3-5 0-9" stroke={ink} strokeWidth="2" strokeLinecap="round" fill="none" />
    </G>),
    chai: (<G>
      <Path d="M26 38h40v14a18 18 0 0 1-18 18h-4a18 18 0 0 1-18-18z" fill={accent} />
      <Path d="M66 42h6a6 6 0 0 1 0 14h-8" stroke={accent} strokeWidth="4" fill="none" strokeLinecap="round" />
      <Rect x="28" y="38" width="36" height="6" rx="3" fill={gold} />
      <Path d="M38 30q-3-5 0-9M48 28q-3-5 0-9M58 30q-3-5 0-9" stroke={ink} strokeWidth="2" strokeLinecap="round" fill="none" />
      <Ellipse cx="46" cy="76" rx="26" ry="4" fill={colors.surfaceAlt} />
    </G>),
    map: (<G>
      <Path d="M16 28l22-8 22 8 20-8v50l-20 8-22-8-22 8z" fill={colors.surfaceAlt} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
      <Path d="M38 20v50M60 28v50" stroke={ink} strokeWidth="2" />
      <Path d="M48 62s-12-12-12-21a12 12 0 0 1 24 0c0 9-12 21-12 21z" fill={accent} /><Circle cx="48" cy="41" r="4" fill="#fff" />
    </G>),
    chat: (<G>
      <Path d="M14 22h50a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H38l-12 10V60h-12a8 8 0 0 1-8-8V30a8 8 0 0 1 8-8z" fill={accent} />
      <Circle cx="30" cy="41" r="3.5" fill="#fff" /><Circle cx="44" cy="41" r="3.5" fill="#fff" /><Circle cx="58" cy="41" r="3.5" fill="#fff" />
    </G>),
    bell: (<G>
      <Path d="M48 18a18 18 0 0 0-18 18v14l-6 8h48l-6-8V36a18 18 0 0 0-18-18z" fill={gold} />
      <Path d="M42 62a6 6 0 0 0 12 0" fill={accent} /><Circle cx="48" cy="14" r="3" fill={gold} />
    </G>),
    search: (<G>
      <Circle cx="42" cy="42" r="20" fill={colors.surface} stroke={accent} strokeWidth="5" />
      <Path d="M57 57l16 16" stroke={accent} strokeWidth="6" strokeLinecap="round" />
      <Path d="M34 42q8 8 16 0" stroke={ink} strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </G>),
  }[name];
  return <Svg width={size} height={size} viewBox="0 0 96 96" accessible={false} importantForAccessibility="no-hide-descendants">{art}</Svg>;
}

const BY_EMOJI: Record<string, ArtName> = { '🍽️': 'plate', '🍛': 'plate', '🎁': 'plate', '🧭': 'map', '🗺️': 'map', '👋': 'chat', '🔔': 'bell', '🔎': 'search', '🤷': 'search', '📚': 'plate', '👣': 'map', '🫖': 'chai' };
export const artFor = (emoji: string): ArtName | null => BY_EMOJI[emoji] ?? null;
