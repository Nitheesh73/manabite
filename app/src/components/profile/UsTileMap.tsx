import { StyleSheet, View } from 'react-native';
import { Text } from '../ui/Text';
import { useAppTheme } from '@/theme/ThemeProvider';

// Equal-area tile grid of US states (row, col). Each state gets the same weight,
// which keeps small states tappable and readable compared with a geographic map.
const TILES: Record<string, [number, number]> = {
  AK: [0, 0], ME: [0, 11], VT: [1, 10], NH: [1, 11], WA: [2, 1], ID: [2, 2], MT: [2, 3], ND: [2, 4], MN: [2, 5], IL: [2, 6], WI: [2, 7],
  MI: [2, 8], NY: [2, 9], RI: [2, 10], MA: [2, 11], OR: [3, 1], NV: [3, 2], WY: [3, 3], SD: [3, 4], IA: [3, 5], IN: [3, 6], OH: [3, 7],
  PA: [3, 8], NJ: [3, 9], CT: [3, 10], CA: [4, 1], UT: [4, 2], CO: [4, 3], NE: [4, 4], MO: [4, 5], KY: [4, 6], WV: [4, 7], VA: [4, 8],
  MD: [4, 9], DE: [4, 10], AZ: [5, 2], NM: [5, 3], KS: [5, 4], AR: [5, 5], TN: [5, 6], NC: [5, 7], SC: [5, 8], DC: [5, 9], OK: [6, 4],
  LA: [6, 5], MS: [6, 6], AL: [6, 7], GA: [6, 8], HI: [7, 0], TX: [7, 4], FL: [7, 9],
};

export function UsTileMap({ visited, size = 26 }: { visited: string[]; size?: number }) {
  const { colors, accent } = useAppTheme();
  const set = new Set(visited);
  return (
    <View accessible accessibilityRole="image"
      accessibilityLabel={visited.length ? `Food map: visited ${visited.length} ${visited.length === 1 ? 'state' : 'states'}: ${visited.join(', ')}` : 'Food map: no states visited yet'}
      style={{ width: size * 12 + 22, height: size * 8 + 14 }}>
      {Object.entries(TILES).map(([code, [r, c]]) => {
        const on = set.has(code);
        return (
          <View key={code} style={[styles.tile, { width: size, height: size, top: r * (size + 2), left: c * (size + 2), backgroundColor: on ? accent : colors.surfaceAlt }]}>
            <Text style={{ fontSize: size * 0.36, lineHeight: size * 0.5, color: on ? colors.onPrimary : colors.textMuted, fontWeight: on ? '700' : '400' }}>{code}</Text>
          </View>
        );
      })}
    </View>
  );
}
const styles = StyleSheet.create({ tile: { position: 'absolute', borderRadius: 5, alignItems: 'center', justifyContent: 'center' } });
