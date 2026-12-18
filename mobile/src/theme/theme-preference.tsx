import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';

import { kv } from '@/lib/kv';

/** What the user chose in the settings: follow the device, or always light or dark. */
export type ThemePreference = 'system' | 'light' | 'dark';
export type Scheme = 'light' | 'dark';

const KEY = 'theme-preference';

type ThemePreferenceValue = {
  preference: ThemePreference;
  /** The mode on screen now. */
  scheme: Scheme;
  setPreference: (preference: ThemePreference) => void;
};

const ThemePreferenceContext = createContext<ThemePreferenceValue | null>(null);

/** Native parts of the screen (keyboard, system dialogs) follow the choice too. */
function applyToDevice(preference: ThemePreference) {
  if (Platform.OS === 'web') return;
  try {
    Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  } catch {
    // Older systems cannot override the mode; the app's own colours still follow the choice.
  }
}

/**
 * Holds the light/dark choice and keeps it on the device. Renders nothing until
 * the saved choice is read, so the app never opens in the wrong mode.
 */
export function ThemePreferenceProvider({ children }: { children: ReactNode }) {
  const device = useColorScheme();
  const [preference, setStored] = useState<ThemePreference | null>(null);

  useEffect(() => {
    void kv.get(KEY).then((saved) => {
      const restored: ThemePreference = saved === 'light' || saved === 'dark' ? saved : 'system';
      applyToDevice(restored);
      setStored(restored);
    });
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    applyToDevice(next);
    setStored(next);
    void (next === 'system' ? kv.remove(KEY) : kv.set(KEY, next));
  }, []);

  const value = useMemo<ThemePreferenceValue | null>(() => {
    if (preference === null) return null;
    const scheme: Scheme = preference === 'system' ? (device === 'dark' ? 'dark' : 'light') : preference;
    return { preference, scheme, setPreference };
  }, [preference, device, setPreference]);

  if (!value) return null;
  return <ThemePreferenceContext.Provider value={value}>{children}</ThemePreferenceContext.Provider>;
}

/** The mode on screen. Outside the provider (the crash screen) it follows the device. */
export function useScheme(): Scheme {
  const device = useColorScheme();
  const value = useContext(ThemePreferenceContext);
  return value ? value.scheme : device === 'dark' ? 'dark' : 'light';
}

export function useThemePreference(): ThemePreferenceValue {
  const value = useContext(ThemePreferenceContext);
  if (!value) throw new Error('useThemePreference needs ThemePreferenceProvider');
  return value;
}
