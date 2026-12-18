import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/theme/use-theme';

import { ICON_PATHS } from './icon-paths';

export type IconName = keyof typeof ICON_PATHS;

type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
  /** Stroke width on the 24 px grid. */
  strokeWidth?: number;
};

export function Icon({ name, size = 20, color, strokeWidth = 1.75 }: IconProps) {
  const theme = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
      <Path
        d={ICON_PATHS[name]}
        stroke={color ?? theme.foreground}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
