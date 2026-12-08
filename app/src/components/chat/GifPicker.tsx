import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, TextInput, View } from 'react-native';
import { Modal } from '@/components/ui/Modal';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconButton } from '@/components/ui/IconButton';
import { Text } from '@/components/ui/Text';
import { GIF_KEY, searchGifs, type Gif } from '@/lib/gif';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

export function GifPicker({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (url: string) => void }) {
  const { colors } = useAppTheme();
  const [q, setQ] = useState('');
  const [gifs, setGifs] = useState<Gif[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let live = true;
    const t = setTimeout(async () => {
      setBusy(true); setError(null);
      try { const r = await searchGifs(q); if (live) setGifs(r); } catch (e) { if (live) setError((e as Error).message); } finally { if (live) setBusy(false); }
    }, q ? 350 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [q, visible]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md }}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: radii.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: spacing.md }}>
            <TextInput value={q} onChangeText={setQ} placeholder="Search GIFs" placeholderTextColor={colors.textMuted} autoFocus accessibilityLabel="Search GIFs"
              style={{ flex: 1, color: colors.text, paddingVertical: 10 }} />
          </View>
          <IconButton icon="close" label="Close GIF search" onPress={onClose} />
        </View>
        {!GIF_KEY ? <Text color="muted" center style={{ padding: spacing.xl }}>GIFs are not set up in this build.</Text> : error ? <Text color="muted" center style={{ padding: spacing.xl }}>{error}</Text> : (
          <FlatList data={gifs} numColumns={2} keyExtractor={(g) => g.id} columnWrapperStyle={{ gap: spacing.sm }} contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}
            ListEmptyComponent={busy ? <ActivityIndicator style={{ margin: spacing.xl }} /> : <Text color="muted" center>No GIFs found.</Text>}
            renderItem={({ item }) => (
              <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel="Send this GIF" onPress={() => { onPick(item.url); onClose(); }}>
                <Image source={{ uri: item.preview }} style={{ width: '100%', aspectRatio: item.width / item.height || 1, borderRadius: radii.md, backgroundColor: colors.surfaceAlt }} contentFit="cover" />
              </Pressable>
            )} />
        )}
        <Text variant="micro" color="muted" center style={{ padding: spacing.sm }}>Powered by KLIPY</Text>
      </SafeAreaView>
    </Modal>
  );
}
