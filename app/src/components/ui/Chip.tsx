import { StyleSheet } from 'react-native';
import { useAppTheme } from '@/theme/ThemeProvider';
import { fonts, radii, spacing } from '@/theme/tokens';
import { ScalePressable } from './Pressable';
import { Text } from './Text';

export function Chip({ label, emoji, selected, onPress, testID }: { label: string; emoji?: string | null; selected?: boolean; onPress?: () => void; testID?: string }) {
  const { colors, accent } = useAppTheme();
  return (
    <ScalePressable
      testID={testID}
      onPress={onPress}
      haptic="selection"
      accessibilityRole={onPress ? 'togglebutton' : 'text'}
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      style={[styles.chip, { backgroundColor: selected ? `${accent}26` : colors.surface, borderColor: selected ? accent : colors.border }]}
    >
      <Text variant="caption" style={{ color: colors.text, fontFamily: selected ? fonts.bodySemi : fonts.bodyMedium }}>
        {emoji ? `${emoji} ` : ''}{label}
      </Text>
    </ScalePressable>
  );
}
const styles = StyleSheet.create({
  chip: { minHeight: 36, paddingHorizontal: spacing.md, borderRadius: radii.pill, borderWidth: 1, justifyContent: 'center' },
});
