import { Fraunces_600SemiBold, Fraunces_700Bold } from '@expo-google-fonts/fraunces';
import { NotoSansTelugu_400Regular, NotoSansTelugu_600SemiBold } from '@expo-google-fonts/noto-sans-telugu';
import { PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans';
import NetInfo from '@react-native-community/netinfo';
import { focusManager, onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { SplashScreen, Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import i18n from '@/i18n';
import { HeaderBack } from '@/components/ui/HeaderBack';
import { Text } from '@/components/ui/Text';
import { LoadingState } from '@/components/ui/States';
import { SaladIntro } from '@/components/motion/SaladIntro';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { useOutbox } from '@/features/chat/outbox';
import { useActiveGroup } from '@/features/groups/hooks';
import { useReviewQueueSync } from '@/features/reviews/sync';
import { useReviewQueue } from '@/features/reviews/queue';
import { usePushLifecycle } from '@/features/notifications/hooks';
import { useMyProfile } from '@/features/profile/hooks';
import { env } from '@/lib/env';
import { captureInviteFromUrl, clearPendingInvite, peekPendingInvite } from '@/lib/pendingInvite';
import { usePreferences } from '@/lib/preferences';
import { queryClient } from '@/lib/query';
import { DialogHost } from '@/components/ui/Dialog';
import { AppThemeProvider, useAppTheme } from '@/theme/ThemeProvider';
import type { AccentKey } from '@/theme/tokens';

void SplashScreen.preventAutoHideAsync();

captureInviteFromUrl();

onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((s) => setOnline(!!s.isConnected)));
AppState.addEventListener('change', (s) => focusManager.setFocused(s === 'active'));

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Fraunces_600SemiBold, Fraunces_700Bold, PlusJakartaSans_400Regular, PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, NotoSansTelugu_400Regular, NotoSansTelugu_600SemiBold,
  });
  if (!fontsLoaded) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <ThemedRoot />
          </AuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function ThemedRoot() {
  const profile = useMyProfile();
  return (
    <AppThemeProvider accentKey={(profile.data?.accent_color as AccentKey | undefined) ?? null}>
      <Navigator />
    </AppThemeProvider>
  );
}

function Navigator() {
  const { session, initializing } = useAuth();
  const { group, isLoading: groupsLoading } = useActiveGroup();
  const { colors, scheme } = useAppTheme();
  const language = usePreferences((s) => s.language);
  // Web: browser scrollbars follow the app theme instead of staying bright white in dark mode.
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.documentElement.style.colorScheme = scheme;
  }, [scheme]);
  usePushLifecycle();
  useReviewQueueSync();

  useEffect(() => {
    void i18n.changeLanguage(language);
  }, [language]);
  useEffect(() => {
    if (!session) { useOutbox.getState().clear(); useReviewQueue.getState().clear(); }
  }, [session]);

  const ready = !initializing && (!session || !groupsLoading);

  // Right after signing in: open a remembered invite link, otherwise send a new member (no group yet) to the
  // welcome screen. Without this the router drops them on the bare "Join a group" form.
  const router = useRouter();
  const pathname = usePathname();
  const wasSignedIn = useRef<boolean | null>(null);
  useEffect(() => {
    if (!ready) return;
    const signedIn = !!session;
    const justSignedIn = wasSignedIn.current === false && signedIn;
    const firstLoad = wasSignedIn.current === null;
    wasSignedIn.current = signedIn;
    if (!signedIn) return;
    const invite = peekPendingInvite();
    if (invite && (justSignedIn || firstLoad)) {
      clearPendingInvite();
      if (!(pathname === '/join' && firstLoad)) router.replace({ pathname: '/join', params: { code: invite } });
      return;
    }
    if (justSignedIn && !group && pathname !== '/onboarding') router.replace('/onboarding');
  }, [ready, session, group, pathname, router]);
  // The native splash hands over straight away to the animated salad intro, which stays up until
  // it has played and auth/groups are loaded.
  const [introDone, setIntroDone] = useState(false);
  const finishIntro = useCallback(() => setIntroDone(true), []);
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  if (!env.isConfigured) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: colors.background }}>
        <Text variant="title">Backend not configured</Text>
        <Text color="muted">Copy app/.env.example to app/.env and set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.</Text>
      </View>
    );
  }

  const signedIn = !!session;
  const hasGroup = !!group;
  return (
    <>
      {ready ? (
        Platform.OS === 'web' ? (
          // Very wide monitors: cap the app and centre it. Pages size themselves inside (see Screen, Grid, the tab rail).
          <View style={{ flex: 1, backgroundColor: colors.surfaceAlt }}>
            <View style={{ flex: 1, width: '100%', maxWidth: 1440, alignSelf: 'center', backgroundColor: colors.background, overflow: 'hidden' }}>
              <AppStack signedIn={signedIn} hasGroup={hasGroup} />
            </View>
          </View>
        ) : <AppStack signedIn={signedIn} hasGroup={hasGroup} />
      ) : <View style={{ flex: 1, backgroundColor: colors.background }}>{introDone ? <LoadingState /> : null}</View>}
      {introDone ? null : <SaladIntro ready={ready} onDone={finishIntro} />}
    </>
  );
}

