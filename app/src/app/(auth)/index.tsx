import { useTranslation } from 'react-i18next';
import { zodResolver } from '@hookform/resolvers/zod';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Platform, StyleSheet, View } from 'react-native';
import { Alert } from '@/components/ui/Dialog';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { Logo } from '@/components/brand/Logo';
import { useAuthProviders } from '@/features/auth/providers';
import { sendEmailCode, sendPhoneCode, signInWithAppleNative, signInWithOAuthBrowser } from '@/features/auth/signIn';
import { Chip } from '@/components/ui/Chip';
import { friendlyError } from '@/lib/errors';
import { normalizePhone, phoneSchemaMessage } from '@/lib/phone';
import { useAppTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { peekPendingInvite } from '@/lib/pendingInvite';

const schema = z.object({ email: z.string().trim().email('Enter a valid email address') });
const phoneSchema = z.object({ phone: z.string().refine((v) => normalizePhone(v) !== null, phoneSchemaMessage) });

export default function Welcome() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, scheme } = useAppTheme();
  const [busy, setBusy] = useState<null | 'email' | 'phone' | 'google' | 'apple'>(null);
  const [mode, setMode] = useState<'email' | 'phone'>('email');
  const phoneForm = useForm({ resolver: zodResolver(phoneSchema), defaultValues: { phone: '' } });
  const onPhone = phoneForm.handleSubmit(async ({ phone }) => {
    setBusy('phone');
    try {
      await sendPhoneCode(phone);
      router.push({ pathname: '/(auth)/verify', params: { phone: normalizePhone(phone)! } });
    } catch (e) {
      Alert.alert("Couldn't send the code", friendlyError(e));
    } finally {
      setBusy(null);
    }
  });
  const social = useAuthProviders();
  const { control, handleSubmit, formState } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '' } });

  const run = async (kind: 'google' | 'apple', fn: () => Promise<unknown>) => {
    setBusy(kind);
    try {
      await fn();
    } catch (e) {
      Alert.alert('Sign-in failed', friendlyError(e));
    } finally {
      setBusy(null);
    }
  };

  const onEmail = handleSubmit(async ({ email }) => {
    setBusy('email');
    try {
      await sendEmailCode(email);
      router.push({ pathname: '/(auth)/verify', params: { email } });
    } catch (e) {
      Alert.alert("Couldn't send the code", friendlyError(e));
    } finally {
      setBusy(null);
    }
  });

  const invited = !!peekPendingInvite();
  return (
    <Screen edges={['top', 'bottom']}>
      <Animated.View entering={FadeInDown.duration(400)} style={styles.hero}>
        <Logo size={88} />
        <Text variant="hero" center>ManaBite</Text>
        <Text variant="subheading" color="muted" center>{t('auth.tagline')}</Text>
        {invited ? <Text variant="bodyStrong" color="primary" center>🎉 You&apos;re invited! Sign in and we&apos;ll take you to your friends&apos; group.</Text> : null}
      </Animated.View>
      <View style={{ gap: spacing.md }}>
        {social.phone ? (
          <View style={styles.modes}>
            <Chip label="Email" emoji="✉️" selected={mode === 'email'} onPress={() => setMode('email')} testID="mode-email" />
            <Chip label="Phone" emoji="📱" selected={mode === 'phone'} onPress={() => setMode('phone')} testID="mode-phone" />
          </View>
        ) : null}
        {mode === 'email' || !social.phone ? (
          <>
            <Controller control={control} name="email" render={({ field }) => (
              <TextField label={t('auth.email')} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email"
                textContentType="emailAddress" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur}
                error={formState.errors.email?.message} returnKeyType="send" onSubmitEditing={() => onEmail()} testID="email-input" />
            )} />
            <Button label={t('auth.emailMe')} icon="mail" onPress={() => onEmail()} loading={busy === 'email'} testID="email-submit" />
          </>
        ) : (
          <>
            <Controller control={phoneForm.control} name="phone" render={({ field }) => (
              <TextField label="Mobile number" placeholder="+1 214 555 0134" keyboardType="phone-pad" autoComplete="tel"
                textContentType="telephoneNumber" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur}
                error={phoneForm.formState.errors.phone?.message} returnKeyType="send" onSubmitEditing={() => onPhone()} testID="phone-input" />
            )} />
            <Button label="Text me a code" icon="chatbubble-ellipses-outline" onPress={() => onPhone()} loading={busy === 'phone'} testID="phone-submit" />
          </>
        )}
        <Text variant="caption" color="muted" center>{t('auth.newHere')}</Text>
        {social.apple || social.google ? <View style={styles.divider}><View style={[styles.line, { backgroundColor: colors.border }]} /><Text variant="caption" color="muted">or</Text><View style={[styles.line, { backgroundColor: colors.border }]} /></View> : null}
        {!social.apple ? null : Platform.OS === 'ios' ? (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={scheme === 'dark' ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={999} style={{ height: 50 }} onPress={() => run('apple', signInWithAppleNative)} />
        ) : (
          <Button label={t('auth.apple')} icon="logo-apple" variant="secondary" loading={busy === 'apple'} onPress={() => run('apple', () => signInWithOAuthBrowser('apple'))} />
        )}
        {social.google ? <Button label={t('auth.google')} icon="logo-google" variant="secondary" loading={busy === 'google'} onPress={() => run('google', () => signInWithOAuthBrowser('google'))} /> : null}
      </View>
      <Text variant="caption" color="muted" center>
        Groups are private. Your friends' groups and chats stay hidden until they invite you.
      </Text>
      <View style={styles.links}>
        <Button label={t('auth.privacy')} variant="ghost" size="sm" onPress={() => router.push('/legal/privacy')} />
        <Button label={t('auth.terms')} variant="ghost" size="sm" onPress={() => router.push('/legal/terms')} />
      </View>
    </Screen>
  );
}
const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.huge, marginBottom: spacing.xxl },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  line: { flex: 1, height: StyleSheet.hairlineWidth },
  links: { flexDirection: 'row', justifyContent: 'center' },
  modes: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' },
});
