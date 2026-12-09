import { useTranslation } from 'react-i18next';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { goBack } from '@/lib/nav';
import { Alert } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { sendEmailCode, sendPhoneCode, verifyEmailCode, verifyPhoneCode } from '@/features/auth/signIn';
import { formatPhone } from '@/lib/phone';
import { friendlyError } from '@/lib/errors';

export default function Verify() {
  const { t } = useTranslation();
  const { email = '', phone = '' } = useLocalSearchParams<{ email?: string; phone?: string }>();
  const byPhone = !!phone;
  const router = useRouter();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(60);
  useEffect(() => {
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  const verify = async (value = code) => {
    if (!/^\d{6,8}$/.test(value)) return;
    setBusy(true);
    try {
      await (byPhone ? verifyPhoneCode(phone, value) : verifyEmailCode(email, value));
    } catch (e) {
      Alert.alert('That code didn\'t work', `${friendlyError(e)} ${byPhone ? 'Text codes expire after a few minutes.' : 'Codes expire after one hour.'}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <Button label={t('auth.back')} icon="chevron-back" variant="ghost" size="sm" onPress={() => goBack(router)} style={{ alignSelf: 'flex-start' }} />
      <Text variant="title">{byPhone ? 'Check your texts' : t('auth.checkEmail')}</Text>
      <Text color="muted">We sent a sign-in code (6 to 8 digits) to {byPhone ? formatPhone(phone) : email}.</Text>
      <TextField label={t('auth.code')} value={code} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode"
        maxLength={8} autoFocus testID="otp-input"
        onChangeText={(v) => {
          const d = v.replace(/\D/g, '');
          setCode(d);
          if (d.length === 8) void verify(d);
        }} />
      <Button label={t('auth.verify')} onPress={() => verify()} loading={busy} disabled={code.length < 6} testID="otp-submit" />
      <Button label={cooldown ? `Resend code in ${cooldown}s` : 'Resend code'} variant="ghost" disabled={cooldown > 0}
        onPress={async () => {
          try {
            await (byPhone ? sendPhoneCode(phone) : sendEmailCode(email));
            setCooldown(60);
          } catch (e) {
            Alert.alert("Couldn't resend", friendlyError(e));
          }
        }} />
    </Screen>
  );
}
