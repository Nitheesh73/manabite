import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { ScrollView, View } from 'react-native';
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
  { id: 'surprise', label: 'Surprise me', icon: 'dice', href: '/roulette' },
  { id: 'invite', label: 'Invite friends', icon: 'person-add', href: '/settings/group' },
];

export function QuickActions() {
  const router = useRouter();
  const { colors, accent } = useAppTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}>
      {ACTIONS.map((a) => (
        <ScalePressable key={a.id} onPress={() => router.push(a.href)} accessibilityLabel={a.label} testID={`quick-${a.id}`}
          style={{ width: 84, alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.md, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: `${accent}26` }}>
            <Ionicons name={a.icon} size={20} color={accent} />
          </View>
          <Text variant="micro" center numberOfLines={2}>{a.label}</Text>
        </ScalePressable>
      ))}
    </ScrollView>
  );
}
