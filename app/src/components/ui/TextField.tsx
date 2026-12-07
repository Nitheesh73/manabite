import type { ComponentRef, Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { useAppTheme } from '@/theme/ThemeProvider';
import { fonts, radii, spacing, touchTarget } from '@/theme/tokens';
import { Text } from './Text';

export interface TextFieldProps extends TextInputProps {
  label: string;
  error?: string;
  hint?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

export function TextField({ label, error, hint, style, multiline, ref, ...rest }: TextFieldProps) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.wrap}>
      <Text variant="caption" color="muted" nativeID={`${label}-label`}>{label}</Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityLabelledBy={`${label}-label`}
        placeholderTextColor={colors.textMuted}
        multiline={multiline}
        maxFontSizeMultiplier={1.6}
        style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.border },
          multiline && styles.multiline, style]}
        {...rest}
      />
      {error ? <Text variant="caption" color="danger" accessibilityLiveRegion="polite">{error}</Text>
        : hint ? <Text variant="caption" color="muted">{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  input: { minHeight: touchTarget + 4, borderWidth: 1, borderRadius: radii.md, paddingHorizontal: spacing.md, fontFamily: fonts.body, fontSize: 16 },
  multiline: { minHeight: 96, paddingTop: spacing.md, textAlignVertical: 'top' },
});
