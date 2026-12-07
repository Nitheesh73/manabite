import { zodResolver } from '@hookform/resolvers/zod';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { Logo } from '@/components/brand/Logo';
import { sendEmailCode, signInWithAppleNative, signInWithOAuthBrowser } from '@/features/auth/signIn';
import { friendlyError } from '@/lib/errors';
import { useAppTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

const schema = z.object({ email: z.string().trim().email('Enter a valid email address') });

export default function Welcome() {
  const router = useRouter();
  const { colors, scheme } = useAppTheme();
  const [busy, setBusy] = useState<null | 'email' | 'google' | 'apple'>(null);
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

  return (
    <Screen edges={['top', 'bottom']}>
      <Animated.View entering={FadeInDown.duration(400)} style={styles.hero}>
        <Logo size={88} />
        <Text variant="hero" center>ManaBite</Text>
        <Text variant="subheading" color="muted" center>Good food. Great friends. Never forget a bite.</Text>
      </Animated.View>
      <View style={{ gap: spacing.md }}>
        <Controller control={control} name="email" render={({ field }) => (
          <TextField label="Email" placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email"
            textContentType="emailAddress" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur}
            error={formState.errors.email?.message} returnKeyType="send" onSubmitEditing={() => onEmail()} testID="email-input" />
        )} />
        <Button label="Email me a sign-in code" icon="mail" onPress={() => onEmail()} loading={busy === 'email'} testID="email-submit" />
        <View style={styles.divider}><View style={[styles.line, { backgroundColor: colors.border }]} /><Text variant="caption" color="muted">or</Text><View style={[styles.line, { backgroundColor: colors.border }]} /></View>
        {Platform.OS === 'ios' ? (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={scheme === 'dark' ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={999} style={{ height: 50 }} onPress={() => run('apple', signInWithAppleNative)} />
        ) : (
          <Button label="Continue with Apple" icon="logo-apple" variant="secondary" loading={busy === 'apple'} onPress={() => run('apple', () => signInWithOAuthBrowser('apple'))} />
        )}
        <Button label="Continue with Google" icon="logo-google" variant="secondary" loading={busy === 'google'} onPress={() => run('google', () => signInWithOAuthBrowser('google'))} />
      </View>
      <Text variant="caption" color="muted" center>
        ManaBite is invite-only. Signing in doesn't give access to any group until a friend invites you.
      </Text>
      <View style={styles.links}>
        <Button label="Privacy" variant="ghost" size="sm" onPress={() => router.push('/legal/privacy')} />
        <Button label="Terms" variant="ghost" size="sm" onPress={() => router.push('/legal/terms')} />
      </View>
    </Screen>
  );
}
const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.huge, marginBottom: spacing.xxl },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  line: { flex: 1, height: StyleSheet.hairlineWidth },
  links: { flexDirection: 'row', justifyContent: 'center' },
});
