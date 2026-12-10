import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { View } from 'react-native';
import { Alert } from '@/components/ui/Dialog';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/features/auth/AuthProvider';
import { useCreateGroup, usePendingJoinRequests } from '@/features/groups/hooks';
import { useMyProfile, useUpdateProfile } from '@/features/profile/hooks';
import { chosenName, isPlaceholderName } from '@/features/profile/name';
import { friendlyError } from '@/lib/errors';
import { spacing } from '@/theme/tokens';
import { useRouter } from 'expo-router';

export default function Onboarding() {
  const { t } = useTranslation();
  const router = useRouter();
  const { signOut } = useAuth();
  const profile = useMyProfile();
  const updateProfile = useUpdateProfile();
  const create = useCreateGroup();
  const pending = usePendingJoinRequests();
  const [name, setName] = useState('');
  const [groupName, setGroupName] = useState('');
  const { session } = useAuth();
  const stored = isPlaceholderName(profile.data?.display_name, session?.user.email) ? '' : profile.data?.display_name ?? '';
  const displayName = name || stored;
  const nameOk = displayName.trim().length > 0;

  const saveName = async () => {
    const picked = chosenName(displayName, session?.user.email);
    if (picked && picked !== profile.data?.display_name) await updateProfile.mutateAsync({ display_name: picked });
  };

  const createGroup = async () => {
    try {
      await saveName();
      await create.mutateAsync({ name: groupName.trim() });
    } catch (e) {
      Alert.alert("Couldn't create the group", friendlyError(e));
    }
  };

  // No invite needed: start with your own private space now, join friends' groups any time later.
  const startSolo = async () => {
    try {
      await saveName();
      await create.mutateAsync({ name: `${displayName.trim().split(' ')[0]}'s food diary` });
    } catch (e) {
      Alert.alert("Couldn't get you started", friendlyError(e));
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <Animated.View entering={FadeInDown} style={{ alignItems: 'center', gap: spacing.sm, marginTop: spacing.xxl }}>
        <Logo size={64} />
        <Text variant="title" center>{t('onb.welcome')}</Text>
        <Text color="muted" center>{t('onb.welcomeBody')}</Text>
        <Text center style={{ marginTop: spacing.sm }}>{t('onb.choose')}</Text>
      </Animated.View>

      <Card style={{ gap: spacing.md }}>
        <TextField label={t('onb.callMe')} value={displayName} onChangeText={setName} maxLength={50} autoComplete="name" placeholder="Your name" />
        <Button label="Start exploring" icon="arrow-forward" onPress={startSolo} loading={create.isPending} disabled={!nameOk} testID="start-solo" />
        <Text variant="caption" color="muted" center>No invite needed. Save your own spots now and join your friends&apos; group later from Profile → Group.</Text>
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <Text variant="heading">💌 Got an invite code?</Text>
        <Text color="muted">A friend sent you a code or a link? Join their group straight away.</Text>
        <Button label="Join my friends' group" variant="secondary" icon="people" onPress={() => router.push('/join')} testID="onb-join" />
      </Card>

      {pending.data?.length ? (
        <Card style={{ gap: spacing.sm }}>
          <Text variant="heading">⏳ Waiting for approval</Text>
          <Text color="muted">{t('onb.pending')}</Text>
          <Button label={t('onb.checkAgain')} variant="secondary" icon="refresh" onPress={() => pending.refetch()} />
        </Card>
      ) : null}

      <Card style={{ gap: spacing.md }}>
        <Text variant="heading">{t('onb.startNew')} <Text color="muted">(optional)</Text></Text>
        <TextField label={t('onb.groupName')} placeholder="Mana Foodies" value={groupName} onChangeText={setGroupName} maxLength={60} />
        <Button label={t('onb.createGroup')} variant="secondary" icon="add-circle" onPress={createGroup} loading={create.isPending} disabled={!groupName.trim() || !nameOk} />
      </Card>
      <View style={{ alignItems: 'center' }}>
        <Button label={t('menu.signOut')} variant="ghost" size="sm" onPress={signOut} />
      </View>
    </Screen>
  );
}
