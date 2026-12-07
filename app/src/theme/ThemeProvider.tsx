import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { usePreferences } from '@/lib/preferences';
import { accents, dark, light, type AccentKey, type ColorScheme } from './tokens';

interface AppTheme {
  scheme: 'light' | 'dark';
  colors: ColorScheme;
  accent: string;
  reduceMotion: boolean;
}

const ThemeContext = createContext<AppTheme>({ scheme: 'light', colors: light, accent: light.primary, reduceMotion: false });

export function AppThemeProvider({ accentKey, children }: { accentKey?: AccentKey | null; children: ReactNode }) {
  const system = useColorScheme();
  const mode = usePreferences((s) => s.themeMode);
  const reduceMotion = useReducedMotion();
  const scheme = mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;
  const value = useMemo<AppTheme>(() => {
    const colors = scheme === 'dark' ? dark : light;
    return { scheme, colors, accent: accentKey ? accents[accentKey] : colors.primary, reduceMotion };
  }, [scheme, accentKey, reduceMotion]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useAppTheme = () => useContext(ThemeContext);
