import { Modal as RNModal, Platform, View, type ModalProps } from 'react-native';
import { useAppTheme } from '@/theme/ThemeProvider';

/**
 * React Native's Modal, except on web it stays inside the same centred phone-width column as the app
 * (a plain Modal renders over the whole window and stretches pickers and sheets edge to edge).
 */
export function Modal({ children, transparent, ...rest }: ModalProps) {
  const { colors } = useAppTheme();
  if (Platform.OS !== 'web') return <RNModal transparent={transparent} {...rest}>{children}</RNModal>;
  return (
    <RNModal transparent {...rest}>
      <View style={{ flex: 1, backgroundColor: transparent ? 'transparent' : colors.surfaceAlt }}>
        <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', backgroundColor: transparent ? 'transparent' : colors.background }}>
          {children}
        </View>
      </View>
    </RNModal>
  );
}
