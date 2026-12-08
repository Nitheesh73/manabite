import { type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { READABLE_MAX, WIDE_MAX } from '@/lib/responsive';
import { useKeyboardInset } from '@/lib/useKeyboardInset';
import { useAppTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

/**
 * Page wrapper. On big screens (fold, tablet, laptop) content is centred at a comfortable width:
 * forms and detail pages at a readable width, browsing screens (`wide`) a lot wider.
 */
export function Screen({ children, scroll = true, edges = ['top'], padded = true, refreshControl, contentStyle, wide = false }: {
  children: ReactNode; scroll?: boolean; edges?: Edge[]; padded?: boolean;
  refreshControl?: ScrollViewProps['refreshControl']; contentStyle?: ScrollViewProps['contentContainerStyle']; wide?: boolean;
}) {
  const { colors } = useAppTheme();
  const [kbRef, kbInset] = useKeyboardInset();
  const limit = { width: '100%' as const, maxWidth: wide ? WIDE_MAX : READABLE_MAX, alignSelf: 'center' as const };
  const inner = scroll ? (
    <ScrollView keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="automatic" refreshControl={refreshControl}
      contentContainerStyle={[limit, padded && styles.pad, { paddingBottom: spacing.huge * 2 }, contentStyle]}>
      {children}
    </ScrollView>
  ) : <View style={[styles.flex, limit, padded && styles.pad]}>{children}</View>;
  return (
    <SafeAreaView edges={edges} style={[styles.flex, { backgroundColor: colors.background }]}>
      <View ref={kbRef} style={[styles.flex, { paddingBottom: kbInset }]}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>{inner}</KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({ flex: { flex: 1 }, pad: { padding: spacing.lg, gap: spacing.lg } });
