import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { normalizePhone, phoneSchemaMessage } from '@/lib/phone';
import { supabase } from '@/lib/supabase';

export const emailSchemaMessage = 'Enter a valid email address';

export async function sendEmailCode(email: string) {
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true } });
  if (error) throw error;
}

export async function verifyEmailCode(email: string, token: string) {
  const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: token.trim(), type: 'email' });
  if (error) throw error;
}

/** OAuth (Google; Apple on Android) via the system browser with PKCE. */
export async function signInWithOAuthBrowser(provider: 'google' | 'apple') {
  const redirectTo = Linking.createURL('auth/callback');
  const { data, error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: true } });
  if (error) throw error;
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return false;
  const { queryParams } = Linking.parse(result.url);
  const code = typeof queryParams?.code === 'string' ? queryParams.code : null;
  if (!code) throw new Error(typeof queryParams?.error_description === 'string' ? queryParams.error_description : 'Sign-in was cancelled');
  const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
  if (exErr) throw exErr;
  return true;
}

/** Native Sign in with Apple on iOS (required by App Store guideline 4.8 when Google is offered). */
export async function signInWithAppleNative() {
  if (Platform.OS !== 'ios') return signInWithOAuthBrowser('apple');
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  try {
    const cred = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashedNonce,
    });
    if (!cred.identityToken) throw new Error('Apple did not return an identity token');
    const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: cred.identityToken, nonce: rawNonce });
    if (error) throw error;
    const name = [cred.fullName?.givenName, cred.fullName?.familyName].filter(Boolean).join(' ');
    if (name) await supabase.auth.updateUser({ data: { full_name: name } });
    return true;
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return false;
    throw e;
  }
}

function requirePhone(phone: string) {
  const p = normalizePhone(phone);
  if (!p) throw new Error(phoneSchemaMessage);
  return p;
}

export async function sendPhoneCode(phone: string) {
  const { error } = await supabase.auth.signInWithOtp({ phone: requirePhone(phone), options: { shouldCreateUser: true, channel: 'sms' } });
  if (error) throw error;
}

export async function verifyPhoneCode(phone: string, token: string) {
  const { error } = await supabase.auth.verifyOtp({ phone: requirePhone(phone), token: token.trim(), type: 'sms' });
  if (error) throw error;
}

/** Adds (or changes) the email or phone on the signed-in account. A code goes to the new address/number. */
export async function startLink(kind: 'email' | 'phone', value: string) {
  const { error } = await supabase.auth.updateUser(kind === 'email' ? { email: value.trim().toLowerCase() } : { phone: requirePhone(value) });
  if (error) throw error;
}

export async function confirmLink(kind: 'email' | 'phone', value: string, token: string) {
  const { error } = kind === 'email'
    ? await supabase.auth.verifyOtp({ email: value.trim().toLowerCase(), token: token.trim(), type: 'email_change' })
    : await supabase.auth.verifyOtp({ phone: requirePhone(value), token: token.trim(), type: 'phone_change' });
  if (error) throw error;
}
