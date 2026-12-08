import { Pressable, ScrollView, View } from 'react-native';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

interface Cat { id: string; name: string; emoji: string | null }

/** Compact bottom sheet for picking one or many categories without a long inline list. */
export function CategorySheet({ visible, onClose, title = 'Choose cuisines', cats, selected, onToggle }: {
  visible: boolean; onClose: () => void; title?: string; cats: Cat[]; selected: string[]; onToggle: (id: string) => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }} onPress={onClose}>
        <Pressable style={{ maxHeight: '70%', backgroundColor: colors.surface, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl, padding: spacing.lg, gap: spacing.md }}>
          <Text variant="heading">{title}</Text>
          <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingBottom: spacing.md }}>
            {cats.map((c) => <Chip key={c.id} label={c.name} emoji={c.emoji} selected={selected.includes(c.id)} onPress={() => onToggle(c.id)} />)}
          </ScrollView>
          <View><Button label={selected.length ? `Done (${selected.length})` : 'Done'} onPress={onClose} /></View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
