import { useState } from 'react';
import { View } from 'react-native';
import { Alert } from '@/components/ui/Dialog';
import { ProfileHeader } from '@/components/profile/ProfileHeader';
import { AVATAR_PRESETS, type AvatarPreset } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { ScalePressable } from '@/components/ui/Pressable';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { SpicePicker } from '@/components/food/SpicePicker';
import { useAuth } from '@/features/auth/AuthProvider';
import { pickImage, uploadAvatar } from '@/features/media/upload';
import { useMyProfile, useUpdateProfile, type Profile, type ProfilePatch } from '@/features/profile/hooks';
import { chosenName } from '@/features/profile/name';
import { friendlyError } from '@/lib/errors';
import { usernameSchema } from '@/lib/validation';
import { accents, spacing, type AccentKey } from '@/theme/tokens';

export const FOOD_TITLES = ['Biryani Boss', 'Gongura Gangster', 'Mandi Master', 'Chai Champion', 'Dosa Detective', 'Pappu Lover', 'Spice Warrior',
  'Midnight Foodie', 'Dessert Destroyer', 'Street Food Specialist', 'Buffet Legend', 'Hidden Gem Hunter', 'Professional Food Critic', 'Certified Foodie'];
const EMOJIS = ['🍛', '🌶️', '☕', '🫓', '🍗', '🍕', '🍔', '🍨', '🥭', '🍤', '🔥', '😋'];
const DIETS = [['no_preference', 'No preference'], ['vegetarian', 'Vegetarian'], ['eggetarian', 'Eggetarian'], ['non_vegetarian', 'Non-veg'], ['vegan', 'Vegan']] as const;

export default function EditProfile() {
  const profile = useMyProfile();
  if (!profile.data) return null;
  return <EditProfileForm key={profile.data.id} p={profile.data} />;
}

function EditProfileForm({ p }: { p: Profile }) {
  const { userId, session } = useAuth();
  const update = useUpdateProfile();
  const [name, setName] = useState(p.display_name);
  const [username, setUsername] = useState(p.username ?? '');
  const [bio, setBio] = useState(p.bio ?? '');
  const [hometown, setHometown] = useState(p.hometown ?? '');
  const [usernameError, setUsernameError] = useState<string | undefined>();
  const [uploading, setUploading] = useState<null | 'avatar' | 'cover'>(null);
  const patch = (x: ProfilePatch) => update.mutate(x, { onError: (e) => Alert.alert("Couldn't save", friendlyError(e)) });

  const saveText = () => {
    const u = username.trim();
    if (u) {
      const res = usernameSchema.safeParse(u);
      if (!res.success) return setUsernameError(res.error.issues[0]?.message);
    }
    setUsernameError(undefined);
    patch({ display_name: chosenName(name, session?.user.email) || p.display_name, username: u || null, bio: bio.trim() || null, hometown: hometown.trim() || null });
  };

  const upload = async (kind: 'avatar' | 'cover') => {
    try {
      const uri = await pickImage();
      if (!uri) return;
      setUploading(kind);
      const path = await uploadAvatar(userId!, uri);
      patch(kind === 'avatar' ? { avatar_path: path } : { cover_path: path });
    } catch (e) {
      Alert.alert('Upload failed', friendlyError(e));
    } finally {
      setUploading(null);
    }
  };

  return (
    <Screen edges={[]} padded={false}>
      <ProfileHeader p={{ ...p, display_name: name || p.display_name, bio: bio || null, hometown: hometown || null, username: username || null }} />
      <View style={{ padding: 16, gap: spacing.lg }}>
        <Text variant="caption" color="muted" center>Live preview — changes show instantly.</Text>
        <Card style={{ gap: spacing.md }}>
          <Text variant="subheading">Photo & avatar</Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
            <Button label="Upload photo" icon="camera" size="sm" variant="secondary" loading={uploading === 'avatar'} onPress={() => upload('avatar')} />
            <Button label="Cover image" icon="image" size="sm" variant="secondary" loading={uploading === 'cover'} onPress={() => upload('cover')} />
            {p.avatar_path ? <Button label="Remove photo" size="sm" variant="ghost" onPress={() => patch({ avatar_path: null })} /> : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {(Object.keys(AVATAR_PRESETS) as AvatarPreset[]).map((k) => (
              <Chip key={k} label={k.replace('_', ' ')} emoji={AVATAR_PRESETS[k]} selected={p.avatar_preset === k && !p.avatar_path}
                onPress={() => patch({ avatar_preset: k, avatar_path: null })} />
            ))}
          </View>
        </Card>
        <Card style={{ gap: spacing.md }}>
          <TextField label="Display name" value={name} onChangeText={setName} maxLength={50} onBlur={saveText} />
          <TextField label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} maxLength={24}
            error={usernameError} onBlur={saveText} hint="Used for @mentions" />
          <TextField label="Short bio" value={bio} onChangeText={setBio} maxLength={280} multiline onBlur={saveText} />
          <TextField label="Hometown (optional)" value={hometown} onChangeText={setHometown} maxLength={80} onBlur={saveText} placeholder="e.g. Guntur" />
          <Button label="Save" onPress={saveText} loading={update.isPending} />
        </Card>
        <Card style={{ gap: spacing.md }}>
          <Text variant="subheading">Accent color</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {(Object.keys(accents) as AccentKey[]).map((k) => (
              <ScalePressable key={k} haptic="selection" accessibilityRole="radio" accessibilityState={{ selected: p.accent_color === k }}
                accessibilityLabel={k.replace('_', ' ')} onPress={() => patch({ accent_color: k })}
                style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: accents[k], borderWidth: p.accent_color === k ? 4 : 0, borderColor: '#fff' }} />
            ))}
          </View>
          <Text variant="subheading">Favorite emoji</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {EMOJIS.map((e) => <Chip key={e} label={e} selected={p.favorite_emoji === e} onPress={() => patch({ favorite_emoji: p.favorite_emoji === e ? null : e })} />)}
          </View>
          <Text variant="subheading">Food title</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {FOOD_TITLES.map((t) => <Chip key={t} label={t} selected={p.food_title === t} onPress={() => patch({ food_title: p.food_title === t ? null : t })} />)}
          </View>
        </Card>
        <Card style={{ gap: spacing.md }}>
          <Text variant="subheading">Food preferences</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {DIETS.map(([k, l]) => <Chip key={k} label={l} selected={p.diet_preference === k} onPress={() => patch({ diet_preference: k })} />)}
          </View>
          <SpicePicker label="Spice tolerance" value={p.spice_tolerance} onChange={(v) => patch({ spice_tolerance: v })} />
        </Card>
        <Card style={{ gap: spacing.sm }}>
          <Text variant="subheading">Who can see your profile details</Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Chip label="My groups" selected={p.visibility === 'group'} onPress={() => patch({ visibility: 'group' })} />
            <Chip label="Only me" selected={p.visibility === 'private'} onPress={() => patch({ visibility: 'private' })} />
          </View>
          <Text variant="caption" color="muted">With "Only me", friends still see your name, avatar and title so chat works, but not your bio, hometown, preferences or stats. Birthday is never shown.</Text>
        </Card>
      </View>
    </Screen>
  );
}
