import { Text as RNText, type TextProps } from 'react-native';
import { useAppTheme } from '@/theme/ThemeProvider';
import { fonts, typography, type TypographyVariant } from '@/theme/tokens';

const TELUGU = /[ఀ-౿]/;

export interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  color?: 'text' | 'muted' | 'primary' | 'inverse' | 'danger' | 'success' | 'onPrimary';
  center?: boolean;
}

/** Typography primitive. Scales with Dynamic Type (capped at 1.6x to keep layouts usable)
 *  and switches to Noto Sans Telugu automatically for Telugu script. */
export function Text({ variant = 'body', color = 'text', center, style, children, ...rest }: AppTextProps) {
  const { colors } = useAppTheme();
  const t = typography[variant];
  const c = { text: colors.text, muted: colors.textMuted, primary: colors.primary, inverse: colors.textInverse,
    danger: colors.danger, success: colors.success, onPrimary: colors.onPrimary }[color];
  const isTelugu = typeof children === 'string' && TELUGU.test(children);
  const bold = /Bold|Semi/.test(t.fontFamily);
  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      style={[t, { color: c }, isTelugu && { fontFamily: bold ? fonts.teluguBold : fonts.telugu, lineHeight: t.lineHeight * 1.25 },
        center && { textAlign: 'center' }, style]}
      {...rest}
    >
      {children}
    </RNText>
  );
}
