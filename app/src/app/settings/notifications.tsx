import { useState } from 'react';
import { Alert } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { ToggleRow } from '@/components/ui/Toggle';
import { enablePush } from '@/features/notifications/push';
import { useMyProfile, useUpdateProfile } from '@/features/profile/hooks';
import { parseSettings, TOGGLE_KEYS, type NotificationSettings, type ToggleKey } from '@/lib/notifications';
import { spacing } from '@/theme/tokens';

const LABELS: Record<ToggleKey, [string, string]> = {
  mentions: ['Mentions', 'When someone @mentions you'],
  replies: ['Replies', 'When someone replies to your message'],
  recommendations: ['New places', 'When a friend saves a restaurant'],
  polls: ['Em Tindam? polls', 'New polls and results'],
  invitations: ['Group invites & requests', 'Joining and approvals'],
};

export default function NotificationSettingsScreen() {
  const profile = useMyProfile();
  const update = useUpdateProfile();
  const s = parseSettings(profile.data?.notification_settings);
  const [busy, setBusy] = useState(false);
  const save = (patch: Partial<NotificationSettings>) => update.mutate({ notification_settings: { ...s, ...patch } });
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  const turnOn = async () => {
    setBusy(true);
    try {
      const r = await enablePush();
      Alert.alert(r === 'granted' ? 'Push notifications on' : r === 'denied' ? 'Notifications are off' : 'Not available here',
        r === 'granted' ? 'This device will get your group updates.' : r === 'denied' ? 'Turn them on for ManaBite in your phone settings.' : 'Push needs a real phone with a development or store build.');
    } catch { Alert.alert('Couldn’t turn on push', 'Please try again in a moment.'); } finally { setBusy(false); }
  };

  return (
    <Screen edges={[]}>
      <Card style={{ gap: spacing.md }}>
        <Text variant="subheading">Push on this phone</Text>
        <Text variant="caption" color="muted">We only ask for permission when you tap this. You can turn it off any time in phone settings.</Text>
        <Button label="Turn on push notifications" icon="notifications" onPress={() => void turnOn()} loading={busy} />
      </Card>
      <Card style={{ gap: spacing.sm }}>
        <Text variant="subheading">What to notify me about</Text>
        {TOGGLE_KEYS.map((k) => <ToggleRow key={k} label={LABELS[k][0]} hint={LABELS[k][1]} value={s[k]} onChange={(v) => save({ [k]: v })} />)}
      </Card>
      <Card style={{ gap: spacing.md }}>
        <Text variant="subheading">Privacy</Text>
        <ToggleRow label="Show previews on lock screen" hint="Off: pushes say only “New activity in your group”. Review text is never sent in a push." value={s.show_previews} onChange={(v) => save({ show_previews: v })} />
        <Text>Quiet hours</Text>
        <Text variant="caption" color="muted">Pushes are held back (still in your inbox). Timezone: {tz}</Text>
        <Chip label="Off" selected={!s.quiet_hours} onPress={() => save({ quiet_hours: null })} />
        <Chip label="10 PM – 7 AM" selected={s.quiet_hours?.start === '22:00'} onPress={() => save({ quiet_hours: { start: '22:00', end: '07:00', tz } })} />
        <Chip label="11 PM – 8 AM" selected={s.quiet_hours?.start === '23:00'} onPress={() => save({ quiet_hours: { start: '23:00', end: '08:00', tz } })} />
      </Card>
    </Screen>
  );
}
