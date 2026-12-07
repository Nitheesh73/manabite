import { useState } from 'react';
import { Alert, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/features/auth/AuthProvider';
import { useCreateGroup, usePendingJoinRequests, useRedeemInvite } from '@/features/groups/hooks';
import { useMyProfile, useUpdateProfile } from '@/features/profile/hooks';
import { friendlyError } from '@/lib/errors';
import { spacing } from '@/theme/tokens';

export default function Onboarding() {
  const { signOut } = useAuth();
  const profile = useMyProfile();
  const updateProfile = useUpdateProfile();
  const redeem = useRedeemInvite();
  const create = useCreateGroup();
  const pending = usePendingJoinRequests();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [groupName, setGroupName] = useState('');
  const displayName = name || profile.data?.display_name || '';

  const saveName = async () => {
    if (name.trim() && name.trim() !== profile.data?.display_name) await updateProfile.mutateAsync({ display_name: name.trim() });
  };

  const join = async () => {
    try {
      await saveName();
      const r = await redeem.mutateAsync(code);
      if (r.status === 'pending') Alert.alert('Request sent', `An admin of ${r.group_name} needs to approve you. We'll let you in as soon as they do.`);
      void pending.refetch();
    } catch (e) {
      Alert.alert("Couldn't join", friendlyError(e));
    }
  };

  const createGroup = async () => {
    try {
      await saveName();
      await create.mutateAsync({ name: groupName.trim() });
    } catch (e) {
      Alert.alert("Couldn't create the group", friendlyError(e));
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <Animated.View entering={FadeInDown} style={{ alignItems: 'center', gap: spacing.sm, marginTop: spacing.xxl }}>
        <Logo size={64} />
        <Text variant="title" center>Welcome to ManaBite</Text>
        <Text color="muted" center>Your group's food memories live here, private to your friends.</Text>
      </Animated.View>

      <Card style={{ gap: spacing.md }}>
        <TextField label="What should friends call you?" value={displayName} onChangeText={setName} maxLength={50} autoComplete="name" />
      </Card>

      {pending.data?.length ? (
        <Card style={{ gap: spacing.sm }}>
          <Text variant="heading">⏳ Waiting for approval</Text>
          <Text color="muted">Your request to join is pending. An admin will approve it soon.</Text>
          <Button label="Check again" variant="secondary" icon="refresh" onPress={() => pending.refetch()} />
        </Card>
      ) : null}

      <Card style={{ gap: spacing.md }}>
        <Text variant="heading">Join your friends</Text>
        <TextField label="Invite code" placeholder="e.g. 7KQ2-MXP9-RT" autoCapitalize="characters" autoCorrect={false} value={code}
          onChangeText={setCode} testID="invite-code" />
        <Button label="Join group" icon="people" onPress={join} loading={redeem.isPending} disabled={code.replace(/\W/g, '').length < 8} />
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Text variant="heading">Or start a new group</Text>
        <TextField label="Group name" placeholder="Mana Foodies" value={groupName} onChangeText={setGroupName} maxLength={60} />
        <Button label="Create group" variant="secondary" icon="add-circle" onPress={createGroup} loading={create.isPending} disabled={!groupName.trim()} />
      </Card>
      <View style={{ alignItems: 'center' }}>
        <Button label="Sign out" variant="ghost" size="sm" onPress={signOut} />
      </View>
    </Screen>
  );
}
