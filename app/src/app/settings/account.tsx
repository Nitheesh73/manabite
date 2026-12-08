import { File, Paths } from 'expo-file-system';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Linking, Platform } from 'react-native';
import { Alert } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/features/auth/AuthProvider';
import { deleteMyAccount } from '@/features/auth/deleteAccount';
import { useActiveGroup } from '@/features/groups/hooks';
import { useBlockUser } from '@/features/moderation/hooks';
import { env } from '@/lib/env';
import { friendlyError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { spacing } from '@/theme/tokens';
import { useQuery } from '@tanstack/react-query';

export default function Account() {
  const router = useRouter();
  const { session, userId, signOut } = useAuth();
  const { groups } = useActiveGroup();
  const [exporting, setExporting] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const unblock = useBlockUser();
  const blocked = useQuery({
    queryKey: ['blocked', userId],
    queryFn: async () => {
      const { data, error } = await supabase.from('blocked_users').select('blocked_id, created_at');
      if (error) throw error;
      return data;
    },
  });

  const exportData = async () => {
    setExporting(true);
    try {
      const { data, error } = await supabase.rpc('export_my_data');
      if (error) throw error;
      if (Platform.OS === 'web') {
        // Browsers: save it as a normal download.
        const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url; a.download = `manabite-export-${new Date().toISOString().slice(0, 10)}.json`; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        return;
      }
      const file = new File(Paths.cache, `manabite-export-${Date.now()}.json`);
      file.create({ overwrite: true });
      file.write(JSON.stringify(data, null, 2));
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Your ManaBite data' });
    } catch (e) {
      Alert.alert('Export failed', friendlyError(e));
    } finally {
      setExporting(false);
    }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      await deleteMyAccount(userId!, groups.map((g) => g.id));
      await signOut();
    } catch (e) {
      Alert.alert("Account not deleted", friendlyError(e));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Screen edges={[]}>
      <Card style={{ gap: spacing.xs }}>
        <Text variant="subheading">Signed in as</Text>
        <Text color="muted">{session?.user.email ?? 'Apple / Google account'}</Text>
      </Card>
      <Card style={{ gap: spacing.sm }}>
        <Text variant="subheading">What we collect</Text>
        <Text variant="caption" color="muted">Your email, profile details you choose to add, and what you post to your groups. No contacts, no background location, no advertising ID, and no chat or review content is sent to analytics.</Text>
        <Button label="Read the privacy policy" variant="ghost" size="sm" onPress={() => router.push('/legal/privacy')} />
      </Card>
      <Card style={{ gap: spacing.sm }}>
        <Text variant="subheading">Download your data</Text>
        <Text variant="caption" color="muted">A JSON file with your profile, reviews, dishes, visits, collections and messages.</Text>
        <Button label="Export my data" icon="download-outline" variant="secondary" loading={exporting} onPress={exportData} />
      </Card>
      <Card style={{ gap: spacing.sm }}>
        <Text variant="subheading">Blocked people ({blocked.data?.length ?? 0})</Text>
        {blocked.data?.map((b) => (
          <Button key={b.blocked_id} label="Unblock" size="sm" variant="ghost"
            onPress={() => unblock.mutate({ blockedId: b.blocked_id, block: false }, { onSuccess: () => void blocked.refetch() })} />
        ))}
      </Card>
      <Card style={{ gap: spacing.sm }}>
        <Text variant="subheading">Support</Text>
        {env.supportEmail ? <Button label={`Email ${env.supportEmail}`} variant="ghost" size="sm" icon="mail-outline" onPress={() => Linking.openURL(`mailto:${env.supportEmail}`)} />
          : <Text variant="caption" color="muted">Support contact not configured (set EXPO_PUBLIC_SUPPORT_EMAIL).</Text>}
      </Card>
      <Card style={{ gap: spacing.md }}>
        <Text variant="subheading" color="danger">Delete account</Text>
        <Text variant="caption" color="muted">Permanently deletes your account, profile, reviews, comments, reactions, visits and private collections, and erases the text of your messages. Places and dishes you added stay with your groups without your name. If you own a group with other members, transfer ownership first. This cannot be undone.</Text>
        <TextField label='Type "DELETE" to confirm' value={confirm} onChangeText={setConfirm} autoCapitalize="characters" testID="delete-confirm" />
        <Button label="Delete my account" variant="danger" disabled={confirm !== 'DELETE'} loading={deleting} testID="delete-account"
          onPress={() => Alert.alert('Delete your account?', 'This is permanent.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: deleteAccount }])} />
      </Card>
    </Screen>
  );
}
