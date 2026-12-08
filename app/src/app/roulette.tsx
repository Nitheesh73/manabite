import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { goBack } from '@/lib/nav';
import { CityPicker } from '@/components/food/CityPicker';
import { RestaurantCard } from '@/components/food/RestaurantCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useSystemCollection } from '@/features/collections/hooks';
import { useActiveGroup } from '@/features/groups/hooks';
import { useCategories, useRestaurants, type RestaurantCard as Place } from '@/features/restaurants/hooks';
import { directionsUrl } from '@/lib/geo';
import { usePreferences } from '@/lib/preferences';
import { pickLabel } from '@/lib/mealTime';
import { rouletteCandidates, rouletteWeight, weightedPick } from '@/lib/roulette';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

type Source = 'all' | 'wishlist' | 'untried' | 'loved';
const QUICK = ['biryani', 'andhra', 'hyderabadi', 'dosa', 'indo_chinese', 'chicken_starters', 'indian_street_food', 'desserts'];

/** Decelerating reel: delays grow so the spin feels like it is slowing down. */
const TICKS = [60, 60, 70, 70, 80, 90, 100, 120, 140, 170, 210, 260, 320];

export default function Roulette() {
  const { t } = useTranslation();
  const router = useRouter();
  const { accent, reduceMotion } = useAppTheme();
  const { group } = useActiveGroup();
  const city = usePreferences((s) => s.city);
  const setCity = usePreferences((s) => s.setCity);
  const [picker, setPicker] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [source, setSource] = useState<Source>('all');
  const [skipRecent, setSkipRecent] = useState(true);
  const [reel, setReel] = useState<string | null>(null);
  const [result, setResult] = useState<Place | null>(null);
  const [spinning, setSpinning] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const seen = useRef<Set<string>>(new Set());

  const places = useRestaurants(group?.id, { cityId: city?.cityId ?? null, limit: 500 });
  const categories = useCategories(group?.id);
  const wishlist = useSystemCollection(group?.id, 'wishlist');
  const wishIds = useMemo(() => new Set((wishlist.data?.items ?? []).map((i) => i.group_restaurant_id).filter((x): x is string => !!x)), [wishlist.data]);

  const pool = useMemo(() => rouletteCandidates(places.data ?? [], {
    categoryId: category,
    onlyIds: source === 'wishlist' ? wishIds : null,
    untriedOnly: source === 'untried',
    minRating: source === 'loved' ? 4 : null,
    skipVisitedWithinDays: skipRecent ? 14 : null,
  }), [places.data, category, source, wishIds, skipRecent]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const spin = () => {
    if (!pool.length || spinning) return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    // Avoid repeating the same pick until every option has had a turn.
    const fresh = pool.filter((p) => !seen.current.has(p.id!));
    const from = fresh.length ? fresh : pool;
    if (!fresh.length) seen.current.clear();
    const winner = weightedPick(from, rouletteWeight)!;
    seen.current.add(winner.id!);
    setResult(null);
    if (reduceMotion || pool.length === 1) {
      setReel(winner.name);
      setResult(winner);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }
    setSpinning(true);
    let at = 0;
    TICKS.forEach((d, i) => {
      at += d;
      timers.current.push(setTimeout(() => {
        const last = i === TICKS.length - 1;
        setReel(last ? winner.name : pool[Math.floor(Math.random() * pool.length)]!.name);
        if (last) {
          setResult(winner);
          setSpinning(false);
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else void Haptics.selectionAsync();
      }, at));
    });
  };

  const pollWithThis = () => {
    if (!result) return;
    const others = pool.filter((p) => p.id !== result.id).sort((a, b) => rouletteWeight(b) - rouletteWeight(a)).slice(0, 2);
    router.push({ pathname: '/poll/new', params: { restaurantIds: [result, ...others].map((p) => p.id).join(',') } });
  };

  const quick = (categories.data ?? []).filter((c) => c.group_id === null && QUICK.includes(c.slug));
  const sources: { key: Source; label: string }[] = [
    { key: 'all', label: t('roulette.src.all') }, { key: 'loved', label: t('roulette.src.loved') },
    { key: 'wishlist', label: t('roulette.src.wishlist') }, { key: 'untried', label: t('roulette.src.untried') },
  ];

  return (
    <Screen edges={[]}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <IconButton icon="chevron-back" label="Back" onPress={() => goBack(router)} />
        <Text variant="heading" accessibilityRole="header" style={{ flex: 1 }}>🎲 {t('roulette.title')}</Text>
      </SafeAreaView>
      <View style={{ gap: spacing.lg }}>
        <Chip label={city ? `📍 ${city.cityName}${city.regionCode ? `, ${city.regionCode}` : ''}` : `📍 ${t('roulette.allCities')}`} onPress={() => setPicker(true)} />
        <View style={styles.chips}>{sources.map((s) => <Chip key={s.key} label={s.label} selected={source === s.key} onPress={() => setSource(s.key)} />)}</View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          <Chip label={t('roulette.anyCuisine')} selected={!category} onPress={() => setCategory(null)} />
          {quick.map((c) => <Chip key={c.id} label={c.name} emoji={c.emoji} selected={category === c.id} onPress={() => setCategory(category === c.id ? null : c.id)} />)}
        </ScrollView>
        <Chip label={t('roulette.skipRecent')} selected={skipRecent} onPress={() => setSkipRecent((v) => !v)} />

        <Card style={[styles.reel, { borderColor: accent }]} accessibilityLiveRegion="polite" accessible
          accessibilityLabel={result ? t('roulette.resultA11y', { name: result.name }) : spinning ? t('roulette.spinning') : t('roulette.ready', { count: pool.length })}>
          {reel ? (
            <Animated.View key={reel + String(!!result)} entering={result && !reduceMotion ? ZoomIn.springify() : FadeIn.duration(60)}>
              <Text variant="title" style={{ textAlign: 'center' }} numberOfLines={2}>{result ? '🎉 ' : ''}{reel}</Text>
            </Animated.View>
          ) : (
            <Text color="muted" style={{ textAlign: 'center' }}>{t('roulette.ready', { count: pool.length })}</Text>
          )}
        </Card>

        {pool.length ? (
          <Button label={result ? t('roulette.again') : t('roulette.spin')} icon="shuffle" onPress={spin} loading={spinning} testID="roulette-spin" />
        ) : !places.isLoading ? (
          <EmptyState emoji="🤷" title={t('roulette.emptyTitle')} body={t('roulette.emptyBody')}
            action={{ label: t('roulette.reset'), onPress: () => { setCategory(null); setSource('all'); setSkipRecent(false); } }} />
        ) : null}

        {result ? (
          <Animated.View entering={FadeIn.delay(reduceMotion ? 0 : 150)} style={{ gap: spacing.md }}>
            <SectionHeader title={pickLabel(new Date())} />
            <RestaurantCard item={result} />
            <View style={styles.chips}>
              <Button label={t('common.directions')} icon="navigate" size="sm" variant="secondary"
                onPress={() => void Linking.openURL(directionsUrl({ ...result, name: result.name ?? '' }, Platform.OS === 'ios' ? 'apple' : 'google'))} />
              {pool.length > 1 ? <Button label={t('roulette.poll')} icon="people" size="sm" onPress={pollWithThis} /> : null}
            </View>
            <Text variant="caption" color="muted">{t('roulette.fairness')}</Text>
          </Animated.View>
        ) : null}
      </View>
      <CityPicker visible={picker} onClose={() => setPicker(false)} onSelect={setCity} allowAll />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  reel: { minHeight: 120, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderRadius: radii.xl },
});
