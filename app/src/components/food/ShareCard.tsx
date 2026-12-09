import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import { useRef, useState, type ComponentRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Modal } from '@/components/ui/Modal';
import { Alert } from '@/components/ui/Dialog';
import { SafeAreaView } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';
import { Logo } from '../brand/Logo';
import { FoodArt } from './FoodArt';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';
import { ToggleRow } from '../ui/Toggle';
import type { DishCard } from '@/features/restaurants/hooks';
import { shareText } from '@/lib/share';
import { palette, radii, spacing } from '@/theme/tokens';
import { useAppTheme } from '@/theme/ThemeProvider';

/** Shareable food card. Contains only dish, restaurant, city/state, rating and
 *  ManaBite branding by default; friend names and notes are opt-in. */
export function ShareCardSheet({ visible, onClose, dish, photoUrl }: { visible: boolean; onClose: () => void; dish: DishCard; photoUrl: string | null }) {
  const { colors } = useAppTheme();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [withNote, setWithNote] = useState(false);
  const [withPhoto, setWithPhoto] = useState(!!photoUrl);
  const [busy, setBusy] = useState(false);

  const share = async () => {
    if (Platform.OS === 'web') {
      // Browsers can't snapshot the card into an image, so share the same details as text.
      const rating = dish.review_count ? `★ ${Number(dish.avg_taste).toFixed(1)} from ${dish.review_count} friends` : '';
      const where = [dish.restaurant_name, dish.city_name, dish.region_code].filter(Boolean).join(', ');
      const tip = withNote && dish.recommended_mods ? `Tip: ${dish.recommended_mods}` : '';
      await shareText([`${dish.name} at ${where}`, rating, tip, 'Shared from ManaBite'].filter(Boolean).join('\n'));
      onClose();
      return;
    }
    setBusy(true);
    try {
      const uri = await captureRef(ref as never, { format: 'png', quality: 1, result: 'tmpfile' });
      if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device');
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: `Share ${dish.name}` });
    } catch (e) {
      Alert.alert("Couldn't share", (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, padding: spacing.lg, gap: spacing.lg }}>
        <Text variant="title">Share card preview</Text>
        <View ref={ref} collapsable={false} style={styles.card}>
          {withPhoto && photoUrl ? <Image source={{ uri: photoUrl }} style={styles.photo} contentFit="cover" /> : <View style={styles.photo}><FoodArt seed={dish.name} kind="dish" /></View>}
          <View style={{ padding: spacing.lg, gap: 6 }}>
            <Text variant="title" style={{ color: palette.charcoal[900] }}>{dish.name}</Text>
            <Text style={{ color: palette.charcoal[700] }}>{dish.restaurant_name}{dish.branch_name ? ` · ${dish.branch_name}` : ''}</Text>
            <Text variant="caption" style={{ color: palette.charcoal[500] }}>{[dish.city_name, dish.region_code].filter(Boolean).join(', ')}</Text>
            {dish.review_count ? <Text variant="heading" style={{ color: palette.chili[600] }}>★ {Number(dish.avg_taste).toFixed(1)} <Text variant="caption" style={{ color: palette.charcoal[500] }}>from {dish.review_count} friends</Text></Text> : null}
            {withNote && dish.recommended_mods ? <Text style={{ color: palette.charcoal[700] }}>💡 {dish.recommended_mods}</Text> : null}
            <View style={styles.brand}><Logo size={22} animated={false} /><Text variant="caption" style={{ color: palette.charcoal[700] }}>ManaBite · Never forget a bite</Text></View>
          </View>
        </View>
        <ToggleRow label="Include photo" value={withPhoto} onChange={setWithPhoto} />
        <ToggleRow label="Include ordering tip" value={withNote} onChange={setWithNote} hint="Friend names and group chats are never included." />
        <Button label="Share" icon="share-social" onPress={share} loading={busy} />
        <Button label="Cancel" variant="ghost" onPress={onClose} />
      </SafeAreaView>
    </Modal>
  );
}
const styles = StyleSheet.create({
  card: { borderRadius: radii.xl, overflow: 'hidden', backgroundColor: palette.ivory[50] },
  photo: { height: 220, width: '100%' },
  ph: { alignItems: 'center', justifyContent: 'center', backgroundColor: palette.turmeric[100] },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm },
});
