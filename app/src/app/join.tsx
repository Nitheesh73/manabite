import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { goBack } from '@/lib/nav';
import { Alert } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useActiveGroup, useRedeemInvite } from '@/features/groups/hooks';
import { useUpdateProfile } from '@/features/profile/hooks';
import { chosenName, useDisplayName } from '@/features/profile/name';
import { useAuth } from '@/features/auth/AuthProvider';
import { friendlyError } from '@/lib/errors';
import { cleanInviteCode } from '@/lib/pendingInvite';

/** Deep link target: manabite://join?code=XXXXXXXXXX. Never auto-joins; the user confirms. */
export default function Join() {
  const { code: initial = '' } = useLocalSearchParams<{ code?: string }>();
  const router = useRouter();
  const [code, setCode] = useState(cleanInviteCode(initial));
  const redeem = useRedeemInvite();
  const { group, isLoading } = useActiveGroup();
  const noGroup = !isLoading && !group;
  // Friends arrive here straight from an invite link: ask their name now so the group never sees an email prefix.
  const { missing: nameMissing } = useDisplayName();
  const { session } = useAuth();
  const updateProfile = useUpdateProfile();
  const [name, setName] = useState('');
  const needName = nameMissing && noGroup;
  const join = async () => {
    try {
      if (needName && name.trim()) await updateProfile.mutateAsync({ display_name: chosenName(name, session?.user.email) });
    } catch { /* the Home prompt asks again */ }
    redeem.mutate(code, {
        onSuccess: (r) => { Alert.alert(r.status === 'pending' ? 'Request sent' : 'Welcome!', r.status === 'pending' ? `An admin of ${r.group_name} will approve you soon.` : `You're in ${r.group_name}.`); router.replace('/'); },
        onError: (e) => Alert.alert("Couldn't join", friendlyError(e)),
      });
  };
  return (
    <Screen edges={['top', 'bottom']}>
      <Text variant="title">Join a group</Text>
      <Text color="muted">Only join groups from people you know. Group admins may need to approve you.</Text>
      {initial ? <Text>🎉 You&apos;re invited! Tap Join to meet your friends&apos; food group.</Text> : null}
      <TextField label="Invite code" value={code} onChangeText={(v) => setCode(cleanInviteCode(v))} autoCapitalize="characters" autoCorrect={false} placeholder="e.g. AB12CD34" />
      {needName ? <TextField label="What should friends call you?" value={name} onChangeText={setName} maxLength={50} autoComplete="name" placeholder="Your name" /> : null}
      <Button label="Join" loading={redeem.isPending || updateProfile.isPending} disabled={code.length < 8 || (needName && !name.trim())} onPress={join} testID="join-submit" />
      {noGroup ? <Button label="Start my own group instead" variant="secondary" icon="add-circle" onPress={() => router.replace('/onboarding')} /> : null}
      <Button label="Cancel" variant="ghost" onPress={() => (router.canGoBack() ? goBack(router) : router.replace(noGroup ? '/onboarding' : '/'))} />
    </Screen>
  );
}
