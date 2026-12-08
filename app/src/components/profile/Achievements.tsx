import { View } from 'react-native';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';
import { achievements, type AchievementStats } from '@/lib/achievements';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

export function AchievementsCard({ stats }: { stats: AchievementStats }) {
  const { colors, accent } = useAppTheme();
  const list = achievements(stats);
  const earned = list.filter((a) => a.earned);
  const next = list.filter((a) => !a.earned).sort((a, b) => b.progress / b.goal - a.progress / a.goal)[0];
  return (
    <Card style={{ gap: spacing.sm }}>
      <Text variant="subheading">🏅 Badges · {earned.length}/{list.length}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {list.map((a) => (
          <View key={a.id} accessible accessibilityLabel={`${a.title}, ${a.earned ? 'earned' : `${a.progress} of ${a.goal}`}`}
            style={{ opacity: a.earned ? 1 : 0.35, alignItems: 'center', width: '22%', gap: 2 }}>
            <Text style={{ fontSize: 28 }}>{a.emoji}</Text>
            <Text variant="caption" style={{ textAlign: 'center' }} numberOfLines={a.title.includes(' ') ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.75}>{a.title}</Text>
          </View>
        ))}
      </View>
      {next ? (
        <View style={{ gap: spacing.xs }}>
          <Text variant="caption" color="muted">Next: {next.title}, {next.hint.toLowerCase()} ({next.progress}/{next.goal})</Text>
          <View style={{ height: 6, borderRadius: radii.pill, backgroundColor: colors.border, overflow: 'hidden' }}>
            <View style={{ width: `${(next.progress / next.goal) * 100}%`, flex: 1, backgroundColor: accent }} />
          </View>
        </View>
      ) : null}
    </Card>
  );
}
