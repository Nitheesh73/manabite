import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';

/** Android needs the channel to exist before any push arrives (pushes name channelId 'default'). */
export async function ensureAndroidChannel() {
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'ManaBite', importance: AndroidImportance.DEFAULT });
}

let registeredToken: string | null = null;

/** Ask for permission (only when called from a user action) and register this device. Returns whether push is on. */
export async function enablePush(): Promise<'granted' | 'denied' | 'unavailable'> {
  if (!Device.isDevice) return 'unavailable';
  await ensureAndroidChannel();
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return 'denied';
  const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
  if (!projectId) return 'unavailable';
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  const { error } = await supabase.rpc('register_device', { p_token: token, p_platform: Platform.OS === 'ios' ? 'ios' : 'android' });
  if (error) throw error;
  registeredToken = token;
  return 'granted';
}

/** Call BEFORE signing out so this device stops receiving the account's pushes. */
export async function disablePush(): Promise<void> {
  if (!registeredToken) return;
  await supabase.rpc('unregister_device', { p_token: registeredToken });
  registeredToken = null;
}

