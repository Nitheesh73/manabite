import { StyleSheet, View } from 'react-native';
import { spacing } from '@/theme/tokens';
import { friendlyError } from '@/lib/errors';
import { Button } from './Button';
import { Text } from './Text';
import { Illustration, artFor } from './Illustration';
import { useState } from 'react';
import { cinemaLine } from '@/lib/cinemaLines';
import { SteamingBowl } from '../motion/SteamingBowl';

export function EmptyState({ emoji = '🍽️', title, body, action }: { emoji?: string; title: string; body?: string; action?: { label: string; onPress: () => void } }) {
  const [quip] = useState(() => cinemaLine('empty'));
  return (
    <View style={styles.wrap} accessibilityRole="summary">
      {artFor(emoji) ? <Illustration name={artFor(emoji)!} /> : <Text style={styles.emoji} accessibilityElementsHidden importantForAccessibility="no">{emoji}</Text>}
      <Text variant="heading" center>{title}</Text>
      {body ? <Text color="muted" center>{body}</Text> : null}
      <Text variant="caption" color="muted" center style={{ fontStyle: 'italic', paddingHorizontal: 4 }}>{`${quip} `}</Text>
      {action ? <Button label={action.label} onPress={action.onPress} style={{ marginTop: spacing.md }} /> : null}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <View style={styles.wrap} accessibilityRole="alert">
      <Illustration name="chai" />
      <Text variant="heading" center>That didn't load</Text>
      <Text color="muted" center>{friendlyError(error)}</Text>
      {onRetry ? <Button label="Try again" icon="refresh" variant="secondary" onPress={onRetry} style={{ marginTop: spacing.md }} /> : null}
    </View>
  );
}

export function LoadingState({ label = 'Loading' }: { label?: string }) {
  const [line] = useState(() => cinemaLine('loading'));
  return (
    <View style={styles.wrap} accessibilityRole="progressbar" accessibilityLabel={label}>
      <SteamingBowl />
      <Text variant="caption" color="muted" center>{line}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxxl, gap: spacing.sm, flexGrow: 1 },
  emoji: { fontSize: 56, lineHeight: 68 },
});
