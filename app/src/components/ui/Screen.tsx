import { type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useKeyboardInset } from '@/lib/useKeyboardInset';
import { useAppTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export function Screen({ children, scroll = true, edges = ['top'], padded = true, refreshControl, contentStyle }: {
  children: ReactNode; scroll?: boolean; edges?: Edge[]; padded?: boolean;
  refreshControl?: ScrollViewProps['refreshControl']; contentStyle?: ScrollViewProps['contentContainerStyle'];
}) {
  const { colors } = useAppTheme();
  const [kbRef, kbInset] = useKeyboardInset();
  const inner = scroll ? (
    <ScrollView keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="automatic" refreshControl={refreshControl}
      contentContainerStyle={[padded && styles.pad, { paddingBottom: spacing.huge * 2 }, contentStyle]}>
      {children}
    </ScrollView>
  ) : <View style={[styles.flex, padded && styles.pad]}>{children}</View>;
  return (
    <SafeAreaView edges={edges} style={[styles.flex, { backgroundColor: colors.background }]}>
      <View ref={kbRef} style={[styles.flex, { paddingBottom: kbInset }]}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>{inner}</KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({ flex: { flex: 1 }, pad: { padding: spacing.lg, gap: spacing.lg } });
