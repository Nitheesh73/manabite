import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { goBack } from '@/lib/nav';
import { Alert } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useActiveGroup, useRedeemInvite } from '@/features/groups/hooks';
import { friendlyError } from '@/lib/errors';

/** Deep link target: manabite://join?code=XXXXXXXXXX. Never auto-joins; the user confirms. */
export default function Join() {
  const { code: initial = '' } = useLocalSearchParams<{ code?: string }>();
  const router = useRouter();
  const [code, setCode] = useState(String(initial).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10));
  const redeem = useRedeemInvite();
  const { group, isLoading } = useActiveGroup();
  const noGroup = !isLoading && !group;
  return (
    <Screen edges={['top', 'bottom']}>
      <Text variant="title">Join a group</Text>
      <Text color="muted">Only join groups from people you know. Group admins may need to approve you.</Text>
      <TextField label="Invite code" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} />
      <Button label="Join" loading={redeem.isPending} disabled={code.length < 8} onPress={() => redeem.mutate(code, {
        onSuccess: (r) => { Alert.alert(r.status === 'pending' ? 'Request sent' : 'Welcome!', r.status === 'pending' ? `An admin of ${r.group_name} will approve you soon.` : `You're in ${r.group_name}.`); router.replace('/'); },
        onError: (e) => Alert.alert("Couldn't join", friendlyError(e)),
      })} />
      {noGroup ? <Button label="Start my own group instead" variant="secondary" icon="add-circle" onPress={() => router.replace('/onboarding')} /> : null}
      <Button label="Cancel" variant="ghost" onPress={() => (router.canGoBack() ? goBack(router) : router.replace(noGroup ? '/onboarding' : '/'))} />
    </Screen>
  );
}
