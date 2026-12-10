import { GroupSwitcher } from '@/components/food/GroupSwitcher';
import { GifPicker } from '@/components/chat/GifPicker';
import { GIF_KEY } from '@/lib/gif';
import { callUrl } from '@/lib/call';
import { plural } from '@/lib/plural';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDirectUnreadTotal } from '@/features/dm/hooks';
import { useKeyboardInset } from '@/lib/useKeyboardInset';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Modal } from '@/components/ui/Modal';
import { Alert } from '@/components/ui/Dialog';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MessageBubble, type ChatItem } from '@/components/chat/MessageBubble';
import { ReportSheet } from '@/components/food/ReportSheet';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  extractMentions, markRead, useConversation, useMessageActions, useMessageReactions, useMessages, useMessagesRealtime,
  useSendMessage, useToggleMessageReaction,
} from '@/features/chat/hooks';
import { useOutbox } from '@/features/chat/outbox';
import { useActiveGroup, useGroupMembers } from '@/features/groups/hooks';
import { pickImage } from '@/features/media/upload';
import { friendlyError } from '@/lib/errors';
import { useAppTheme } from '@/theme/ThemeProvider';
import { fonts, radii, spacing } from '@/theme/tokens';
import { useQueryClient } from '@tanstack/react-query';
import { enterToSend } from '@/lib/enterToSend';

const QUICK_REACTIONS = ['❤️', '😋', '🔥', '🌶️', '💯', '😂', '👍', '🥹'];

