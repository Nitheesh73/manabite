import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Dialog';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/features/auth/AuthProvider';
import { useAuthProviders } from '@/features/auth/providers';
import { confirmLink, startLink } from '@/features/auth/signIn';
import { friendlyError } from '@/lib/errors';
import { formatPhone, normalizePhone, phoneSchemaMessage } from '@/lib/phone';
import { supabase } from '@/lib/supabase';
import { spacing } from '@/theme/tokens';

type Kind = 'email' | 'phone';

/** Shows the email and phone on the account and lets people add or change either, so both can sign in to one account. */
export function SignInMethods() {
  const { session } = useAuth();
  const user = session?.user;
  const { phone: phoneOn } = useAuthProviders();
  const [editing, setEditing] = useState<Kind | null>(null);
  const [value, setValue] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const reset = () => { setEditing(null); setValue(''); setSent(false); setCode(''); };

  const send = async () => {
    if (!editing) return;
    if (editing === 'phone' && !normalizePhone(value)) return Alert.alert('Check the number', phoneSchemaMessage);
    if (editing === 'email' && !/^\S+@\S+\.\S+$/.test(value.trim())) return Alert.alert('Check the email', 'Enter a valid email address');
    setBusy(true);
    try {
      await startLink(editing, value);
      setSent(true);
    } catch (e) {
      Alert.alert("Couldn't send the code", friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      await confirmLink(editing, value, code);
      await supabase.auth.refreshSession();
      Alert.alert('Saved', editing === 'phone' ? 'You can now sign in with this number too.' : 'You can now sign in with this email too.');
      reset();
    } catch (e) {
      Alert.alert("That code didn't work", friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const row = (kind: Kind, label: string, shown: string) => (
    <View style={{ gap: spacing.xs }}>
      <Text variant="caption" color="muted">{label}</Text>
      <Text>{shown || 'Not added'}</Text>
      {editing !== kind ? (
        <Button label={shown ? `Change ${kind}` : `Add ${kind === 'phone' ? 'phone number' : 'email'}`} size="sm" variant="ghost"
          icon={kind === 'phone' ? 'call-outline' : 'mail-outline'} style={{ alignSelf: 'flex-start' }}
          onPress={() => { reset(); setEditing(kind); }} testID={`link-${kind}`} />
      ) : null}
    </View>
  );

  return (
    <Card style={{ gap: spacing.md }}>
      <Text variant="subheading">Sign-in methods</Text>
      {row('email', 'Email', user?.email ?? '')}
      {phoneOn || user?.phone ? row('phone', 'Mobile number', formatPhone(user?.phone)) : null}
      {editing ? (
        <View style={{ gap: spacing.sm }}>
          {!sent ? (
            <>
              <TextField label={editing === 'phone' ? 'New mobile number' : 'New email'} value={value} onChangeText={setValue} autoFocus
                placeholder={editing === 'phone' ? '+1 214 555 0134' : 'you@example.com'} autoCapitalize="none"
                keyboardType={editing === 'phone' ? 'phone-pad' : 'email-address'} testID="link-value" />
              <Button label={editing === 'phone' ? 'Text me a code' : 'Email me a code'} onPress={send} loading={busy} testID="link-send" />
            </>
          ) : (
            <>
              <Text variant="caption" color="muted">Enter the code we sent to {editing === 'phone' ? formatPhone(normalizePhone(value)) : value.trim()}.</Text>
              <TextField label="Code" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, ''))} keyboardType="number-pad"
                autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={8} autoFocus testID="link-code" />
              <Button label="Confirm" onPress={confirm} loading={busy} disabled={code.length < 6} testID="link-confirm" />
            </>
          )}
          <Button label="Cancel" variant="ghost" size="sm" onPress={reset} />
        </View>
      ) : null}
    </Card>
  );
}
