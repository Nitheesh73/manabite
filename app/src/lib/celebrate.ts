import * as Haptics from 'expo-haptics';
import { toast } from '@/components/ui/Dialog';
import { cinemaLine, type LineKind } from './cinemaLines';

/** One-tap celebration: a success haptic and a short cinema-style toast. Safe on web (haptics are a no-op there). */
export function celebrate(kind: LineKind = 'success') {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  toast(cinemaLine(kind), 'success');
}
