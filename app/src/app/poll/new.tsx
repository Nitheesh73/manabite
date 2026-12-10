import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { goBack } from '@/lib/nav';
import { Alert } from '@/components/ui/Dialog';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { ToggleRow } from '@/components/ui/Toggle';
import { useActiveGroup } from '@/features/groups/hooks';
import { useCreatePoll, type NewPollOption } from '@/features/polls/hooks';
import { useRestaurants } from '@/features/restaurants/hooks';
import { friendlyError } from '@/lib/errors';
import { normalizeForSearch } from '@/lib/text';
import { usePreferences } from '@/lib/preferences';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

type When = 'none' | 'lunch' | 'tonight' | 'tomorrow' | 'weekend';
type Closes = 'none' | '1h' | '3h' | '24h';

/** Local time for a preset; returns ISO or null. */
function whenToISO(w: When, now = new Date()): string | null {
  const d = new Date(now);
  const at = (h: number) => { d.setHours(h, 0, 0, 0); return d.toISOString(); };
  switch (w) {
    case 'lunch': return at(12);
    case 'tonight': return at(19);
    case 'tomorrow': d.setDate(d.getDate() + 1); return at(19);
    case 'weekend': d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7)); return at(13);
    default: return null;
  }
}
const CLOSES_MS: Record<Closes, number | null> = { none: null, '1h': 3_600_000, '3h': 10_800_000, '24h': 86_400_000 };

interface Opt extends NewPollOption { key: string; display: string }

