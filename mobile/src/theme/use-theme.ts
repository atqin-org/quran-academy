import { useScheme } from './theme-preference';
import { themes, type Theme } from './tokens';

/** The colours for the current light or dark mode: the user's choice, or the device setting. */
export function useTheme(): Theme {
  return themes[useScheme()];
}

export function useIsDark(): boolean {
  return useScheme() === 'dark';
}

/**
 * Fill and text of the chosen option in a picker. Ink in light mode; a calm grey in
 * dark mode, where a white block would be the brightest thing on the screen.
 */
export function useSelection(): { fill: string; text: string } {
  const theme = useTheme();
  return useIsDark()
    ? { fill: theme.subtleStrong, text: theme.foreground }
    : { fill: theme.inverse, text: theme.inverseForeground };
}
