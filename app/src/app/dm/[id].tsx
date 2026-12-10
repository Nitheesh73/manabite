import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { goBack } from '@/lib/nav';
import { Alert } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import { LoadingState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { markDirectRead, useDeleteDirect, useDirectMessages, useSendDirect } from '@/features/dm/hooks';
import { useKeyboardInset } from '@/lib/useKeyboardInset';
import { friendlyError } from '@/lib/errors';
import { isGifMessage } from '@/lib/gif';
import { Image } from 'expo-image';
import { useQueryClient } from '@tanstack/react-query';
import { fonts, radii, spacing } from '@/theme/tokens';
import { useAppTheme } from '@/theme/ThemeProvider';
import { enterToSend } from '@/lib/enterToSend';

function newId() {
  const h = '0123456789abcdef';
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return h[c === 'x' ? r : (r & 3) | 8]!; });
}

export default function DirectChat() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const router = useRouter();
  const { colors, accent } = useAppTheme();
  const { userId } = useAuth();
  const qc = useQueryClient();
  const msgs = useDirectMessages(id);
  const send = useSendDirect(id);
  const del = useDeleteDirect(id);
  const [text, setText] = useState('');
  const list = useRef<FlatList>(null);
  const [kbRef, kbInset] = useKeyboardInset();
  useEffect(() => { if (kbInset > 0) requestAnimationFrame(() => list.current?.scrollToEnd({ animated: true })); }, [kbInset]);
  useEffect(() => { void markDirectRead(id, qc); }, [id, qc, msgs.data?.length]);

  const submit = () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    send.mutate({ body, clientId: newId() }, { onError: (e) => { setText(body); Alert.alert("Couldn't send", friendlyError(e)); } });
  };

  if (msgs.isLoading) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}><LoadingState label="Opening chat" /></SafeAreaView>;
  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.sm, borderBottomWidth: 1, borderColor: colors.border }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => goBack(router)} />
        <View style={{ flex: 1 }}>
          <Text variant="heading" numberOfLines={1} accessibilityRole="header">{name ?? 'Chat'}</Text>
          <Text variant="micro" color="muted">🔒 Private: only the two of you</Text>
        </View>
      </View>
      <View ref={kbRef} style={{ flex: 1, paddingBottom: kbInset }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList ref={list} data={msgs.data ?? []} keyExtractor={(m) => m.id} contentContainerStyle={{ padding: spacing.md, gap: 6 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={<Text color="muted" center style={{ marginTop: spacing.xxl }}>Say hi! Nobody else can see this chat.</Text>}
          renderItem={({ item }) => {
            const mine = item.sender_id === userId;
            const gone = !!item.deleted_at;
            return (
              <View style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
                <Pressable onLongPress={() => mine && !gone && Alert.alert('Delete this message?', 'It disappears for both of you.', [
                  { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => del.mutate(item.id) }])}
                  style={{ maxWidth: '80%', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.lg, backgroundColor: mine ? accent : colors.elevated, borderWidth: mine ? 0 : 1, borderColor: colors.border }}>
                  {gone ? <Text variant="caption" style={{ fontStyle: 'italic', color: mine ? colors.onPrimary : colors.textMuted }}>Message deleted</Text>
                    : isGifMessage(item.body) ? <Image source={{ uri: item.body!.trim() }} style={{ width: 200, height: 200, borderRadius: radii.md }} contentFit="cover" accessibilityLabel="GIF" />
                    : <Text style={{ color: mine ? colors.onPrimary : colors.text }}>{item.body}</Text>}
                </Pressable>
              </View>
            );
          }} />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, padding: spacing.sm, borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
          <TextInput value={text} onChangeText={setText} placeholder="Message" placeholderTextColor={colors.textMuted} multiline maxLength={2000} {...enterToSend(submit)} accessibilityLabel="Message"
            style={{ flex: 1, maxHeight: 120, color: colors.text, backgroundColor: colors.background, borderRadius: radii.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, fontFamily: fonts.body }} testID="dm-input" />
          <Pressable onPress={submit} disabled={!text.trim()} accessibilityRole="button" accessibilityLabel="Send" testID="dm-send"
            style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: text.trim() ? accent : colors.surfaceAlt }}>
            <Ionicons name="arrow-up" size={22} color={text.trim() ? colors.onPrimary : colors.textMuted} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}
