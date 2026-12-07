import { Switch, View } from 'react-native';
import { Chip } from './Chip';
import { Text } from './Text';
import { spacing } from '@/theme/tokens';

export function ToggleRow({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 }}>
      <View style={{ flex: 1 }}>
        <Text>{label}</Text>
        {hint ? <Text variant="caption" color="muted">{hint}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

/** Yes / No / unset tri-state for "would visit again" style questions. */
export function YesNo({ label, value, onChange }: { label: string; value: boolean | null; onChange: (v: boolean | null) => void }) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Text>{label}</Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Chip label="👍 Yes" selected={value === true} onPress={() => onChange(value === true ? null : true)} />
        <Chip label="👎 No" selected={value === false} onPress={() => onChange(value === false ? null : false)} />
      </View>
    </View>
  );
}
