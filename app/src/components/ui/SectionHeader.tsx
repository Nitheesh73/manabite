import { StyleSheet, View } from 'react-native';
import { spacing } from '@/theme/tokens';
import { Button } from './Button';
import { Text } from './Text';

export function SectionHeader({ title, action }: { title: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={styles.row}>
      <Text variant="heading" accessibilityRole="header" style={{ flex: 1 }}>{title}</Text>
      {action ? <Button label={action.label} variant="ghost" size="sm" onPress={action.onPress} /> : null}
    </View>
  );
}
const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm } });
