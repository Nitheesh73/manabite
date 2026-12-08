import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type ColorValue } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { ScalePressable } from '@/components/ui/Pressable';
import { useResponsive } from '@/lib/responsive';
import { useUnreadCounts } from '@/features/chat/hooks';
import { useActiveGroup } from '@/features/groups/hooks';
import { useAppTheme } from '@/theme/ThemeProvider';
import { elevation, fonts, motion } from '@/theme/tokens';

function TabIcon({ name, color, focused }: { name: keyof typeof Ionicons.glyphMap; color: ColorValue; focused: boolean }) {
  const { reduceMotion } = useAppTheme();
  const style = useAnimatedStyle(() => ({ transform: [{ scale: reduceMotion ? 1 : withSpring(focused ? 1.12 : 1, motion.bouncy) }] }));
  return <Animated.View style={style}><Ionicons name={name} size={24} color={color as string} /></Animated.View>;
}

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors, accent } = useAppTheme();
  const router = useRouter();
  const { group } = useActiveGroup();
  const unread = useUnreadCounts().data?.get(group?.id ?? '') ?? 0;
  // Phones: bottom tabs. Folds, tablets, landscape and laptops: a side rail (labels beside icons on the widest).
  const { rail, size } = useResponsive();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarPosition: rail ? 'left' : 'bottom',
        tabBarVariant: rail ? 'material' : 'uikit',
        tabBarLabelPosition: size === 'expanded' ? 'beside-icon' : 'below-icon',
        tabBarStyle: rail
          ? { backgroundColor: colors.tabBar, borderRightColor: colors.border, borderRightWidth: StyleSheet.hairlineWidth, minWidth: size === 'expanded' ? 200 : 88, paddingTop: 12 }
          : { backgroundColor: colors.tabBar, borderTopColor: colors.border },
        tabBarLabelStyle: { fontFamily: fonts.bodySemi, fontSize: 11 },
        tabBarAllowFontScaling: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.home'), tabBarIcon: (p) => <TabIcon name={p.focused ? 'home' : 'home-outline'} {...p} /> }} />
      <Tabs.Screen name="explore" options={{ title: t('tabs.explore'), tabBarIcon: (p) => <TabIcon name={p.focused ? 'compass' : 'compass-outline'} {...p} /> }} />
      <Tabs.Screen
        name="add"
        options={{
          title: t('tabs.add'),
          tabBarAccessibilityLabel: 'Add a restaurant or dish',
          tabBarButton: () => (
            <View style={rail ? styles.addWrapRail : styles.addWrap}>
              <ScalePressable haptic="medium" accessibilityLabel="Add a restaurant or dish" onPress={() => router.push('/add/restaurant')}
                style={[styles.add, rail && styles.addRail, { backgroundColor: accent }, elevation.raised]} testID="tab-add">
                <Ionicons name="add" size={32} color={colors.onPrimary} />
              </ScalePressable>
            </View>
          ),
        }}
      />
      <Tabs.Screen name="chat" options={{ title: t('tabs.chat'), tabBarBadge: unread > 0 ? (unread > 99 ? '99+' : unread) : undefined,
        tabBarBadgeStyle: { backgroundColor: colors.primary, color: colors.onPrimary, fontFamily: fonts.bodySemi },
        tabBarIcon: (p) => <TabIcon name={p.focused ? 'chatbubbles' : 'chatbubbles-outline'} {...p} /> }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: (p) => <TabIcon name={p.focused ? 'person-circle' : 'person-circle-outline'} {...p} /> }} />
    </Tabs>
  );
}
const styles = StyleSheet.create({
  addWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  addWrapRail: { alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  addRail: { marginTop: 0, width: 52, height: 52, borderRadius: 26 },
  add: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', marginTop: -22 },
});