function AppStack({ signedIn, hasGroup }: { signedIn: boolean; hasGroup: boolean }) {
  const { colors, scheme } = useAppTheme();
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={({ navigation }) => ({ headerShown: false, contentStyle: { backgroundColor: colors.background }, headerTintColor: colors.text,
        headerStyle: { backgroundColor: colors.background }, headerTitleStyle: { fontFamily: 'PlusJakartaSans_700Bold' }, headerShadowVisible: false,
        // Web: a page opened from a link or a refresh has nothing to go back to, so give its header a way home.
        ...(Platform.OS === 'web' && !navigation.canGoBack() ? { headerLeft: () => <HeaderBack /> } : {}) })}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !hasGroup}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && hasGroup}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="add/restaurant" options={{ presentation: 'modal' }} />
          <Stack.Screen name="add/dish" options={{ presentation: 'modal' }} />
          <Stack.Screen name="restaurant/[id]/index" />
          <Stack.Screen name="restaurant/[id]/review" options={{ presentation: 'modal' }} />
          <Stack.Screen name="dish/[id]/index" />
          <Stack.Screen name="dish/[id]/review" options={{ presentation: 'modal' }} />
          <Stack.Screen name="search" options={{ animation: 'fade' }} />
          <Stack.Screen name="member/[id]" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="poll/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="poll/[id]" />
          <Stack.Screen name="roulette" />
          <Stack.Screen name="invite-contacts" />
          <Stack.Screen name="nearby" />
          <Stack.Screen name="fun/index" />
          <Stack.Screen name="fun/[kind]" />
          <Stack.Screen name="games/index" />
          <Stack.Screen name="games/[id]" />
          <Stack.Screen name="dm/index" />
          <Stack.Screen name="dm/[id]" />
          <Stack.Screen name="collections" options={{ headerShown: true, title: i18n.t('coll.title'), headerStyle: { backgroundColor: colors.background }, headerTintColor: colors.text, headerShadowVisible: false }} />
          <Stack.Screen name="collection/[id]" options={{ headerShown: true, title: '', headerStyle: { backgroundColor: colors.background }, headerTintColor: colors.text, headerShadowVisible: false }} />
          <Stack.Screen name="timeline" options={{ headerShown: true, title: i18n.t('timeline.title'), headerStyle: { backgroundColor: colors.background }, headerTintColor: colors.text, headerShadowVisible: false }} />
          <Stack.Screen name="map" options={{ headerShown: true, title: 'Map', headerStyle: { backgroundColor: colors.background }, headerTintColor: colors.text, headerShadowVisible: false }} />
          <Stack.Screen name="wrapped" options={{ headerShown: true, title: 'Food Wrapped', headerStyle: { backgroundColor: colors.background }, headerTintColor: colors.text, headerShadowVisible: false }} />
          <Stack.Screen name="notifications" options={{ headerShown: true, title: i18n.t('notif.title'), headerStyle: { backgroundColor: colors.background }, headerTintColor: colors.text, headerShadowVisible: false }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="join" options={{ presentation: 'modal' }} />
        </Stack.Protected>
        <Stack.Screen name="auth/callback" />
        <Stack.Screen name="legal/[doc]" options={{ presentation: 'modal' }} />
      </Stack>
      <DialogHost />
    </>
  );
}
