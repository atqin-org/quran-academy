import { useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

import { useTheme } from '@/theme/use-theme';

const R = 38;
const A = R / Math.SQRT2;
const B = R - A;
const POINTS = [
  [0, -R], [B, -A], [A, -A], [A, -B], [R, 0], [A, B], [A, A], [B, A],
  [0, R], [-B, A], [-A, A], [-A, B], [-R, 0], [-A, -B], [-A, -A], [-B, -A],
];
const star = (x: number, y: number) =>
  `M${POINTS.map(([dx, dy]) => `${(x + dx).toFixed(2)} ${(y + dy).toFixed(2)}`).join('L')}Z`;

/** The brand's eight-pointed star, in rows shifted by half a cell. */
const TILE = star(49, 49) + star(0, 147) + star(98, 147);

/** Fills its parent. Only used behind the sign-in card on a tablet. */
export function StarPattern() {
  const theme = useTheme();
  const id = useId();
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <Pattern id={id} width={98} height={196} patternUnits="userSpaceOnUse">
          <Path d={TILE} stroke={theme.border} strokeWidth={1} fill="none" />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
