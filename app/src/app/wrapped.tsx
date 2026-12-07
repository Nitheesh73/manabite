import { View } from 'react-native';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWrappedData } from '@/features/profile/insights';
import { buildWrapped } from '@/lib/wrapped';
import { spacing } from '@/theme/tokens';

function Stat({ emoji, big, label }: { emoji: string; big: string; label: string }) {
  return (
    <Card style={{ alignItems: 'center', gap: spacing.xs }} accessible accessibilityLabel={`${big} ${label}`}>
      <Text style={{ fontSize: 36 }}>{emoji}</Text>
      <Text variant="title">{big}</Text>
      <Text color="muted" style={{ textAlign: 'center' }}>{label}</Text>
    </Card>
  );
}

export default function Wrapped() {
  const { userId } = useAuth();
  const year = new Date().getFullYear();
  const q = useWrappedData(userId, year);
  if (q.isLoading) return <LoadingState />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const w = buildWrapped(year, q.data.visits, q.data.dishes);
  if (!w.visits && !w.dishesRated) return <EmptyState emoji="🎁" title={`Your ${year} Wrapped starts here`} body="Log visits and rate dishes, and your year in food shows up." />;
  return (
    <Screen edges={[]}>
      <Text variant="title" accessibilityRole="header">Your {year} in food 🍛</Text>
      <Stat emoji="👣" big={String(w.visits)} label={w.visits === 1 ? 'visit logged' : 'visits logged'} />
      <Stat emoji="📍" big={String(w.places)} label={w.places === 1 ? 'different place' : 'different places'} />
      {w.topPlaceId ? <Stat emoji="🏆" big={q.data.placeNames.get(w.topPlaceId) ?? 'A favorite'} label={`your most visited spot (${w.topPlaceVisits}×)`} /> : null}
      {w.busiestMonth ? <Stat emoji="📅" big={w.busiestMonth} label="your busiest eating month" /> : null}
      {w.topDish ? <Stat emoji="🥇" big={w.topDish} label={`your top-rated dish${w.avgTaste ? ` · avg taste ${w.avgTaste}★ over ${w.dishesRated} dishes` : ''}`} /> : null}
      {w.cities.length ? <View><Text color="muted" style={{ textAlign: 'center' }}>Eaten across {w.cities.join(', ')}</Text></View> : null}
    </Screen>
  );
}
