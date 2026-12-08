import { StyleSheet, View } from 'react-native';
import { spacing } from '@/theme/tokens';
import { friendlyError } from '@/lib/errors';
import { Button } from './Button';
import { Text } from './Text';
import { Illustration, artFor } from './Illustration';
import { SteamingBowl } from '../motion/SteamingBowl';

export function EmptyState({ emoji = '🍽️', title, body, action }: { emoji?: string; title: string; body?: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={styles.wrap} accessibilityRole="summary">
      {artFor(emoji) ? <Illustration name={artFor(emoji)!} /> : <Text style={styles.emoji} accessibilityElementsHidden importantForAccessibility="no">{emoji}</Text>}
      <Text variant="heading" center>{title}</Text>
      {body ? <Text color="muted" center>{body}</Text> : null}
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
  return (
    <View style={styles.wrap} accessibilityRole="progressbar" accessibilityLabel={label}>
      <SteamingBowl />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxxl, gap: spacing.sm, flexGrow: 1 },
  emoji: { fontSize: 56, lineHeight: 68 },
});
