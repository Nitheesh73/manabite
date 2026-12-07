import { Ionicons } from '@expo/vector-icons';
import { StyleSheet } from 'react-native';
import { useAppTheme } from '@/theme/ThemeProvider';
import { touchTarget } from '@/theme/tokens';
import { ScalePressable } from './Pressable';

export function IconButton({ icon, label, onPress, color, filled }: {
  icon: keyof typeof Ionicons.glyphMap; label: string; onPress?: () => void; color?: string; filled?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <ScalePressable accessibilityLabel={label} onPress={onPress} hitSlop={6}
      style={[styles.btn, filled && { backgroundColor: colors.surfaceAlt }]}>
      <Ionicons name={icon} size={22} color={color ?? colors.text} />
    </ScalePressable>
  );
}
const styles = StyleSheet.create({ btn: { width: touchTarget, height: touchTarget, borderRadius: touchTarget / 2, alignItems: 'center', justifyContent: 'center' } });
