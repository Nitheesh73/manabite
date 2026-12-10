import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { ScalePressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

const ACTIONS: { label: string; icon: keyof typeof Ionicons.glyphMap; href: Href; id: string }[] = [
  { id: 'place', label: 'Save a place', icon: 'restaurant', href: '/add/restaurant' },
  { id: 'dish', label: 'Add a dish', icon: 'fast-food', href: '/add/dish' },
  { id: 'poll', label: 'Em Tindam?', icon: 'help-circle', href: '/poll/new' },
  { id: 'nearby', label: 'Eat near me', icon: 'navigate', href: '/nearby' },
  { id: 'fun', label: 'Fun corner', icon: 'sparkles', href: '/fun' },
  { id: 'games', label: 'Game night', icon: 'game-controller', href: '/games' },
  { id: 'surprise', label: 'Surprise me', icon: 'dice', href: '/roulette' },
  { id: 'invite', label: 'Invite friends', icon: 'person-add', href: '/settings/group' },
];


/** Every action visible at once: a 4-column grid instead of a sideways scroller that hid half of them. */
export function QuickActions() {
  const router = useRouter();
  const { colors, accent } = useAppTheme();
  const [width, setWidth] = useState(0);
  // 4 across on phones; all 7 in one row once there's room (fold, tablet, laptop).
  const cols = width >= 560 ? ACTIONS.length : 4;
  const tile = width ? Math.floor((width - 2 - spacing.sm * (cols - 1)) / cols) : 0;
  return (
    <View onLayout={(e) => { const v = e.nativeEvent.layout.width; if (v > 0) setWidth(v); }}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginHorizontal: spacing.lg, marginBottom: spacing.md }}>
      {tile ? ACTIONS.map((a) => (
        <ScalePressable key={a.id} onPress={() => router.push(a.href)} accessibilityLabel={a.label} testID={`quick-${a.id}`}
          style={{ width: tile, alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.md, paddingHorizontal: 2, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: `${accent}26` }}>
            <Ionicons name={a.icon} size={20} color={accent} />
          </View>
          <Text variant="micro" center numberOfLines={2}>{a.label}</Text>
        </ScalePressable>
      )) : null}
    </View>
  );
}
