import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';
import { goBack } from '@/lib/nav';
import { Card } from '@/components/ui/Card';
import { IconButton } from '@/components/ui/IconButton';
import { ScalePressable } from '@/components/ui/Pressable';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { spacing } from '@/theme/tokens';

export const FUN: { kind: string; emoji: string; title: string; sub: string }[] = [
  { kind: 'amma', emoji: '👩‍🍳', title: "Amma's Kitchen Match", sub: 'Name a home dish, find the closest bite your friends rated' },
  { kind: 'battle', emoji: '🥊', title: 'Biryani Battle', sub: 'Two contenders, one vote, one winner' },
  { kind: 'passport', emoji: '🛂', title: 'Food Passport', sub: 'Stamps for every state where you ate desi' },
  { kind: 'movie', emoji: '🎬', title: 'Movie-night snacks', sub: 'Tell us the mood, get the snack combo' },
  { kind: 'bill', emoji: '🧾', title: 'Bill Settle', sub: 'Split the bill, find out who owes the most' },
];

export default function FunHub() {
  const router = useRouter();
  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => goBack(router)} />
        <Text variant="title" style={{ flex: 1 }} accessibilityRole="header">Fun corner</Text>
      </View>
      <ScalePressable onPress={() => router.push('/games')} accessibilityLabel="Game night: Masala Match, Chili Bomb, Dosa Dash">
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 2, borderColor: '#E9A919' }}>
          <Text style={{ fontSize: 32 }}>🎲</Text>
          <View style={{ flex: 1 }}>
            <Text variant="subheading">Game night (live with friends)</Text>
            <Text variant="caption" color="muted">Masala Match, Chili Bomb and Dosa Dash</Text>
          </View>
        </Card>
      </ScalePressable>
      {FUN.map((f) => (
        <ScalePressable key={f.kind} onPress={() => router.push(`/fun/${f.kind}` as Href)} accessibilityLabel={f.title}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <Text style={{ fontSize: 32 }}>{f.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text variant="subheading">{f.title}</Text>
              <Text variant="caption" color="muted">{f.sub}</Text>
            </View>
          </Card>
        </ScalePressable>
      ))}
    </Screen>
  );
}
