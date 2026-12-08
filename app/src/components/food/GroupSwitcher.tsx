import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useActiveGroup } from '@/features/groups/hooks';
import { usePreferences } from '@/lib/preferences';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

/** Tap the group name to switch groups. Chat, polls, places and reviews are all scoped to the active group. */
export function GroupSwitcher() {
  const { group, groups } = useActiveGroup();
  const setActive = usePreferences((s) => s.setActiveGroup);
  const router = useRouter();
  const { colors } = useAppTheme();
  const [open, setOpen] = useState(false);
  if (!group) return null;
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`Group: ${group.name}. Switch group`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }} testID="group-switcher">
        <Text variant="heading" numberOfLines={1} style={{ flexShrink: 1 }}>{group.name}</Text>
        <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'flex-end' }} onPress={() => setOpen(false)}>
          <Pressable style={{ backgroundColor: colors.surface, padding: spacing.lg, gap: spacing.sm, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl }}>
            <Text variant="subheading">Your groups</Text>
            {groups.map((g) => (
              <Pressable key={g.id} accessibilityRole="button" onPress={() => { setActive(g.id); setOpen(false); }}
                style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderRadius: radii.md, backgroundColor: g.id === group.id ? colors.surfaceAlt : 'transparent' }}>
                <Text style={{ flex: 1 }} variant={g.id === group.id ? 'bodyStrong' : 'body'}>{g.name}</Text>
                {g.id === group.id ? <Ionicons name="checkmark" size={20} color={colors.text} /> : null}
              </Pressable>
            ))}
            <View style={{ height: spacing.sm }} />
            <Button label="Create or join another group" icon="add-circle-outline" variant="secondary" onPress={() => { setOpen(false); router.push('/settings/group'); }} />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
