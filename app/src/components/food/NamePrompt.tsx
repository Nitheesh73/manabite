import { useState } from 'react';
import { Alert } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/features/auth/AuthProvider';
import { useUpdateProfile } from '@/features/profile/hooks';
import { chosenName } from '@/features/profile/name';
import { friendlyError } from '@/lib/errors';
import { spacing } from '@/theme/tokens';

/** Shown on Home until the member picks a real display name. */
export function NamePrompt() {
  const [name, setName] = useState('');
  const update = useUpdateProfile();
  const { session } = useAuth();
  const save = async () => {
    try { await update.mutateAsync({ display_name: chosenName(name, session?.user.email) }); } catch (e) { Alert.alert("Couldn't save your name", friendlyError(e)); }
  };
  return (
    <Card style={{ gap: spacing.sm }}>
      <Text variant="heading">What should friends call you?</Text>
      <Text color="muted">Your name shows on reviews and in chat.</Text>
      <TextField label="Your name" value={name} onChangeText={setName} maxLength={50} autoComplete="name" testID="name-prompt" />
      <Button label="Save name" onPress={save} loading={update.isPending} disabled={!name.trim()} />
    </Card>
  );
}
