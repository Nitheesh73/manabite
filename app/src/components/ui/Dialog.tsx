import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Modal } from '@/components/ui/Modal';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { useAppTheme } from '@/theme/ThemeProvider';
import { elevation, radii, spacing } from '@/theme/tokens';
import { Button } from './Button';
import { Text } from './Text';

export interface DialogButton { text?: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void }
interface DialogState { title: string; message?: string; buttons: DialogButton[] }
interface ToastState { id: number; text: string; tone: 'info' | 'success' | 'error' }

const useDialogStore = create<{ dialog: DialogState | null; toast: ToastState | null }>(() => ({ dialog: null, toast: null }));
let toastId = 0;

/** Drop-in replacement for react-native's Alert.alert that renders a themed dialog. */
export const Alert = {
  alert(title: string, message?: string, buttons?: DialogButton[]) {
    useDialogStore.setState({ dialog: { title, message, buttons: buttons?.length ? buttons : [{ text: 'OK' }] } });
  },
};

export function toast(text: string, tone: ToastState['tone'] = 'info') {
  const id = ++toastId;
  useDialogStore.setState({ toast: { id, text, tone } });
  setTimeout(() => { if (useDialogStore.getState().toast?.id === id) useDialogStore.setState({ toast: null }); }, 2800);
}

export function DialogHost() {
  const { colors } = useAppTheme();
  const dialog = useDialogStore((s) => s.dialog);
  const close = () => useDialogStore.setState({ dialog: null });
  const press = (b: DialogButton) => { close(); b.onPress?.(); };
  const cancel = dialog?.buttons.find((b) => b.style === 'cancel');
  return (
    <>
      <Modal visible={!!dialog} transparent animationType="fade" statusBarTranslucent onRequestClose={() => { if (dialog) press(cancel ?? { }); }}>
        <Pressable style={[styles.scrim, { backgroundColor: colors.overlay }]} onPress={() => { if (cancel) press(cancel); else close(); }}>
          {dialog ? (
            <Animated.View entering={FadeInDown.duration(180)} style={[styles.card, elevation.raised, { backgroundColor: colors.elevated, borderColor: colors.border }]}>
              <Pressable accessible={false}>
                <Text variant="heading" accessibilityRole="header">{dialog.title}</Text>
                {dialog.message ? <Text color="muted" style={{ marginTop: spacing.sm }}>{dialog.message}</Text> : null}
                <View style={styles.buttons}>
                  {dialog.buttons.map((b, i) => (
                    <Button key={`${b.text}-${i}`} label={b.text ?? 'OK'} size="sm" onPress={() => press(b)}
                      variant={b.style === 'destructive' ? 'danger' : b.style === 'cancel' ? 'ghost' : dialog.buttons.length === 1 || i === dialog.buttons.length - 1 ? 'primary' : 'secondary'} />
                  ))}
                </View>
              </Pressable>
            </Animated.View>
          ) : null}
        </Pressable>
      </Modal>
      <ToastView />
    </>
  );
}

function ToastView() {
  const { colors } = useAppTheme();
  const t = useDialogStore((s) => s.toast);
  useEffect(() => undefined, [t?.id]);
  if (!t) return null;
  const bg = t.tone === 'error' ? colors.danger : t.tone === 'success' ? colors.success : colors.elevated;
  const fg = t.tone === 'info' ? colors.text : colors.onPrimary;
  return (
    <SafeAreaView edges={['bottom']} pointerEvents="none" style={styles.toastWrap}>
      <Animated.View key={t.id} entering={FadeInDown.duration(180)} exiting={FadeOut.duration(150)} accessibilityLiveRegion="polite"
        style={[styles.toast, elevation.raised, { backgroundColor: bg, borderColor: colors.border }]}>
        <Text style={{ color: fg }}>{t.text}</Text>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'center', padding: spacing.xl },
  card: { borderRadius: radii.xl, padding: spacing.xl, borderWidth: StyleSheet.hairlineWidth },
  buttons: { marginTop: spacing.lg, gap: spacing.sm },
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: 84, alignItems: 'center', paddingHorizontal: spacing.lg },
  toast: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radii.lg, borderWidth: StyleSheet.hairlineWidth, maxWidth: 420 },
});