export default function Chat() {
  const router = useRouter();
  const { colors, accent } = useAppTheme();
  const { userId } = useAuth();
  const { group } = useActiveGroup();
  const gid = group?.id;
  const isAdmin = group?.role === 'owner' || group?.role === 'admin';
  const qc = useQueryClient();
  const conv = useConversation(gid);
  const messages = useMessages(gid);
  useMessagesRealtime(gid);
  const members = useGroupMembers(gid);
  const reactions = useMessageReactions(gid);
  const toggleReaction = useToggleMessageReaction(gid ?? '');
  const actions = useMessageActions(gid ?? '');
  const { send, retry } = useSendMessage(gid);
  const outbox = useOutbox((s) => s.items);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatItem | null>(null);
  const [editing, setEditing] = useState<ChatItem | null>(null);
  const [menu, setMenu] = useState<ChatItem | null>(null);
  const [report, setReport] = useState<ChatItem | null>(null);

  const memberMap = useMemo(() => new Map((members.data ?? []).map((m) => [m.user_id, m])), [members.data]);
  const mentionable = useMemo(() => (members.data ?? []).filter((m) => m.user_id !== userId).map((m) => ({ user_id: m.user_id, username: m.profile?.username, display_name: m.profile?.display_name })), [members.data, userId]);

  const serverMessages = messages.data?.pages;
  const items: ChatItem[] = useMemo(() => {
    const flat = serverMessages?.flat() ?? [];
    const server = flat.map<ChatItem>((m) => ({
      key: m.id, message: m, senderId: m.sender_id, body: m.body, kind: m.kind, createdAt: m.created_at, replyToId: m.reply_to_id,
      refGroupRestaurantId: m.ref_group_restaurant_id, refDishId: m.ref_dish_id, refPollId: m.ref_poll_id, attachmentPath: m.attachment_path,
    }));
    const serverClientIds = new Set(flat.map((m) => m.client_id));
    const pending = outbox.filter((o) => o.groupId === gid && !serverClientIds.has(o.clientId)).map<ChatItem>((o) => ({
      key: o.clientId, message: null, pending: { status: o.status, clientId: o.clientId, localImageUri: o.localImageUri }, senderId: o.userId,
      body: o.body, kind: o.kind, createdAt: o.createdAt, replyToId: o.replyToId, refGroupRestaurantId: o.refGroupRestaurantId, refDishId: o.refDishId,
    })).reverse();
    return [...pending, ...server];
  }, [serverMessages, outbox, gid]);
  const byId = useMemo(() => new Map(items.filter((i) => i.message).map((i) => [i.message!.id, i])), [items]);
  const pinned = items.find((i) => i.message?.pinned_at && !i.message.deleted_at);

  const convId = conv.data?.id;
  const read = useCallback(() => {
    if (convId) void markRead(convId).then(() => qc.invalidateQueries({ queryKey: ['unread'] }));
  }, [convId, qc]);
  useFocusEffect(read);
  const newestId = items[0]?.key;
  useEffect(() => { read(); }, [newestId, read]);

  const submit = () => {
    const body = text.trim();
    if (!body) return;
    if (editing?.message) {
      actions.edit.mutate({ id: editing.message.id, body }, { onError: (e) => Alert.alert("Couldn't edit", friendlyError(e)) });
      setEditing(null);
      setText('');
      return;
    }
    send({ kind: 'text', body, replyToId: replyTo?.message?.id ?? null, mentions: extractMentions(body, mentionable) });
    setText('');
    setReplyTo(null);
  };

  const startCall = () => Alert.alert('Start a group call?', 'Opens a free Jitsi Meet room just for this group. We can also post the link in chat so friends can join.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Open only', onPress: () => void Linking.openURL(callUrl(gid!)) },
    { text: 'Open and tell group', onPress: () => { send({ kind: 'text', body: `📞 Group call is on! Join: ${callUrl(gid!)}`, replyToId: null, mentions: [] }); void Linking.openURL(callUrl(gid!)); } },
  ]);

  const sendPhoto = async () => {
    try {
      const uri = await pickImage();
      if (uri) send({ kind: 'image', body: text.trim(), localImageUri: uri, replyToId: replyTo?.message?.id ?? null });
      setText('');
      setReplyTo(null);
    } catch (e) {
      Alert.alert('Photo', friendlyError(e));
    }
  };

  const renderBody = useCallback((body: string) => body.split(/(@[\p{L}\p{N}_.]{2,30})/u).map((part, i) =>
    part.startsWith('@') ? <Text key={i} variant="bodyStrong" style={{ textDecorationLine: 'underline' }}>{part}</Text> : part), []);

  const [gifOpen, setGifOpen] = useState(false);
  const chrono = useMemo(() => [...items].reverse(), [items]);
  const listRef = useRef<FlatList<ChatItem>>(null);
  const loadingOlder = useRef(false);
  const dmUnread = useDirectUnreadTotal();
  const [kbRef, kbInset] = useKeyboardInset();
  // Keep the newest message in view when the keyboard opens.
  useEffect(() => { if (kbInset > 0) requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true })); }, [kbInset]);
  // Follow new content only while the reader is at the bottom, and not until the first jump to the
  // latest message has happened (otherwise onStartReached fires at offset 0 on open and the list
  // stays parked mid-history while shared cards load in).
  const atBottom = useRef(true);
  const opened = useRef(false);
  const toEnd = useCallback(() => {
    requestAnimationFrame(() => { listRef.current?.scrollToEnd({ animated: false }); opened.current = true; });
  }, []);

  const mentionQuery = text.match(/@([\p{L}\p{N}_.]*)$/u)?.[1]?.toLowerCase();
  const suggestions = mentionQuery != null ? mentionable.filter((m) => (m.username ?? m.display_name ?? '').toLowerCase().startsWith(mentionQuery)).slice(0, 5) : [];

  if (!gid || messages.isLoading) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}><LoadingState label="Loading chat" /></SafeAreaView>;
  if (messages.error) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}><ErrorState error={messages.error} onRetry={() => messages.refetch()} /></SafeAreaView>;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.header, { borderColor: colors.border }]}>
        <View style={{ flex: 1 }}><GroupSwitcher /></View>
        <View>
          <IconButton icon="chatbubbles-outline" label={dmUnread > 0 ? `Private chats, ${dmUnread} unread` : 'Private chats'} onPress={() => router.push('/dm')} />
          {dmUnread > 0 ? <View pointerEvents="none" style={{ position: 'absolute', top: 8, right: 8, width: 10, height: 10, borderRadius: 5, backgroundColor: accent }} /> : null}
        </View>
        <IconButton icon="call-outline" label="Start group call" onPress={startCall} />
        <Text variant="caption" color="muted">{plural(members.data?.length ?? 0, 'member')}</Text>
      </View>
      {pinned ? (
        <View style={[styles.pinned, { backgroundColor: colors.surfaceAlt }]}>
          <Text variant="caption" numberOfLines={1} style={{ flex: 1 }}>📌 {pinned.body ?? 'Pinned item'}</Text>
          <Button label="Unpin" variant="ghost" size="sm" onPress={() => actions.pin.mutate({ id: pinned.message!.id, pinned: false })} />
        </View>
      ) : null}
      <View ref={kbRef} style={{ flex: 1, paddingBottom: kbInset }}>
      <KeyboardAvoidingView style={{ flex: 1, width: '100%', maxWidth: 900, alignSelf: 'center' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
        <FlatList
          ref={listRef}
          data={chrono}
          keyExtractor={(i) => i.key}
          contentContainerStyle={{ paddingVertical: spacing.md }}
          onStartReached={() => { if (opened.current && messages.hasNextPage && !messages.isFetchingNextPage) { loadingOlder.current = true; void messages.fetchNextPage(); } }}
          onStartReachedThreshold={0.4}
          maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
          onScroll={(e) => { const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent; atBottom.current = contentSize.height - contentOffset.y - layoutMeasurement.height < 120; }}
          scrollEventThrottle={100}
          onContentSizeChange={() => { if (loadingOlder.current) { loadingOlder.current = false; return; } if (!opened.current || atBottom.current) toEnd(); }}
          ListHeaderComponent={messages.isFetchingNextPage ? <ActivityIndicator style={{ margin: spacing.md }} /> : undefined}
          ListEmptyComponent={<EmptyState emoji="👋" title="Say hi to the group!" body="Share a place, ask Em Tindam?, or drop a food photo." />}
          renderItem={({ item, index }) => {
            const older = chrono[index - 1];
            return (
              <MessageBubble item={item} mine={item.senderId === userId} member={memberMap.get(item.senderId ?? '')} myId={userId ?? ''}
                showAuthor={!older || older.senderId !== item.senderId} replyTo={item.replyToId ? byId.get(item.replyToId) : null}
                reactions={item.message ? reactions.data?.get(item.message.id) : undefined}
                onLongPress={setMenu} onRetry={retry} renderBody={renderBody}
                onReact={(messageId, emoji, on) => toggleReaction.mutate({ messageId, emoji, on })} />
            );
          }}
        />
        {suggestions.length ? (
          <View style={[styles.suggest, { backgroundColor: colors.elevated, borderColor: colors.border }]}>
            {suggestions.map((m) => (
              <Pressable key={m.user_id} accessibilityRole="button" style={{ padding: spacing.sm }}
                onPress={() => setText(text.replace(/@[\p{L}\p{N}_.]*$/u, `@${m.username ?? (m.display_name ?? '').replace(/\s+/g, '')} `))}>
                <Text>@{m.username ?? m.display_name}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        {replyTo || editing ? (
          <View style={[styles.replyBar, { backgroundColor: colors.surfaceAlt }]}>
            <Text variant="caption" numberOfLines={1} style={{ flex: 1 }}>{editing ? '✏️ Editing message' : `↩︎ Replying to: ${replyTo?.body ?? 'attachment'}`}</Text>
            <IconButton icon="close" label="Cancel" onPress={() => { setReplyTo(null); if (editing) { setEditing(null); setText(''); } }} />
          </View>
        ) : null}
        <SafeAreaView edges={['bottom']} style={[styles.composer, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <IconButton icon="image-outline" label="Send a photo" onPress={sendPhoto} />
          {GIF_KEY ? <IconButton icon="happy-outline" label="Send a GIF" onPress={() => setGifOpen(true)} /> : null}
          <IconButton icon="stats-chart-outline" label="Start an Em Tindam poll" onPress={() => router.push('/poll/new')} />
          <TextInput value={text} onChangeText={setText} placeholder="Message" placeholderTextColor={colors.textMuted} multiline maxLength={4000} {...enterToSend(submit)}
            accessibilityLabel="Message" style={[styles.input, { color: colors.text, backgroundColor: colors.background, fontFamily: fonts.body }]} testID="chat-input" />
          <Pressable onPress={submit} disabled={!text.trim()} accessibilityRole="button" accessibilityLabel={editing ? 'Save edit' : 'Send'}
            style={[styles.send, { backgroundColor: text.trim() ? accent : colors.surfaceAlt }]} testID="chat-send">
            <Ionicons name={editing ? 'checkmark' : 'arrow-up'} size={22} color={text.trim() ? colors.onPrimary : colors.textMuted} />
          </Pressable>
        </SafeAreaView>
      </KeyboardAvoidingView>
      </View>

      <GifPicker visible={gifOpen} onClose={() => setGifOpen(false)} onPick={(url) => send({ kind: 'text', body: url, replyToId: null, mentions: [] })} />
      <Modal visible={!!menu} transparent animationType="fade" onRequestClose={() => setMenu(null)}>
        <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={() => setMenu(null)} accessibilityLabel="Close menu">
          <View style={[styles.sheet, { backgroundColor: colors.elevated }]}>
            {menu?.message ? (
              <View style={styles.quick}>
                {QUICK_REACTIONS.map((e) => {
                  const on = reactions.data?.get(menu.message!.id)?.find((r) => r.emoji === e)?.users.includes(userId ?? '') ?? false;
                  return (
                    <Pressable key={e} accessibilityRole="button" accessibilityLabel={`React ${e}`} style={styles.quickBtn}
                      onPress={() => { toggleReaction.mutate({ messageId: menu.message!.id, emoji: e, on: !on }); setMenu(null); }}>
                      <Text style={{ fontSize: 26 }}>{e}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            {menu?.message ? <Button label="Reply" variant="ghost" icon="arrow-undo" onPress={() => { setReplyTo(menu); setMenu(null); }} /> : null}
            {menu?.body ? <Button label="Copy" variant="ghost" icon="copy-outline" onPress={() => { void Clipboard.setStringAsync(menu.body ?? ''); setMenu(null); }} /> : null}
            {menu?.message ? <Button label={menu.message.pinned_at ? 'Unpin' : 'Pin'} variant="ghost" icon="pin-outline"
              onPress={() => { actions.pin.mutate({ id: menu.message!.id, pinned: !menu.message!.pinned_at }); setMenu(null); }} /> : null}
            {menu?.message && menu.senderId === userId && (menu.kind === 'text' || menu.kind === 'image') ? (
              <Button label="Edit" variant="ghost" icon="create-outline" onPress={() => { setEditing(menu); setText(menu.body ?? ''); setMenu(null); }} />
            ) : null}
            {menu?.message && (menu.senderId === userId || isAdmin) ? (
              <Button label="Delete" variant="ghost" icon="trash-outline" onPress={() => {
                const id = menu.message!.id;
                setMenu(null);
                Alert.alert('Delete message?', 'It will be removed for everyone.', [{ text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => actions.remove.mutate(id) }]);
              }} />
            ) : null}
            {menu?.message && menu.senderId !== userId ? <Button label="Report" variant="ghost" icon="flag-outline" onPress={() => { setReport(menu); setMenu(null); }} /> : null}
          </View>
        </Pressable>
      </Modal>
      <ReportSheet visible={!!report} onClose={() => setReport(null)} groupId={gid} targetType="message" targetId={report?.message?.id ?? ''} authorId={report?.senderId} />
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  pinned: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs, padding: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, minHeight: 44, maxHeight: 140, borderRadius: radii.lg, paddingHorizontal: spacing.md, paddingTop: 12, paddingBottom: 12, fontSize: 16 },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  replyBar: { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.lg },
  suggest: { marginHorizontal: spacing.md, borderRadius: radii.md, borderWidth: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl, padding: spacing.lg, paddingBottom: spacing.huge, gap: spacing.xs },
  quick: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: spacing.sm },
  quickBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
