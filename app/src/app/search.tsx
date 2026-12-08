import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { goBack } from '@/lib/nav';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { ScalePressable } from '@/components/ui/Pressable';
import { RatingBadge } from '@/components/ui/RatingBadge';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useActiveGroup } from '@/features/groups/hooks';
import { useSearch } from '@/features/search/hooks';
import { usePreferences } from '@/lib/preferences';
import { useAppTheme } from '@/theme/ThemeProvider';
import { fonts, radii, spacing } from '@/theme/tokens';

const SUGGESTIONS = ['Biryani', 'Gongura', 'Irani chai', 'Dosa', 'Chicken 65', 'Haleem', 'బిర్యానీ', 'Mirchi bajji'];

export default function Search() {
  const router = useRouter();
  const { colors, accent } = useAppTheme();
  const { group } = useActiveGroup();
  const city = usePreferences((s) => s.city);
  const recent = usePreferences((s) => s.recentSearches);
  const addRecent = usePreferences((s) => s.addRecentSearch);
  const clearRecent = usePreferences((s) => s.clearRecentSearches);
  const [text, setText] = useState('');
  const [debounced, setDebounced] = useState('');
  const [inCity, setInCity] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(text), 200);
    return () => clearTimeout(t);
  }, [text]);
  const results = useSearch(group?.id, debounced, inCity ? city?.cityId : null);

  const open = (r: NonNullable<typeof results.data>[number]) => {
    addRecent(text);
    if (r.kind === 'dish') router.push({ pathname: '/dish/[id]', params: { id: r.id } });
    else router.push({ pathname: '/restaurant/[id]', params: { id: r.id } });
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.bar}>
        <IconButton icon="chevron-back" label="Back" onPress={() => goBack(router)} />
        <View style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput value={text} onChangeText={setText} autoFocus placeholder="Biryani in Dallas, gongura, kodi…" placeholderTextColor={colors.textMuted}
            returnKeyType="search" onSubmitEditing={() => addRecent(text)} accessibilityLabel="Search" autoCorrect={false}
            style={{ flex: 1, color: colors.text, fontFamily: fonts.body, fontSize: 16, minHeight: 44 }} testID="search-input" />
          {text ? <IconButton icon="close-circle" label="Clear search" onPress={() => setText('')} color={colors.textMuted} /> : null}
        </View>
      </View>
      {city ? <View style={{ paddingHorizontal: spacing.lg, flexDirection: 'row' }}><Chip label={`Only ${city.cityName}`} emoji="📍" selected={inCity} onPress={() => setInCity(!inCity)} /></View> : null}
      {debounced.trim().length < 2 ? (
        <View style={{ padding: spacing.lg, gap: spacing.lg }}>
          {recent.length ? (
            <View style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text variant="subheading" style={{ flex: 1 }}>Recent</Text>
                <Button label="Clear" variant="ghost" size="sm" onPress={clearRecent} />
              </View>
              <View style={styles.wrap}>{recent.map((r) => <Chip key={r} emoji="🕘" label={r} onPress={() => setText(r)} />)}</View>
            </View>
          ) : null}
          <View style={{ gap: spacing.sm }}>
            <Text variant="subheading">Try</Text>
            <View style={styles.wrap}>{SUGGESTIONS.map((s) => <Chip key={s} label={s} onPress={() => setText(s)} />)}</View>
          </View>
          <Text variant="caption" color="muted">Search works across restaurant and dish names, cuisines, cities, notes, Telugu script and common spellings (kodi → chicken, chepala → fish).</Text>
        </View>
      ) : results.error ? <ErrorState error={results.error} onRetry={() => results.refetch()} /> : (
        <FlatList
          data={results.data ?? []}
          keyExtractor={(r) => `${r.kind}:${r.id}`}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
          ListEmptyComponent={results.isLoading ? <View style={{ gap: spacing.sm }}>{[0, 1, 2].map((i) => <Skeleton key={i} height={60} radius={radii.md} />)}</View>
            : <EmptyState emoji="🔎" title="No matches" body="Try a dish name, a city, or a different spelling." />}
          renderItem={({ item }) => (
            <ScalePressable onPress={() => open(item)} accessibilityLabel={`${item.kind === 'dish' ? 'Dish' : 'Restaurant'}: ${item.title}, ${item.subtitle ?? ''} ${item.city_name ?? ''}`}
              style={[styles.row, { borderColor: colors.border, backgroundColor: colors.elevated }]}>
              <Text style={{ fontSize: 24 }}>{item.kind === 'dish' ? '🍛' : '🏠'}</Text>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong" numberOfLines={1}>{item.title}</Text>
                <Text variant="caption" color="muted" numberOfLines={1}>{[item.subtitle, item.city_name].filter(Boolean).join(' · ')}</Text>
              </View>
              <RatingBadge avg={item.avg_rating} count={item.rating_count} kind={item.kind === 'dish' ? 'dish' : 'restaurant'} compact />
            </ScalePressable>
          )}
        />
      )}
      {results.isFetching && !results.isLoading ? <View style={[styles.fetching, { backgroundColor: accent }]} /> : null}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  input: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radii.pill, paddingLeft: spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radii.lg, borderWidth: StyleSheet.hairlineWidth },
  fetching: { position: 'absolute', top: 0, left: 0, right: 0, height: 2 },
});
