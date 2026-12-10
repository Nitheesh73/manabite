import { Platform, type TextInputKeyPressEvent } from 'react-native';

/** True on web with a mouse/keyboard (laptops, desktops). Phones keep Enter for a new line, like WhatsApp. */
export function hasPhysicalKeyboard(): boolean {
  return Platform.OS === 'web' && typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: fine)').matches;
}

/** Enter sends, Shift+Enter adds a new line (web with a keyboard only). Spread onto a multiline TextInput. */
export function enterToSend(send: () => void) {
  if (!hasPhysicalKeyboard()) return {};
  return {
    onKeyPress: (e: TextInputKeyPressEvent) => {
      const ne = e.nativeEvent as { key: string; shiftKey?: boolean; isComposing?: boolean };
      if (ne.key === 'Enter' && !ne.shiftKey && !ne.isComposing) {
        e.preventDefault();
        send();
      }
    },
  };
}
