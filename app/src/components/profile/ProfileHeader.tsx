import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { Avatar } from '../ui/Avatar';
import { Text } from '../ui/Text';
import { useSignedUrl } from '@/features/media/useSignedUrl';
import { useAppTheme } from '@/theme/ThemeProvider';
import { accents, radii, spacing, type AccentKey } from '@/theme/tokens';

export interface ProfileLike {
  display_name: string | null;
  username?: string | null;
  avatar_path?: string | null;
  avatar_preset?: string | null;
  accent_color?: string | null;
  cover_path?: string | null;
  favorite_emoji?: string | null;
  food_title?: string | null;
  bio?: string | null;
  hometown?: string | null;
}

export function ProfileHeader({ p, subtitle }: { p: ProfileLike; subtitle?: string | null }) {
  const { colors } = useAppTheme();
  const cover = useSignedUrl('avatars', p.cover_path);
  const tint = p.accent_color && p.accent_color in accents ? accents[p.accent_color as AccentKey] : colors.primary;
  return (
    <View>
      <View style={[styles.cover, { backgroundColor: tint }]}>
        {cover ? <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Text style={styles.coverEmoji}>{p.favorite_emoji ?? '🍛'}</Text>}
      </View>
      <View style={styles.body}>
        <View style={[styles.avatarRing, { backgroundColor: colors.background }]}>
          <Avatar name={p.display_name ?? ''} path={p.avatar_path} preset={p.avatar_preset} accent={p.accent_color} size={88} />
        </View>
        <Text variant="title" accessibilityRole="header">{p.display_name} {p.favorite_emoji ?? ''}</Text>
        {p.username ? <Text color="muted">@{p.username}</Text> : null}
        {p.food_title ? <View style={[styles.title, { backgroundColor: tint }]}><Text variant="caption" style={{ color: '#fff' }}>🏅 {p.food_title}</Text></View> : null}
        {p.bio ? <Text center>{p.bio}</Text> : null}
        {subtitle || p.hometown ? <Text variant="caption" color="muted">{[subtitle, p.hometown ? `From ${p.hometown}` : null].filter(Boolean).join(' · ')}</Text> : null}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  cover: { height: 130, overflow: 'hidden', alignItems: 'flex-end', justifyContent: 'flex-end' },
  coverEmoji: { fontSize: 90, lineHeight: 110, opacity: 0.25, marginRight: spacing.lg },
  body: { alignItems: 'center', gap: spacing.xs, marginTop: -52, paddingHorizontal: spacing.lg },
  avatarRing: { padding: 4, borderRadius: 999 },
  title: { paddingHorizontal: spacing.md, paddingVertical: 4, borderRadius: radii.pill },
});
