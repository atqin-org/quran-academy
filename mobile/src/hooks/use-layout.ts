import { useWindowDimensions } from 'react-native';

/** Tablets get the side bar and side-by-side panes. A phone held sideways does not. */
export function useIsTablet(): boolean {
  const { width, height } = useWindowDimensions();
  return width >= 768 && Math.min(width, height) >= 600;
}
