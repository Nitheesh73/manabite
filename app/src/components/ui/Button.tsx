import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing, touchTarget } from '@/theme/tokens';
import { ScalePressable } from './Pressable';
import { Text } from './Text';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  size?: 'md' | 'sm';
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  testID?: string;
}

export function Button({ label, onPress, variant = 'primary', icon, loading, disabled, size = 'md', style, accessibilityHint, testID }: ButtonProps) {
  const { colors, accent } = useAppTheme();
  const bg = { primary: accent, secondary: colors.surfaceAlt, ghost: 'transparent', danger: colors.danger }[variant];
  const fg = variant === 'primary' || variant === 'danger' ? colors.onPrimary : variant === 'ghost' ? accent : colors.text;
  const inactive = disabled || loading;
  return (
    <ScalePressable
      testID={testID}
      onPress={inactive ? undefined : onPress}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      haptic={variant === 'ghost' ? 'selection' : 'light'}
      style={[styles.base, size === 'sm' && styles.sm, { backgroundColor: bg, opacity: disabled ? 0.5 : 1 },
        variant === 'secondary' && { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border }, style]}
    >
      <View style={styles.row}>
        {loading ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={size === 'sm' ? 16 : 20} color={fg} /> : null}
        <Text variant={size === 'sm' ? 'caption' : 'bodyStrong'} style={{ color: fg }}>{label}</Text>
      </View>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: touchTarget + 6, borderRadius: radii.pill, paddingHorizontal: spacing.xl, justifyContent: 'center' },
  sm: { minHeight: touchTarget - 8, paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
});
