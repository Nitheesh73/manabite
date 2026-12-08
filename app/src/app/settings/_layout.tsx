import { Stack } from 'expo-router';
import { HeaderBack } from '@/components/ui/HeaderBack';
import { useAppTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

export default function SettingsLayout() {
  const { colors } = useAppTheme();
  return (
    <Stack screenOptions={({ navigation }) => ({ headerStyle: { backgroundColor: colors.background }, headerTintColor: colors.text, headerShadowVisible: false,
      headerTitleStyle: { fontFamily: fonts.bodyBold }, contentStyle: { backgroundColor: colors.background }, headerBackTitle: 'Back',
      // The first settings page has nothing behind it in this stack; still give it a way back to Profile (or home).
      ...(navigation.canGoBack() ? {} : { headerLeft: () => <HeaderBack /> }) })}>
      <Stack.Screen name="profile" options={{ title: 'Edit profile' }} />
      <Stack.Screen name="group" options={{ title: 'Group' }} />
      <Stack.Screen name="appearance" options={{ title: 'Appearance & language' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
      <Stack.Screen name="account" options={{ title: 'Privacy & account' }} />
    </Stack>
  );
}
