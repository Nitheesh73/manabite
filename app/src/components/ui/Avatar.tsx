import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { useSignedUrl } from '@/features/media/useSignedUrl';
import { useAppTheme } from '@/theme/ThemeProvider';
import { accents, type AccentKey } from '@/theme/tokens';
import { Text } from './Text';

export const AVATAR_PRESETS = {
  biryani: '🍛', dosa: '🫓', chai: '☕', mirchi_bajji: '🌶️', pizza: '🍕', burger: '🍔', dessert: '🍮', idli: '🍚', mandi: '🍖', ice_cream: '🍨',
} as const;
export type AvatarPreset = keyof typeof AVATAR_PRESETS;

export function Avatar({ name, path, preset, accent, size = 40 }: { name: string; path?: string | null; preset?: string | null; accent?: string | null; size?: number }) {
  const { colors } = useAppTheme();
  const url = useSignedUrl('avatars', path ?? null);
  const bg = accent && accent in accents ? accents[accent as AccentKey] : colors.surfaceAlt;
  const style = { width: size, height: size, borderRadius: size / 2 };
  if (url) return <Image source={{ uri: url }} style={style} contentFit="cover" accessibilityLabel={`${name}'s photo`} transition={150} />;
  const emoji = preset && preset in AVATAR_PRESETS ? AVATAR_PRESETS[preset as AvatarPreset] : null;
  return (
    <View style={[style, styles.center, { backgroundColor: emoji ? colors.surfaceAlt : bg, borderColor: bg, borderWidth: emoji ? 2 : 0 }]}
      accessibilityLabel={`${name}'s avatar`} accessible>
      <Text style={{ fontSize: size * (emoji ? 0.5 : 0.42), lineHeight: size * 0.62, color: '#fff' }}>
        {emoji ?? (name.trim()[0] ?? '?').toUpperCase()}
      </Text>
    </View>
  );
}
const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
