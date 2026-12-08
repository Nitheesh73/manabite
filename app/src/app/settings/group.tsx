import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { shareText } from '@/lib/share';
import { Alert } from '@/components/ui/Dialog';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { ToggleRow } from '@/components/ui/Toggle';
import { useAuth } from '@/features/auth/AuthProvider';
import { formatInviteCode, useGroupAdmin, useInvitations, useJoinRequests } from '@/features/groups/admin';
import { useActiveGroup, useCreateGroup, useGroupMembers, useRedeemInvite, type GroupMember } from '@/features/groups/hooks';
import { friendlyError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { usePreferences } from '@/lib/preferences';
import { spacing } from '@/theme/tokens';

export default function GroupSettings() {
  const router = useRouter();
  const { userId } = useAuth();
  const { group, groups } = useActiveGroup();
  const setActive = usePreferences((s) => s.setActiveGroup);
  const createGroup = useCreateGroup();
  const [newName, setNewName] = useState('');
  const gid = group?.id ?? '';
  const role = group?.role;
  const isAdmin = role === 'owner' || role === 'admin';
  const members = useGroupMembers(gid);
  const invites = useInvitations(gid, isAdmin);
  const requests = useJoinRequests(gid, isAdmin);
  const admin = useGroupAdmin(gid);
  const redeem = useRedeemInvite();
  const [hours, setHours] = useState(72);
  const [maxUses, setMaxUses] = useState(5);
  const [approval, setApproval] = useState(true);
  const [newCode, setNewCode] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const memberMap = new Map((members.data ?? []).map((m) => [m.user_id, m]));
  const fail = (title: string) => (e: unknown) => Alert.alert(title, friendlyError(e));

  const createInvite = () => admin.createInvite.mutate({ hours, maxUses, requiresApproval: approval }, {
    onSuccess: (r) => { setNewCode(r.code); void invites.refetch(); }, onError: fail("Couldn't create invite"),
  });
  const shareInvite = (code: string) => shareText(
    `Join our ManaBite food group "${group?.name}" 🍛\nInvite code: ${formatInviteCode(code)}\n${Linking.createURL('join', { queryParams: { code } })}\n(Expires in ${hours < 48 ? `${hours} hours` : `${Math.round(hours / 24)} days`}.)`,
  );

  const memberActions = (m: GroupMember) => {
    const name = m.profile?.display_name ?? 'this member';
    const opts: { text: string; onPress?: () => void; style?: 'cancel' | 'destructive' }[] = [];
    if (role === 'owner' && m.role === 'member') opts.push({ text: 'Make admin', onPress: () => admin.setRole.mutate({ userId: m.user_id, role: 'admin' }, { onError: fail('Not changed') }) });
    if (role === 'owner' && m.role === 'admin') opts.push({ text: 'Remove admin role', onPress: () => admin.setRole.mutate({ userId: m.user_id, role: 'member' }, { onError: fail('Not changed') }) });
    if (role === 'owner') opts.push({ text: 'Transfer ownership', onPress: () => Alert.alert(`Make ${name} the owner?`, 'You will become an admin.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Transfer', style: 'destructive', onPress: () => admin.transfer.mutate(m.user_id, { onError: fail('Not transferred') }) }]) });
    if (m.role !== 'owner' && (role === 'owner' || (role === 'admin' && m.role === 'member'))) opts.push({ text: 'Remove from group', style: 'destructive', onPress: () => Alert.alert(`Remove ${name}?`, 'They will immediately lose access to this group.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => admin.remove.mutate(m.user_id, { onError: fail('Not removed') }) }]) });
    opts.push({ text: 'View profile', onPress: () => router.push({ pathname: '/member/[id]', params: { id: m.user_id } }) });
    opts.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert(name, m.role, opts);
  };

  return (
    <Screen edges={[]}>
      {groups.length > 1 ? (
        <Card style={{ gap: spacing.sm }}>
          <Text variant="subheading">Your groups</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {groups.map((g) => <Chip key={g.id} label={g.name} selected={g.id === gid} onPress={() => setActive(g.id)} />)}
          </View>
        </Card>
      ) : null}
      <Card style={{ gap: spacing.xs }}>
        <Text variant="title">{group?.name}</Text>
        {group?.description ? <Text color="muted">{group.description}</Text> : null}
        <Text variant="caption" color="muted">You are {role === 'owner' ? 'the owner' : `a${role === 'admin' ? 'n admin' : ' member'}`}. Private and invite-only.</Text>
      </Card>

      {isAdmin && requests.data?.length ? (
        <>
          <SectionHeader title={`Join requests (${requests.data.length})`} />
          {requests.data.map((r) => (
            <Card key={r.id} style={{ gap: spacing.sm }}>
              <Text>New request · {formatDate(r.created_at)}</Text>
              <Text variant="caption" color="muted">Only approve people you know. They'll see all of this group's places, reviews and chat.</Text>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <Button label="Approve" size="sm" onPress={() => admin.decide.mutate({ id: r.id, approve: true }, { onError: fail('Not approved') })} />
                <Button label="Decline" size="sm" variant="secondary" onPress={() => admin.decide.mutate({ id: r.id, approve: false }, { onError: fail('Not declined') })} />
              </View>
            </Card>
          ))}
        </>
      ) : null}

      {isAdmin ? (
        <Card style={{ gap: spacing.md }}>
          <Text variant="subheading">Invite friends</Text>
          <Text variant="caption" color="muted">Expires after</Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
            {[[24, '1 day'], [72, '3 days'], [168, '7 days'], [720, '30 days']].map(([h, l]) => <Chip key={h} label={l as string} selected={hours === h} onPress={() => setHours(h as number)} />)}
          </View>
          <Text variant="caption" color="muted">Can be used</Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {[1, 5, 10, 25].map((n) => <Chip key={n} label={n === 1 ? 'Once' : `${n} times`} selected={maxUses === n} onPress={() => setMaxUses(n)} />)}
          </View>
          <ToggleRow label="Admin approval required" hint="Recommended. You approve each person after they enter the code." value={approval} onChange={setApproval} />
          <Button label="Create invite code" icon="key-outline" onPress={createInvite} loading={admin.createInvite.isPending} />
          <Button label="Invite from contacts" icon="people-outline" variant="secondary" onPress={() => router.push('/invite-contacts')} />
          {newCode ? (
            <Card style={{ gap: spacing.sm, alignItems: 'center' }}>
              <Text variant="caption" color="muted">Shown once. Share it privately.</Text>
              <Text variant="hero" selectable accessibilityLabel={`Invite code ${newCode.split('').join(' ')}`}>{formatInviteCode(newCode)}</Text>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <Button label="Copy" size="sm" variant="secondary" icon="copy-outline" onPress={() => Clipboard.setStringAsync(newCode)} />
                <Button label="Share" size="sm" icon="share-outline" onPress={() => shareInvite(newCode)} />
              </View>
            </Card>
          ) : null}
          {invites.data?.length ? <Text variant="subheading">Active invites</Text> : null}
          {invites.data?.map((i) => (
            <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <Text style={{ flex: 1 }} variant="caption">…{i.code_hint} · {i.use_count}/{i.max_uses} used · expires {formatDate(i.expires_at)}{i.requires_approval ? ' · approval' : ''}</Text>
              <Button label="Revoke" size="sm" variant="ghost" onPress={() => admin.revokeInvite.mutate(i.id, { onError: fail('Not revoked') })} />
            </View>
          ))}
        </Card>
      ) : null}

      <SectionHeader title={`Members (${members.data?.length ?? 0})`} />
      {(members.data ?? []).map((m) => (
        <Card key={m.user_id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <Avatar name={m.profile?.display_name ?? ''} path={m.profile?.avatar_path} preset={m.profile?.avatar_preset} accent={m.profile?.accent_color} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{m.profile?.display_name}{m.user_id === userId ? ' (you)' : ''}</Text>
            <Text variant="caption" color="muted">{m.role}{m.profile?.food_title ? ` · ${m.profile.food_title}` : ''}</Text>
          </View>
          {m.user_id !== userId ? <Button label="Manage" size="sm" variant="ghost" onPress={() => memberActions(m)} /> : null}
        </Card>
      ))}

      <Card style={{ gap: spacing.md }}>
        <Text variant="subheading">Start a new group</Text>
        <Text variant="caption" color="muted">Each group has its own places, chat and polls.</Text>
        <TextField label="Group name" value={newName} onChangeText={setNewName} maxLength={60} />
        <Button label="Create group" icon="add-circle" disabled={!newName.trim()} loading={createGroup.isPending}
          onPress={() => createGroup.mutate({ name: newName.trim() }, { onSuccess: () => { setNewName(''); Alert.alert('Group created', `You are now in ${newName.trim()}.`); }, onError: fail("Couldn't create the group") })} />
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Text variant="subheading">Join another group</Text>
        <TextField label="Invite code" value={joinCode} onChangeText={setJoinCode} autoCapitalize="characters" autoCorrect={false} />
        <Button label="Join" variant="secondary" disabled={joinCode.replace(/\W/g, '').length < 8} loading={redeem.isPending}
          onPress={() => redeem.mutate(joinCode, { onSuccess: (r) => { setJoinCode(''); Alert.alert(r.status === 'pending' ? 'Request sent' : 'Joined!', r.group_name); }, onError: fail("Couldn't join") })} />
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <Button label="Leave group" variant="secondary" icon="exit-outline" onPress={() => Alert.alert('Leave this group?', role === 'owner' && (members.data?.length ?? 0) > 1
          ? 'Transfer ownership to someone else first.' : 'You will lose access to its places, reviews and chat. Your private collections in it are deleted.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Leave', style: 'destructive', onPress: () => admin.leave.mutate(undefined, { onSuccess: () => setActive(null), onError: fail("Couldn't leave") }) }])} />
        {role === 'owner' ? <Button label="Delete group" variant="danger" icon="trash-outline" onPress={() => Alert.alert('Delete the whole group?', 'All places, dishes, reviews, photos and chat in this group are permanently deleted for everyone. This cannot be undone.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete forever', style: 'destructive', onPress: () => admin.deleteGroup.mutate(undefined, { onSuccess: () => setActive(null), onError: fail('Not deleted') }) }])} /> : null}
      </Card>
      {memberMap.size === 0 ? null : null}
    </Screen>
  );
}
