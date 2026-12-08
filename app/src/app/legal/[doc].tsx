import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { goBack } from '@/lib/nav';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { legal, type LegalDoc } from '@/content/legal';
import { spacing } from '@/theme/tokens';

/** Renders the lightweight markdown subset used in content/legal.ts. */
function Markdown({ source }: { source: string }) {
  return (
    <View style={{ gap: spacing.sm }}>
      {source.split('\n').filter((l) => l.trim()).map((line, i) => {
        if (line.startsWith('## ')) return <Text key={i} variant="heading" accessibilityRole="header" style={{ marginTop: spacing.md }}>{line.slice(3)}</Text>;
        const bullet = /^(- |\d+\. )/.test(line);
        const text = line.replace(/^- /, '• ');
        const parts = text.split(/(\*\*[^*]+\*\*)/);
        return (
          <Text key={i} style={bullet ? { paddingLeft: spacing.sm } : undefined}>
            {parts.map((p, j) => (p.startsWith('**') ? <Text key={j} variant="bodyStrong">{p.slice(2, -2)}</Text> : p))}
          </Text>
        );
      })}
    </View>
  );
}

export default function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: LegalDoc }>();
  const router = useRouter();
  const d = legal[doc] ?? legal.privacy;
  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text variant="title" style={{ flex: 1 }} accessibilityRole="header">{d.title}</Text>
        <IconButton icon="close" label="Close" onPress={() => goBack(router)} />
      </View>
      <Markdown source={d.body} />
    </Screen>
  );
}
