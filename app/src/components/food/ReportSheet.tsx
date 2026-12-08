import { useState } from 'react';
import { View } from 'react-native';
import { Modal } from '@/components/ui/Modal';
import { Alert } from '@/components/ui/Dialog';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Text } from '../ui/Text';
import { TextField } from '../ui/TextField';
import { REPORT_REASONS, useBlockUser, useReport } from '@/features/moderation/hooks';
import { friendlyError } from '@/lib/errors';
import type { Enums } from '@/lib/supabase';
import { useAppTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

/** Report content to group admins, optionally blocking the author. */
export function ReportSheet({ visible, onClose, groupId, targetType, targetId, authorId }: {
  visible: boolean; onClose: () => void; groupId: string; targetType: Enums<'report_target'>; targetId: string; authorId?: string | null;
}) {
  const { colors } = useAppTheme();
  const [reason, setReason] = useState<Enums<'report_reason'> | null>(null);
  const [details, setDetails] = useState('');
  const report = useReport(groupId);
  const block = useBlockUser();
  const submit = async (alsoBlock: boolean) => {
    if (!reason) return;
    try {
      await report.mutateAsync({ target_type: targetType, target_id: targetId, reason, details: details.trim() || undefined });
      if (alsoBlock && authorId) await block.mutateAsync({ blockedId: authorId, block: true });
      onClose();
      Alert.alert('Thanks for reporting', alsoBlock ? 'Group admins will review it, and you will no longer see content from this person.' : 'Group admins will review it.');
    } catch (e) {
      Alert.alert("Couldn't send report", friendlyError(e));
    }
  };
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, padding: spacing.lg, gap: spacing.lg }}>
        <Text variant="title" accessibilityRole="header">Report</Text>
        <Text color="muted">What's wrong? Reports go to this group's admins.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {REPORT_REASONS.map((r) => <Chip key={r.value} label={r.label} selected={reason === r.value} onPress={() => setReason(r.value)} />)}
        </View>
        <TextField label="Details (optional)" value={details} onChangeText={setDetails} multiline maxLength={1000} />
        <Button label="Send report" disabled={!reason} loading={report.isPending} onPress={() => submit(false)} />
        {authorId ? <Button label="Report and block this person" variant="danger" disabled={!reason} onPress={() => submit(true)} /> : null}
        <Button label="Cancel" variant="ghost" onPress={onClose} />
      </SafeAreaView>
    </Modal>
  );
}
