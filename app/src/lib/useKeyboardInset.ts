import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Dimensions, Keyboard, Platform, type View } from 'react-native';

/** Bottom padding that keeps a view's content above the Android soft keyboard.
 *  Android apps are edge-to-edge (SDK 54+), so the window no longer resizes for the keyboard and
 *  KeyboardAvoidingView without a behavior did nothing: the chat box sat under the keyboard.
 *  Measures how far the view's bottom edge is from the screen bottom (tab bar, nav bar) and pads only
 *  the part of the keyboard that actually overlaps it. iOS keeps using KeyboardAvoidingView. */
export function useKeyboardInset() {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [inset, setInset] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      const kb = e.endCoordinates.height;
      const screenH = Dimensions.get('screen').height;
      const node = ref.current;
      if (!node) { setInset(kb); return; }
      node.measureInWindow((_x: number, y: number, _w: number, h: number) => {
        // Gap between the view's bottom and the physical screen bottom is already "free" space.
        const gap = Math.max(0, screenH - (y + h));
        setInset(Math.max(0, kb - gap));
      });
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setInset(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return [ref, inset] as const;
}
