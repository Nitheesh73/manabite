import { Ionicons } from '@expo/vector-icons';
import * as Crypto from 'expo-crypto';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Alert, toast } from '../ui/Dialog';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { Text } from '../ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { useActiveGroup, useGroupMembers } from '@/features/groups/hooks';
import { friendlyError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

const sb = supabase as unknown as SupabaseClient;

/**
 * "Share to chat": pick where it goes, the group chat or one friend (a 1:1 chat).
 * The group chat gets the rich card; a 1:1 chat gets a short text with a link to the page.
 */
export function ShareToChatSheet({ visible, onClose, onGroup, dmText }: {
  visible: boolean; onClose: () => void; onGroup: () => void; dmText: string;
}) {
  const { colors, accent } = useAppTheme();
  const { userId } = useAuth();
  const { group } = useActiveGroup();
  const members = useGroupMembers(group?.id);
  const [busy, setBusy] = useState<string | null>(null);
  const people = (members.data ?? []).filter((m) => m.user_id !== userId);

  const toGroup = () => { onGroup(); onClose(); toast(`Sent to ${group?.name ?? 'the group'} chat 🛵`, 'success'); };
  const toPerson = async (otherId: string, name: string) => {
    setBusy(otherId);
    try {
      const { data: conv, error } = await sb.rpc('open_direct_chat', { p_other: otherId });
      if (error) throw error;
      const { error: e2 } = await sb.rpc('send_direct_message', { p_conversation_id: conv as string, p_client_id: Crypto.randomUUID(), p_body: dmText });
      if (e2) throw e2;
      onClose();
      toast(`Sent to ${name} 🛵`, 'success');
    } catch (e) {
      Alert.alert("Couldn't send", friendlyError(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}>
          <Text variant="title" accessibilityRole="header">Send to…</Text>
          <Text variant="caption" color="muted" style={{ marginTop: spacing.sm }}>GROUP CHAT</Text>
          <Row busy={busy} id="group" onPress={toGroup} title={group?.name ?? 'Group chat'} sub="Everyone in the group sees it"
            left={<View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: `${accent}26` }}><Ionicons name="people" size={20} color={accent} /></View>} />
          <Text variant="caption" color="muted" style={{ marginTop: spacing.md }}>ONE PERSON</Text>
          {members.isLoading ? <ActivityIndicator color={accent} /> : people.length === 0
            ? <Text color="muted">No one else in this group yet.</Text>
            : people.map((m) => {
              const name = m.profile?.display_name ?? 'Friend';
              return <Row busy={busy} key={m.user_id} id={m.user_id} onPress={() => void toPerson(m.user_id, name)} title={name} sub="Private chat"
                left={<Avatar name={name} path={m.profile?.avatar_path} preset={m.profile?.avatar_preset} accent={m.profile?.accent_color} />} />;
            })}
          <Button label="Cancel" variant="ghost" onPress={onClose} style={{ marginTop: spacing.md }} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function Row({ onPress, left, title, sub, id, busy }: { onPress: () => void; left: React.ReactNode; title: string; sub?: string; id: string; busy: string | null }) {
  const { colors, accent } = useAppTheme();
  return (
    <Pressable onPress={onPress} disabled={!!busy} accessibilityRole="button" accessibilityLabel={`Send to ${title}`} testID={`share-to-${id}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radii.lg,
        backgroundColor: pressed ? colors.surfaceAlt : colors.surface, borderWidth: 1, borderColor: colors.border })}>
      {left}
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" numberOfLines={1}>{title}</Text>
        {sub ? <Text variant="caption" color="muted" numberOfLines={1}>{sub}</Text> : null}
      </View>
      {busy === id ? <ActivityIndicator color={accent} /> : <Ionicons name="paper-plane-outline" size={18} color={colors.textMuted} />}
    </Pressable>
  );
}