export default function NewPoll() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useAppTheme();
  const params = useLocalSearchParams<{ restaurantIds?: string }>();
  const { group } = useActiveGroup();
  const city = usePreferences((s) => s.city);
  const places = useRestaurants(group?.id, { cityId: city?.cityId ?? null, sort: 'rating' });
  const create = useCreatePoll();

  const [title, setTitle] = useState(t('poll.defaultTitle'));
  const [picked, setPicked] = useState<string[]>(() => (params.restaurantIds ? params.restaurantIds.split(',').filter(Boolean).slice(0, 10) : []));
  const [custom, setCustom] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [filter, setFilter] = useState('');
  const [when, setWhen] = useState<When>('tonight');
  const [closes, setCloses] = useState<Closes>('3h');
  const [multi, setMulti] = useState(false);

  const byId = useMemo(() => new Map((places.data ?? []).map((p) => [p.id!, p])), [places.data]);
  const options: Opt[] = [
    ...picked.map((id) => {
      const p = byId.get(id);
      // Branch in the label: two branches of one chain must stay tell-apart (and the server rejects duplicate labels).
      const display = p ? `${p.name}${p.branch_name ? ` · ${p.branch_name}` : ''}`.slice(0, 120) : 'Saved place';
      return { key: id, groupRestaurantId: id, label: p ? display : undefined, display };
    }),
    ...custom.map((label) => ({ key: `c:${label}`, label, display: label })),
  ];
  const visible = useMemo(() => {
    const q = normalizeForSearch(filter);
    return (places.data ?? []).filter((p) => !q || normalizeForSearch(`${p.name} ${p.branch_name ?? ''} ${p.neighborhood ?? ''}`).includes(q)).slice(0, 12);
  }, [places.data, filter]);

  const full = options.length >= 10;
  const togglePlace = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : full ? p : [...p, id]));
  const addCustom = () => {
    const v = draft.trim();
    if (!v || full || options.some((o) => o.display.toLowerCase() === v.toLowerCase())) return;
    setCustom((c) => [...c, v]);
    setDraft('');
  };
  const remove = (o: Opt) => (o.groupRestaurantId ? setPicked((p) => p.filter((x) => x !== o.groupRestaurantId)) : setCustom((c) => c.filter((x) => x !== o.label)));

  const submit = () => {
    if (!group) return;
    if (options.length < 2) return Alert.alert(t('poll.needTwo'));
    const ms = CLOSES_MS[closes];
    create.mutate({
      groupId: group.id, title: title.trim() || t('poll.defaultTitle'), cityId: city?.cityId ?? null, allowMultiple: multi,
      scheduledFor: whenToISO(when), closesAt: ms ? new Date(Date.now() + ms).toISOString() : null,
      options: options.map((o) => ({ label: o.label, groupRestaurantId: o.groupRestaurantId })),
    }, {
      onSuccess: (id) => router.replace({ pathname: '/poll/[id]', params: { id } }),
      onError: (e) => Alert.alert(t('poll.createFailed'), friendlyError(e)),
    });
  };

  return (
    <Screen edges={[]}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <IconButton icon="close" label={t('common.cancel')} onPress={() => goBack(router)} />
        <Text variant="heading" accessibilityRole="header" style={{ flex: 1 }}>🍽️ {t('poll.new')}</Text>
      </SafeAreaView>
      <View style={{ gap: spacing.xl }}>
        <TextField label={t('poll.question')} value={title} onChangeText={setTitle} maxLength={120} testID="poll-title" />

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={`${t('poll.options')} (${options.length}/10)`} />
          {options.length ? options.map((o, i) => (
            <Card key={o.key} style={styles.optRow} padded>
              <Text variant="bodyStrong" style={{ flex: 1 }}>{i + 1}. {o.display}</Text>
              <IconButton icon="close-circle" label={`Remove ${o.display}`} onPress={() => remove(o)} color={colors.textMuted} />
            </Card>
          )) : <Text color="muted">{t('poll.optionsHint')}</Text>}
          <View style={styles.addRow}>
            <View style={{ flex: 1 }}>
              <TextField label={t('poll.addIdea')} placeholder={t('poll.addIdeaPlaceholder')} value={draft} onChangeText={setDraft} onSubmitEditing={addCustom} returnKeyType="done" maxLength={120} />
            </View>
            <Button label={t('poll.add')} size="sm" variant="secondary" onPress={addCustom} disabled={!draft.trim() || full} style={{ marginTop: spacing.lg }} />
          </View>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t('poll.fromPlaces')} />
          <TextField label={t('poll.filterPlaces')} value={filter} onChangeText={setFilter} placeholder={city ? city.cityName : ''} />
          {visible.map((p) => {
            const on = picked.includes(p.id!);
            return (
              <Card key={p.id} style={[styles.optRow, on && { borderColor: colors.primary }]} padded>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">{p.name}{p.branch_name ? ` · ${p.branch_name}` : ''}</Text>
                  <Text variant="caption" color="muted">{[p.city_name, p.region_code].filter(Boolean).join(', ')}{p.avg_overall != null ? ` · ★ ${Number(p.avg_overall).toFixed(1)}` : ''}</Text>
                </View>
                <Button label={on ? t('poll.added') : t('poll.add')} size="sm" variant={on ? 'primary' : 'secondary'} onPress={() => togglePlace(p.id!)} disabled={!on && full} />
              </Card>
            );
          })}
          {!places.isLoading && !visible.length ? <Text color="muted">{t('poll.noPlaces')}</Text> : null}
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t('poll.when')} />
          <View style={styles.chips}>
            {(['tonight', 'lunch', 'tomorrow', 'weekend', 'none'] as When[]).map((w) => <Chip key={w} label={t(`poll.whenOpt.${w}`)} selected={when === w} onPress={() => setWhen(w)} />)}
          </View>
          <SectionHeader title={t('poll.closes')} />
          <View style={styles.chips}>
            {(['1h', '3h', '24h', 'none'] as Closes[]).map((c) => <Chip key={c} label={t(`poll.closesOpt.${c}`)} selected={closes === c} onPress={() => setCloses(c)} />)}
          </View>
          <ToggleRow label={t('poll.multi')} hint={t('poll.multiHint')} value={multi} onChange={setMulti} />
        </View>

        <Button label={t('poll.post')} icon="send" onPress={submit} loading={create.isPending} disabled={options.length < 2} testID="poll-submit" />
        <Text variant="caption" color="muted" style={{ textAlign: 'center' }}>{t('poll.postHint')}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  optRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radii.lg },
  addRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
