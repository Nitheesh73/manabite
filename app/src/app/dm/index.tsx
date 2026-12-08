import { useRouter } from 'expo-router';
import { FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { goBack } from '@/lib/nav';
import { Avatar } from '@/components/ui/Avatar';
import { Alert } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import { ScalePressable } from '@/components/ui/Pressable';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useMyDirectChats, useOpenDirectChat } from '@/features/dm/hooks';
import { useActiveGroup, useGroupMembers } from '@/features/groups/hooks';
import { useAuth } from '@/features/auth/AuthProvider';
import { friendlyError } from '@/lib/errors';
import { relativeTime } from '@/lib/format';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

/** Friends list: everyone in the active group, with existing private chats first. */
export default function DirectChats() {
  const router = useRouter();
  const { colors, accent } = useAppTheme();
  const { userId } = useAuth();
  const { group } = useActiveGroup();
  const members = useGroupMembers(group?.id);
  const chats = useMyDirectChats();
  const open = useOpenDirectChat();
  const byOther = new Map((chats.data ?? []).map((c) => [c.other_id, c]));
  const people = (members.data ?? []).filter((m) => m.user_id !== userId)
    .sort((a, b) => (byOther.get(b.user_id)?.last_at ?? '').localeCompare(byOther.get(a.user_id)?.last_at ?? ''));

  const start = (otherId: string, name: string) => open.mutate(otherId, {
    onSuccess: (id) => router.push({ pathname: '/dm/[id]', params: { id, name } }),
    onError: (e) => Alert.alert("Couldn't open the chat", friendlyError(e)),
  });

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => goBack(router)} />
        <Text variant="title" style={{ flex: 1 }} accessibilityRole="header">Friends</Text>
      </View>
      {members.isLoading ? <LoadingState /> : (
        <FlatList data={people} keyExtractor={(m) => m.user_id} contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
          ListHeaderComponent={<Text color="muted" style={{ marginBottom: spacing.sm }}>Private chats. Only you and your friend can read them.</Text>}
          ListEmptyComponent={<EmptyState emoji="🍽️" title="No friends here yet" body="Invite people to your group and you can chat one to one." />}
          renderItem={({ item }) => {
            const name = item.profile?.display_name ?? 'Friend';
            const c = byOther.get(item.user_id);
            return (
              <ScalePressable onPress={() => start(item.user_id, name)} accessibilityLabel={`Chat with ${name}${c?.unread ? `, ${c.unread} unread` : ''}`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
                <Avatar name={name} path={item.profile?.avatar_path} preset={item.profile?.avatar_preset} accent={item.profile?.accent_color} size={44} />
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>{name}</Text>
                  <Text variant="caption" color="muted" numberOfLines={1}>{c?.last_body ?? (c ? 'Message removed' : 'Say hi')}</Text>
                </View>
                {c?.last_at ? <Text variant="micro" color="muted">{relativeTime(c.last_at)}</Text> : null}
                {c?.unread ? <View style={{ minWidth: 22, height: 22, borderRadius: 11, backgroundColor: accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}><Text variant="micro" style={{ color: colors.onPrimary }}>{c.unread}</Text></View> : null}
              </ScalePressable>
            );
          }} />
      )}
    </SafeAreaView>
  );
}
