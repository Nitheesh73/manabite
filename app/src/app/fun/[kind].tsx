import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Share, View } from 'react-native';
import { goBack } from '@/lib/nav';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Alert, toast } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import { ScalePressable } from '@/components/ui/Pressable';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { Suggestions } from '@/components/ui/Suggestions';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/features/auth/AuthProvider';
import { useActiveGroup } from '@/features/groups/hooks';
import { useCreatePoll } from '@/features/polls/hooks';
import { useCategories, useRestaurants, useTopDishes } from '@/features/restaurants/hooks';
import { useVisits } from '@/features/visits/hooks';
import { celebrate } from '@/lib/celebrate';
import { friendlyError } from '@/lib/errors';
import { buildPassport, HOME_DISHES, matchAmmaDish, MOVIE_MOODS, moviePairing, oweLine, passportTitle, pickContenders, splitBill, suggest, US_STATES, weekKey } from '@/lib/fun';
import { spacing } from '@/theme/tokens';

const TITLES: Record<string, string> = { amma: "Amma's Kitchen Match", battle: 'Biryani Battle', passport: 'Food Passport', movie: 'Movie-night snacks', bill: 'Bill Settle' };

export default function FunKind() {
  const { kind } = useLocalSearchParams<{ kind: string }>();
  const router = useRouter();
  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => goBack(router)} />
        <Text variant="title" style={{ flex: 1 }} accessibilityRole="header">{TITLES[kind ?? ''] ?? 'Fun corner'}</Text>
      </View>
      {kind === 'amma' ? <Amma /> : kind === 'battle' ? <Battle /> : kind === 'passport' ? <Passport /> : kind === 'movie' ? <Movie /> : kind === 'bill' ? <Bill /> : <Text>Nothing here.</Text>}
    </Screen>
  );
}

function Amma() {
  const { group } = useActiveGroup();
  const router = useRouter();
  const dishes = useTopDishes(group?.id, { limit: 300 });
  const [q, setQ] = useState('');
  const results = useMemo(() => matchAmmaDish(q, (dishes.data ?? []).map((d) => ({ id: d.id, name: d.name, restaurant_name: d.restaurant_name, avg_taste: d.avg_taste, review_count: d.review_count, group_restaurant_id: d.group_restaurant_id, reminds_of_home: d.reminds_of_home }))), [q, dishes.data]);
  const hints = useMemo(() => suggest(q, [...HOME_DISHES, ...(dishes.data ?? []).map((d) => d.name)]), [q, dishes.data]);
  return (
    <>
      <Text color="muted">What does Amma make that you miss? Type the dish (pesarattu, pulihora, gongura...) and we will look through what your friends have rated.</Text>
      <TextField label="Home dish" value={q} onChangeText={setQ} placeholder="e.g. pesarattu upma" autoCorrect={false} />
      <Suggestions items={hints} onPick={setQ} emoji="🍲" />
      {q.trim() && !results.length ? <Text color="muted">No close match yet. Be the first to add one: nothing beats Amma, but we can try!</Text> : null}
      {results.map(({ dish }) => (
        <ScalePressable key={dish.id} accessibilityLabel={`${dish.name} at ${dish.restaurant_name}`} onPress={() => router.push({ pathname: '/restaurant/[id]', params: { id: dish.group_restaurant_id } })}>
          <Card>
            <Text variant="subheading">{dish.name}</Text>
            <Text variant="caption" color="muted">{dish.restaurant_name}{dish.avg_taste ? ` · taste ${dish.avg_taste.toFixed(1)}` : ''}{dish.reminds_of_home ? ' · reminds friends of home 🏠' : ''}</Text>
          </Card>
        </ScalePressable>
      ))}
    </>
  );
}

function Battle() {
  const { group } = useActiveGroup();
  const router = useRouter();
  const dishes = useTopDishes(group?.id, { limit: 300 });
  const create = useCreatePoll();
  const week = weekKey();
  const pair = useMemo(() => {
    const by = new Map<string, { id: string; name: string; rating: number; reviews: number }>();
    for (const d of dishes.data ?? []) {
      if (!/biryani|biriyani|dum/i.test(d.name) || !d.avg_taste) continue;
      const cur = by.get(d.group_restaurant_id);
      if (!cur || d.avg_taste > cur.rating) by.set(d.group_restaurant_id, { id: d.group_restaurant_id, name: d.restaurant_name, rating: d.avg_taste, reviews: d.review_count ?? 0 });
    }
    return pickContenders([...by.values()], week);
  }, [dishes.data, week]);
  if (!pair) return <Text color="muted">Need at least two restaurants with a rated biryani. Add some biryani reviews and come back for the fight! 🍚</Text>;
  const start = async () => {
    try {
      if (!group) return;
      const id = await create.mutateAsync({ groupId: group.id, title: `Biryani Battle ${week}: ${pair[0].name} vs ${pair[1].name}`, options: pair.map((p) => ({ groupRestaurantId: p.id })), closesAt: new Date(Date.now() + 48 * 3600000).toISOString() });
      celebrate('success');
      router.replace({ pathname: '/poll/[id]', params: { id: String(id) } });
    } catch (e) { Alert.alert("Couldn't start the battle", friendlyError(e)); }
  };
  return (
    <>
      <Text color="muted">This week's contenders, picked from your group's best-rated biryanis. Everyone sees the same pair.</Text>
      <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
        {pair.map((p, i) => (
          <Card key={p.id} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontSize: 36 }}>{i ? '🍛' : '🍚'}</Text>
            <Text variant="subheading" style={{ textAlign: 'center' }}>{p.name}</Text>
            <Text variant="caption" color="muted">taste {p.rating.toFixed(1)}</Text>
          </Card>
        ))}
      </View>
      <Button label="Start the battle (48h vote)" onPress={() => void start()} loading={create.isPending} />
    </>
  );
}

