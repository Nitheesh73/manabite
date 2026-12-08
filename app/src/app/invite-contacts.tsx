import * as Contacts from 'expo-contacts';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, Platform, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { shareText } from '@/lib/share';
import { goBack } from '@/lib/nav';
import { Button } from '@/components/ui/Button';
import { Alert, toast } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import { ScalePressable } from '@/components/ui/Pressable';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { formatInviteCode, useGroupAdmin } from '@/features/groups/admin';
import { useActiveGroup } from '@/features/groups/hooks';
import { filterContacts, smsUrl, toInviteContacts, type InviteContact } from '@/lib/contacts';
import { friendlyError } from '@/lib/errors';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

/** Pick a friend from the phone's contacts and text them an invite link. Contacts are read on the phone only; nothing is uploaded. */
export default function InviteFromContacts() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { group } = useActiveGroup();
  const admin = useGroupAdmin(group?.id ?? '');
  const isAdmin = group?.role === 'owner' || group?.role === 'admin';
  const [state, setState] = useState<'loading' | 'denied' | 'ready'>('loading');
  const [list, setList] = useState<InviteContact[]>([]);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    const perm = await Contacts.requestPermissionsAsync();
    if (!perm.granted) { setState('denied'); return; }
    const { data } = await Contacts.getContactsAsync({ fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers] });
    setList(toInviteContacts(data.map((c) => ({ id: c.id, name: c.name, phoneNumbers: c.phoneNumbers?.map((p) => ({ number: p.number })) }))));
    setState('ready');
  }, []);
  useEffect(() => {
    if (!isAdmin) return;
    let live = true;
    void (async () => { await Promise.resolve(); if (live) await load(); })();
    return () => { live = false; };
  }, [isAdmin, load]);

  const invite = (c: InviteContact) => admin.createInvite.mutate({ hours: 72, maxUses: 1, requiresApproval: true }, {
    onSuccess: async (r) => {
      const message = `Hey ${c.name.split(' ')[0]}! Join our ManaBite food group "${group?.name}" 🍛\nInvite code: ${formatInviteCode(r.code)}\nOpen the app and enter the code (valid 3 days).`;
      try {
        await Linking.openURL(smsUrl(c.phone, message, Platform.OS === 'ios' ? 'ios' : 'android'));
        toast(`Invite ready for ${c.name}`, 'success');
      } catch { await shareText(message); }
    },
    onError: (e) => Alert.alert("Couldn't create the invite", friendlyError(e)),
  });

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => goBack(router)} />
        <Text variant="title" style={{ flex: 1 }} accessibilityRole="header">Invite from contacts</Text>
      </View>
      {!isAdmin ? <EmptyState emoji="🔒" title="Admins send invites" body="Ask an admin of this group to invite your friend, or share the group name with them." />
        : state === 'loading' ? <LoadingState label="Reading contacts" />
        : Platform.OS === 'web' ? <EmptyState emoji="📱" title="Contacts live on your phone" body="Browsers can't read your contacts. Create an invite code and send it in any chat instead." action={{ label: 'Create an invite code', onPress: () => router.replace('/settings/group') }} />
        : state === 'denied' ? <EmptyState emoji="🔒" title="Contacts are off" body="Allow contacts to pick friends here. Nothing is uploaded: names and numbers stay on your phone." action={{ label: 'Try again', onPress: () => { setState('loading'); void load(); } }} />
        : (
          <>
            <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
              <TextInput value={q} onChangeText={setQ} placeholder="Search your contacts" placeholderTextColor={colors.textMuted} accessibilityLabel="Search contacts"
                style={{ color: colors.text, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radii.pill, paddingHorizontal: spacing.lg, paddingVertical: 10 }} />
              <Text variant="caption" color="muted" style={{ marginTop: spacing.xs }}>Tap Invite to text a one-use code. Contacts never leave your phone.</Text>
            </View>
            <FlatList data={filterContacts(list, q)} keyExtractor={(c) => c.id} contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.huge, gap: spacing.sm }}
              ListEmptyComponent={<EmptyState emoji="🔎" title="No contacts found" body="Only contacts with a phone number are listed." />}
              renderItem={({ item }) => (
                <ScalePressable onPress={() => invite(item)} accessibilityLabel={`Invite ${item.name}`} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong" numberOfLines={1}>{item.name}</Text>
                    <Text variant="caption" color="muted">{item.phone}</Text>
                  </View>
                  <Button label="Invite" size="sm" onPress={() => invite(item)} />
                </ScalePressable>
              )} />
          </>
        )}
    </SafeAreaView>
  );
}
