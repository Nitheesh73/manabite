import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { usePreferences } from '@/lib/preferences';
import { spacing } from '@/theme/tokens';

export default function Appearance() {
  const { t } = useTranslation();
  const { themeMode, setThemeMode, language, setLanguage } = usePreferences();
  return (
    <Screen edges={[]}>
      <Card style={{ gap: spacing.md }}>
        <Text variant="subheading">{t('prefs.theme')}</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {(['system', 'light', 'dark'] as const).map((m) => <Chip key={m} label={m[0]!.toUpperCase() + m.slice(1)} selected={themeMode === m} onPress={() => setThemeMode(m)} />)}
        </View>
      </Card>
      <Card style={{ gap: spacing.md }}>
        <Text variant="subheading">{t('prefs.language')}</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
          <Chip label="English" selected={language === 'en'} onPress={() => setLanguage('en')} />
          <Chip label="తెలుగు" selected={language === 'te'} onPress={() => setLanguage('te')} />
          <Chip label="Tenglish (mix)" selected={language === 'tenglish'} onPress={() => setLanguage('tenglish')} />
        </View>
        <Text variant="caption" color="muted">Telugu translation covers the main screens today; anything not yet translated appears in English. Security and error messages always stay in clear English.</Text>
      </Card>
      <Card><Text variant="caption" color="muted">Animations follow your device's Reduce Motion setting automatically.</Text></Card>
    </Screen>
  );
}