function Passport() {
  const { group } = useActiveGroup();
  const { userId } = useAuth();
  const visits = useVisits(group?.id, userId, 'mine');
  const places = useRestaurants(group?.id);
  const cats = useCategories(group?.id);
  const stamps = useMemo(() => {
    const indian = new Set((cats.data ?? []).filter((c) => c.kind === 'cuisine' && /indian|telugu|andhra|hyderabad|south|biryani|desi/i.test(c.name)).map((c) => c.id));
    return buildPassport(
      (visits.data ?? []).map((v) => ({ restaurantId: v.group_restaurant_id, visited_on: v.visited_on })),
      (places.data ?? []).map((p) => ({ id: p.id, region_code: p.region_code, city_name: p.city_name, isIndian: (p.category_ids ?? []).some((c) => indian.has(c)) })),
    );
  }, [visits.data, places.data, cats.data]);
  return (
    <>
      <Text variant="heading">{passportTitle(stamps.length)}</Text>
      <Text color="muted">{stamps.length} of 50 states. Stamps come only from visits you logged at Indian restaurants.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        {stamps.map((s) => (
          <Card key={s.region} style={{ width: '47%', alignItems: 'center', borderStyle: 'dashed' }}>
            <Text style={{ fontSize: 28 }}>🛂</Text>
            <Text variant="subheading">{US_STATES[s.region] ?? s.region}</Text>
            <Text variant="caption" color="muted">{s.cities.join(', ')} · {s.visits} {s.visits === 1 ? 'visit' : 'visits'}</Text>
          </Card>
        ))}
      </View>
    </>
  );
}

function Movie() {
  const { group } = useActiveGroup();
  const restaurants = useRestaurants(group?.id, { sort: 'rating' });
  const [mood, setMood] = useState('');
  const p = useMemo(() => (mood.trim() ? moviePairing(mood) : null), [mood]);
  const pick = useMemo(() => (p ? (restaurants.data ?? []).find((r) => (r.avg_overall ?? 0) > 0) : null), [p, restaurants.data]);
  return (
    <>
      <Text color="muted">Type the movie or the mood: mass, comedy, family, horror, lazy...</Text>
      <TextField label="Movie or mood" value={mood} onChangeText={setMood} placeholder="e.g. mass action night" autoCorrect={false} />
      <Suggestions items={mood.trim() ? suggest(mood, MOVIE_MOODS) : MOVIE_MOODS} onPick={setMood} emoji="🎬" />
      {p ? (
        <Card style={{ gap: spacing.sm }}>
          <Text variant="heading">{p.vibe} 🍿</Text>
          <Text>{p.snacks.join('  ·  ')}</Text>
          <Text color="muted" style={{ fontStyle: 'italic' }}>{p.line}</Text>
          {pick ? <Text variant="caption" color="muted">Order from your group's top pick: {pick.name}</Text> : null}
          <Button label="Share with the group" variant="secondary" onPress={() => void Share.share({ message: `Movie night: ${p.vibe}! Snacks: ${p.snacks.join(', ')}. ${p.line}` })} />
        </Card>
      ) : null}
    </>
  );
}

function Bill() {
  const [rows, setRows] = useState([{ name: '', paid: '' }, { name: '', paid: '' }]);
  const people = rows.map((r, i) => ({ name: r.name.trim() || `Friend ${i + 1}`, paid: Math.max(0, parseFloat(r.paid) || 0) }));
  const s = splitBill(people);
  const set = (i: number, k: 'name' | 'paid', v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <>
      <Text color="muted">Enter what each person paid (0 if nothing). We split it evenly. Tracking only, no payments happen here.</Text>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 2 }}><TextField label={`Person ${i + 1}`} value={r.name} onChangeText={(v) => set(i, 'name', v)} /></View>
          <View style={{ flex: 1 }}><TextField label="Paid $" keyboardType="decimal-pad" value={r.paid} onChangeText={(v) => set(i, 'paid', v)} /></View>
        </View>
      ))}
      <Button label="Add person" variant="secondary" onPress={() => setRows((r) => (r.length < 20 ? [...r, { name: '', paid: '' }] : r))} />
      {s.total > 0 ? (
        <Card style={{ gap: spacing.xs }}>
          <Text variant="subheading">Total ${s.total.toFixed(2)} · each ${s.share.toFixed(2)}</Text>
          {s.transfers.map((t, i) => <Text key={i}>{t.from} pays {t.to} ${t.amount.toFixed(2)}</Text>)}
          {s.biggestOwer ? <Text color="muted" style={{ fontStyle: 'italic', marginTop: spacing.sm }}>{oweLine(s.biggestOwer.name, s.biggestOwer.owes, Math.round(s.total))}</Text> : <Text color="muted">All square. Mass! 🎉</Text>}
          <Button label="Share summary" variant="secondary" onPress={() => { void Share.share({ message: s.transfers.map((t) => `${t.from} pays ${t.to} $${t.amount.toFixed(2)}`).join('\n') || 'All square!' }); toast('Shared', 'success'); }} />
        </Card>
      ) : null}
    </>
  );
}
