import { Stack } from 'expo-router';
import { useAppTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

export default function SettingsLayout() {
  const { colors } = useAppTheme();
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: colors.background }, headerTintColor: colors.text, headerShadowVisible: false,
      headerTitleStyle: { fontFamily: fonts.bodyBold }, contentStyle: { backgroundColor: colors.background }, headerBackTitle: 'Back' }}>
      <Stack.Screen name="profile" options={{ title: 'Edit profile' }} />
      <Stack.Screen name="group" options={{ title: 'Group' }} />
      <Stack.Screen name="appearance" options={{ title: 'Appearance & language' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
      <Stack.Screen name="account" options={{ title: 'Privacy & account' }} />
    </Stack>
  );
}
