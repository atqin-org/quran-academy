import { Platform, type ViewProps, type ViewStyle } from 'react-native';

/**
 * The app is Arabic-only, so it is laid out right-to-left whatever the device
 * language. Native reads the `direction` style. The web build has no such
 * style: the page direction comes from `<html dir="rtl">` (`src/app/+html.tsx`)
 * and react-native-web resolves start/end styles from a `dir` prop instead.
 *
 * Put both on the root view of every React tree — the app root and each modal.
 */
export const rtl: ViewStyle | null = Platform.OS === 'web' ? null : { direction: 'rtl' };

export const rtlProps: ViewProps = Platform.OS === 'web' ? ({ dir: 'rtl' } as ViewProps) : {};
