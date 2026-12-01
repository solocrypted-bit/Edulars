import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme, useWindowDimensions } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { MAX_CONTENT_WIDTH, darkPalette, lightPalette, type Palette, type ThemeMode } from './theme';

export type ThemePreference = 'system' | ThemeMode;

const THEME_KEY = 'bloomEd.mobile.themePreference';

type ThemeContextValue = {
  palette: Palette;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    let active = true;
    SecureStore.getItemAsync(THEME_KEY)
      .then((stored) => {
        if (active && (stored === 'light' || stored === 'dark' || stored === 'system')) {
          setPreferenceState(stored);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    SecureStore.setItemAsync(THEME_KEY, next).catch(() => undefined);
  }, []);

  const resolved: ThemeMode =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;
  const palette = resolved === 'dark' ? darkPalette : lightPalette;

  const value = useMemo<ThemeContextValue>(
    () => ({ palette, preference, setPreference }),
    [palette, preference, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside a ThemeProvider.');
  return value;
}

/** Layout helpers so phone, tablet and landscape all stay balanced. */
export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isTablet = width >= 768;
  const isLandscape = width > height;
  const statColumns = width >= 1100 ? 4 : width >= 700 ? 3 : 2;
  const contentWidth = isTablet ? MAX_CONTENT_WIDTH : width;
  return { width, height, isTablet, isLandscape, statColumns, contentWidth };
}
