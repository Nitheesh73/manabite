import { StyleSheet, View, type ViewProps } from 'react-native';
import { useAppTheme } from '@/theme/ThemeProvider';
import { elevation, radii, spacing } from '@/theme/tokens';

export function Card({ style, padded = true, ...rest }: ViewProps & { padded?: boolean }) {
  const { colors, scheme } = useAppTheme();
  return (
    <View
      style={[styles.card, { backgroundColor: colors.elevated, borderColor: colors.border },
        scheme === 'light' ? elevation.card : null, padded && { padding: spacing.lg }, style]}
      {...rest}
    />
  );
}
const styles = StyleSheet.create({ card: { borderRadius: radii.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'visible' } });
