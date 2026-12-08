import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { DEFAULT_FILTERS, type ExploreFilters } from './explore';
import { createJSONStorage, persist } from 'zustand/middleware';

// Non-sensitive device preferences only. Anything group-private (recent
// searches, selected group) is wiped by resetForSignOut().
export type ThemeMode = 'system' | 'light' | 'dark';
export type LanguageMode = 'en' | 'te' | 'tenglish';
export interface SelectedCity {
  cityId: string;
  cityName: string;
  regionCode: string | null;
  regionName: string | null;
  countryCode: string;
}

interface PreferencesState {
  themeMode: ThemeMode;
  language: LanguageMode;
  activeGroupId: string | null;
  city: SelectedCity | null;
  recentCities: SelectedCity[];
  recentSearches: string[];
  hasSeenOnboarding: boolean;
  exploreFilters: ExploreFilters;
  setExploreFilters: (f: Partial<ExploreFilters>) => void;
  setThemeMode: (m: ThemeMode) => void;
  setLanguage: (l: LanguageMode) => void;
  setActiveGroup: (id: string | null) => void;
  setCity: (c: SelectedCity | null) => void;
  addRecentSearch: (q: string) => void;
  clearRecentSearches: () => void;
  setHasSeenOnboarding: (v: boolean) => void;
  resetForSignOut: () => void;
}

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      themeMode: 'system',
      language: 'en',
      activeGroupId: null,
      city: null,
      recentCities: [],
      recentSearches: [],
      hasSeenOnboarding: false,
      exploreFilters: DEFAULT_FILTERS,
      setExploreFilters: (f) => set((s) => ({ exploreFilters: { ...s.exploreFilters, ...f } })),
      setThemeMode: (themeMode) => set({ themeMode }),
      setLanguage: (language) => set({ language }),
      setActiveGroup: (activeGroupId) => set({ activeGroupId }),
      setCity: (city) =>
        set((s) => ({
          city,
          recentCities: city
            ? [city, ...s.recentCities.filter((c) => c.cityId !== city.cityId)].slice(0, 6)
            : s.recentCities,
        })),
      addRecentSearch: (q) =>
        set((s) => {
          const t = q.trim();
          if (!t) return s;
          return { recentSearches: [t, ...s.recentSearches.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 8) };
        }),
      clearRecentSearches: () => set({ recentSearches: [] }),
      setHasSeenOnboarding: (hasSeenOnboarding) => set({ hasSeenOnboarding }),
      resetForSignOut: () => set({ activeGroupId: null, recentSearches: [] }),
    }),
    { name: 'manabite.preferences.v1', storage: createJSONStorage(() => Storage), version: 1 },
  ),
);
