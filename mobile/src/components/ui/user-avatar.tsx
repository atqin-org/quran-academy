import Boring from 'boring-avatars';
import { isValidElement, type ComponentType, type ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  FeBlend,
  FeFlood,
  FeGaussianBlur,
  Filter,
  G,
  Line,
  LinearGradient,
  Mask,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';

import type { ApiUser } from '@/api/types';
import { hashvatarUri } from '@/lib/avatar-art';

import { Avatar, AVATAR_SIZES, initials, type AvatarSize } from './avatar';
import { Txt } from './txt';

type UserAvatarProps = {
  user: Pick<ApiUser, 'name' | 'last_name' | 'avatar'>;
  size?: AvatarSize;
  /** For the default picture, the initials on grey or on ink. */
  tone?: 'neutral' | 'ink';
};

/** The five colours the website gives its generated shapes. Keep in step with `Avatar.tsx` there. */
const BORING_PALETTE = ['#264653', '#2A9D8F', '#E9C46A', '#F4A261', '#E76F51'];

/** Black or white, whichever reads better on the colour. */
function textOn(hex: string): string {
  const value = parseInt(hex.replace('#', ''), 16);
  const yiq = (((value >> 16) & 255) * 299 + ((value >> 8) & 255) * 587 + (value & 255) * 114) / 1000;
  return yiq >= 140 ? '#000000' : '#ffffff';
}

/**
 * A staff member's profile picture, as chosen on the website: initials (the default),
 * a generated shape, or a generated gradient or dot pattern. Students have no
 * picture of their own and use `Avatar`.
 */
export function UserAvatar({ user, size = 'md', tone = 'neutral' }: UserAvatarProps) {
  const { box, text, corner } = AVATAR_SIZES[size];
  const name = [user.name, user.last_name].filter(Boolean).join(' ');
  const avatar = user.avatar;
  const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

  if (avatar?.style === 'hashvatar') {
    return (
      <Image
        source={{ uri: hashvatarUri(name || 'anonymous', avatar.mode ?? 'gradient', avatar.tones, box) }}
        style={{ width: box, height: box, borderRadius: box / 2 }}
        {...hidden}
      />
    );
  }

  if (avatar?.style === 'boring') {
    const variant = avatar.variant ?? 'beam';
    return (
      <View style={{ width: box, height: box }} {...hidden}>
        <BoringArt key={variant} name={name || 'anonymous'} variant={variant} size={box} />
      </View>
    );
  }

  if (avatar?.color && /^#[0-9a-f]{6}$/i.test(avatar.color)) {
    return (
      <View
        style={[styles.initials, { width: box, height: box, borderRadius: corner, backgroundColor: avatar.color }]}
        {...hidden}>
        <Txt size={text} lh={text + 6} weight={500} color={textOn(avatar.color)} align="center">
          {initials(name)}
        </Txt>
      </View>
    );
  }

  return <Avatar name={name} size={size} tone={tone} />;
}

const SVG_TAGS: Record<string, ComponentType<never>> = {
  svg: Svg,
  mask: Mask,
  rect: Rect,
  g: G,
  path: Path,
  circle: Circle,
  line: Line,
  defs: Defs,
  linearGradient: LinearGradient,
  stop: Stop,
  filter: Filter,
  feFlood: FeFlood,
  feBlend: FeBlend,
  feGaussianBlur: FeGaussianBlur,
} as never;

/** React's generated ids contain characters the native SVG parser does not take, in `id` or in `url(#…)`. */
function plainIds(props: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(props)) {
    const refersToId = typeof value === 'string' && (name === 'id' || value.startsWith('url(#'));
    out[name] = refersToId ? (value as string).replace(/[^a-zA-Z0-9_()#-]/g, '') : value;
  }
  return out;
}

/**
 * Turns what `boring-avatars` produces for the browser (`<svg>`, `<mask>`, `<path>`…)
 * into the same tree of `react-native-svg` parts. The library's own components are
 * called here as plain functions, so the picture is exactly the website's.
 */
function toNative(node: ReactNode, key?: number): ReactNode {
  if (Array.isArray(node)) return node.map((child, index) => toNative(child, index));
  if (!isValidElement(node)) return null;
  const { type } = node;
  const props = node.props as Record<string, unknown>;
  if (typeof type === 'function') return toNative((type as (input: unknown) => ReactNode)(props), key);
  const Tag = SVG_TAGS[type as string] as ComponentType<Record<string, unknown>> | undefined;
  if (!Tag) return null;
  // `style` only carries a blend mode the native renderer does not have; the rest are browser-only.
  const { children, style: _style, xmlns: _xmlns, role: _role, ...rest } = props;
  return (
    <Tag key={key} {...plainIds(rest)}>
      {toNative(children as ReactNode)}
    </Tag>
  );
}

function BoringArt({ name, variant, size }: { name: string; variant: string; size: number }) {
  // The library's components use a hook each, and run inside this one: it must run them on
  // every render, so the compiler must not skip it. A change of variant remounts (see `key`).
  'use no memo';
  return toNative(<Boring name={name} variant={variant as never} colors={BORING_PALETTE} size={size} />);
}

const styles = StyleSheet.create({
  initials: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
