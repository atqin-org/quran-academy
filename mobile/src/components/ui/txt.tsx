import { Platform, Text, type TextProps, type TextStyle } from 'react-native';

import { fonts, type, type FontFamily, type FontWeight } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

type Align = 'start' | 'center' | 'end';
type Variant = keyof typeof type;

export type TxtProps = TextProps & {
  /** A step of the type scale. Headings and numbers use the display font. */
  variant?: Variant;
  font?: FontFamily;
  weight?: FontWeight;
  size?: number;
  /** line height in px */
  lh?: number;
  color?: string;
  align?: Align;
};

/**
 * `textAlign` has no start/end on native. Inside an RTL layout React Native
 * swaps left/right, so 'left' is the start edge there. The web does no such
 * swap: text follows the page direction by default and 'left' is physical.
 */
const TEXT_ALIGN: Record<Align, TextStyle['textAlign']> =
  Platform.OS === 'web'
    ? { start: undefined, end: 'left', center: 'center' }
    : { start: 'left', end: 'right', center: 'center' };

/**
 * Android can size a text view a pixel or two narrower than its text when the
 * view sits at a fractional position, which pushes the last word onto a hidden
 * second line. A trailing hair space is measured but never causes a wrap, so
 * it absorbs the rounding.
 */
const ANDROID_SLACK = Platform.OS === 'android' ? ' ' : null;

function defaults(variant: Variant): { font: FontFamily; weight: FontWeight } {
  if (variant.startsWith('body')) return { font: 'plex', weight: 400 };
  return { font: 'display', weight: variant === 'h4' || variant === 'h5' || variant === 'numSm' ? 500 : 700 };
}

/** App text: Arabic-first, right-to-left, on the design's type scale. */
export function Txt({
  variant = 'bodyMd',
  font,
  weight,
  size,
  lh,
  color,
  align = 'start',
  style,
  children,
  accessibilityLabel,
  ...rest
}: TxtProps) {
  const theme = useTheme();
  const base = defaults(variant);
  const [scaleSize, scaleLh] = type[variant];
  // Keep what assistive tech and UI tests read free of the layout-only hair space.
  const plain = typeof children === 'string' || typeof children === 'number' ? String(children) : undefined;
  return (
    <Text
      {...rest}
      accessibilityLabel={accessibilityLabel ?? (ANDROID_SLACK ? plain : undefined)}
      style={[
        {
          fontFamily: fonts[font ?? base.font][weight ?? base.weight],
          fontSize: size ?? scaleSize,
          lineHeight: lh ?? scaleLh,
          color: color ?? theme.foreground,
          textAlign: TEXT_ALIGN[align],
          writingDirection: 'rtl',
        },
        style,
      ]}>
      {children}
      {ANDROID_SLACK}
    </Text>
  );
}

/**
 * Wraps a neutral/numeric string (e.g. a time range) so it keeps its
 * left-to-right order inside right-to-left text.
 */
export function ltr(value: string): string {
  return `⁦${value}⁩`;
}
