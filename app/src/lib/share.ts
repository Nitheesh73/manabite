import * as Clipboard from 'expo-clipboard';
import { Platform, Share } from 'react-native';
import { toast } from '@/components/ui/Dialog';

/**
 * Share some text. Phones open the share sheet. Browsers use their share sheet when they have one;
 * otherwise (most desktop browsers) the text is copied so it can be pasted into WhatsApp, Messages...
 */
export async function shareText(message: string) {
  if (Platform.OS !== 'web') { await Share.share({ message }); return; }
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  if (nav?.share) {
    try { await nav.share({ text: message }); return; } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') return; // they closed the share sheet
    }
  }
  await Clipboard.setStringAsync(message);
  toast('Copied. Paste it in any chat.', 'success');
}
