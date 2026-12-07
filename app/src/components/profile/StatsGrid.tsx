import { StyleSheet, View } from 'react-native';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';
import { spacing } from '@/theme/tokens';

export function StatsGrid({ stats }: { stats: { label: string; value: string | number; emoji: string }[] }) {
  return (
    <View style={styles.grid}>
      {stats.map((s) => (
        <Card key={s.label} style={styles.cell} accessible accessibilityLabel={`${s.label}: ${s.value}`}>
          <Text style={{ fontSize: 22 }}>{s.emoji}</Text>
          <Text variant="title">{s.value}</Text>
          <Text variant="caption" color="muted" numberOfLines={2}>{s.label}</Text>
        </Card>
      ))}
    </View>
  );
}
const styles = StyleSheet.create({ grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, cell: { flexBasis: '31%', flexGrow: 1, gap: 2, alignItems: 'flex-start' } });
