import { hashToColors, hashToSeeds, oklchToHex, renderDither } from 'hashvatar';

/**
 * The "هاش" profile pictures of the website, drawn without a browser canvas.
 *
 * The website draws them with the `hashvatar` library on a `<canvas>`. The app has
 * no canvas, so the pixels are worked out here and handed to an `<Image>` as a
 * small bitmap. The colours and the pattern come from the same library, so a
 * user gets the same picture on both.
 */

type Pixels = { width: number; height: number; data: Uint8ClampedArray };

export type HashvatarMode = 'gradient' | 'dither';

/** The colour families offered on the website's profile page. Keep in step with `Avatar.tsx` there. */
const TONES: Record<string, string[] | undefined> = {
  auto: undefined,
  ocean: ['#0ea5e9', '#06b6d4', '#3b82f6'],
  sunset: ['#f97316', '#ec4899', '#f59e0b'],
  forest: ['#22c55e', '#10b981', '#84cc16'],
  candy: ['#ec4899', '#f472b6', '#a855f7'],
  warm: ['#ef4444', '#f97316', '#eab308'],
  mono: ['#1f2937', '#6b7280'],
};

/** How many bitmap pixels each dot of the pattern gets, so it stays sharp on dense screens. */
const DOT_PIXELS = 3;

/**
 * The dot pattern. The library does the drawing itself: it only needs something
 * that looks like a canvas to write its pixels to.
 */
function ditherPixels(hash: string, tones: string[] | undefined, cells: number): Pixels {
  let drawn: Pixels | null = null;
  const canvas = {
    width: 0,
    height: 0,
    style: {},
    getContext: () => ({
      createImageData: (width: number, height: number): Pixels => ({
        width,
        height,
        data: new Uint8ClampedArray(width * height * 4),
      }),
      putImageData: (image: Pixels) => {
        drawn = image;
      },
    }),
  };
  renderDither(canvas as never, {
    size: cells * DOT_PIXELS,
    dotScale: DOT_PIXELS * Math.max(1, Math.round(cells / 35)),
    colors: hashToColors(hash, tones, 2),
    seeds: hashToSeeds(hash, 4),
    animated: false,
  });
  return drawn ?? { width: 1, height: 1, data: new Uint8ClampedArray([0, 0, 0, 255]) };
}

/** The six blobs of the gradient, as the library defines them (it does not export them). */
const SHAPES: [number, number][][] = [
  [[0.85, 0.5], [0.75, 0.18], [0.38, 0.22], [0.18, 0.52], [0.38, 0.82], [0.72, 0.78]],
  [[0.22, 0.32], [0.78, 0.28], [0.82, 0.62], [0.5, 0.88], [0.18, 0.68], [0.28, 0.48]],
  [[0.5, 0.12], [0.88, 0.45], [0.72, 0.88], [0.28, 0.82], [0.12, 0.42], [0.35, 0.18]],
  [[0.62, 0.25], [0.9, 0.55], [0.65, 0.9], [0.25, 0.7], [0.1, 0.4], [0.35, 0.15]],
  [[0.15, 0.2], [0.55, 0.08], [0.92, 0.35], [0.78, 0.75], [0.4, 0.92], [0.2, 0.6]],
  [[0.45, 0.08], [0.82, 0.3], [0.7, 0.85], [0.3, 0.88], [0.08, 0.5], [0.25, 0.25]],
];

type Blend = 'normal' | 'overlay' | 'soft-light';

const LAYERS: { blend: Blend; alpha: number }[] = [
  { blend: 'normal', alpha: 0.9 },
  { blend: 'overlay', alpha: 0.48 },
  { blend: 'soft-light', alpha: 0.7 },
  { blend: 'normal', alpha: 0.78 },
  { blend: 'overlay', alpha: 0.4 },
  { blend: 'soft-light', alpha: 0.6 },
];

function hexToRgb(hex: string): [number, number, number] {
  const value = parseInt(hex.replace('#', ''), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

/** The W3C blend formulas, for one channel in 0..1. */
function blend(mode: Blend, backdrop: number, source: number): number {
  if (mode === 'overlay') {
    return backdrop <= 0.5 ? 2 * backdrop * source : 1 - 2 * (1 - backdrop) * (1 - source);
  }
  if (mode === 'soft-light') {
    if (source <= 0.5) return backdrop - (1 - 2 * source) * backdrop * (1 - backdrop);
    const d = backdrop <= 0.25 ? ((16 * backdrop - 12) * backdrop + 4) * backdrop : Math.sqrt(backdrop);
    return backdrop + (2 * source - 1) * (d - backdrop);
  }
  return source;
}

/** Even-odd test of a point against a polygon. */
function inside(polygon: [number, number][], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Three passes of a box blur, which is how the library blurs where the browser cannot. */
function boxBlur(mask: Float32Array, side: number, radius: number): void {
  const r = Math.max(1, Math.round((Math.sqrt(4 * radius * radius + 1) - 1) / 2));
  const inverse = 1 / (r * 2 + 1);
  const row = new Float32Array(mask.length);
  const clamp = (value: number) => Math.max(0, Math.min(side - 1, value));
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < side; y++) {
      let sum = 0;
      for (let dx = -r; dx <= r; dx++) sum += mask[y * side + clamp(dx)];
      for (let x = 0; x < side; x++) {
        row[y * side + x] = sum * inverse;
        sum += mask[y * side + clamp(x + r + 1)] - mask[y * side + clamp(x - r)];
      }
    }
    for (let x = 0; x < side; x++) {
      let sum = 0;
      for (let dy = -r; dy <= r; dy++) sum += row[clamp(dy) * side + x];
      for (let y = 0; y < side; y++) {
        mask[y * side + x] = sum * inverse;
        sum += row[clamp(y + r + 1) * side + x] - row[clamp(y - r) * side + x];
      }
    }
  }
}

/**
 * The soft gradient: a base colour with six blurred blobs laid over it. This
 * follows the library's drawing step by step, on a small grid; the result is
 * smooth, so the `<Image>` can stretch it.
 */
function gradientPixels(hash: string, tones: string[] | undefined, size: number): Pixels {
  const colors = hashToColors(hash, tones, 4).map((color) => hexToRgb(oklchToHex(color)));
  const seeds = hashToSeeds(hash, 4);
  const spread = hashToSeeds(seeds.map((seed) => seed.toString()).join(''), 24);

  const blur = Math.max(2, Math.round(size * 0.21));
  const pad = Math.ceil(blur * 1.9);
  const side = size + pad * 2;
  const centre = size / 2;

  const image = new Float32Array(size * size * 3);
  for (let i = 0; i < size * size; i++) image.set(colors[0], i * 3);

  const mask = new Float32Array(side * side);
  LAYERS.forEach((layer, index) => {
    const tx = (spread[index * 4] - 0.5) * size * 0.35;
    const ty = (spread[index * 4 + 1] - 0.5) * size * 0.35;
    const angle = (spread[index * 4 + 2] - 0.5) * Math.PI * 1.2;
    const scale = 0.85 + spread[index * 4 + 3] * 0.5;
    const cos = Math.cos(angle) * scale;
    const sin = Math.sin(angle) * scale;
    const polygon = SHAPES[index].map(([px, py]): [number, number] => {
      const x = px * size - centre;
      const y = py * size - centre;
      return [pad + centre + tx + x * cos - y * sin, pad + centre + ty + x * sin + y * cos];
    });

    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) mask[y * side + x] = inside(polygon, x + 0.5, y + 0.5) ? 1 : 0;
    }
    boxBlur(mask, side, blur * 1.4);

    const source = colors[1 + (index % 3)];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const alpha = mask[(y + pad) * side + x + pad] * layer.alpha;
        if (alpha <= 0) continue;
        const at = (y * size + x) * 3;
        for (let channel = 0; channel < 3; channel++) {
          const backdrop = image[at + channel];
          image[at + channel] = backdrop + (blend(layer.blend, backdrop, source[channel]) - backdrop) * alpha;
        }
      }
    }
  });

  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = image[i * 3] * 255;
    data[i * 4 + 1] = image[i * 3 + 1] * 255;
    data[i * 4 + 2] = image[i * 3 + 2] * 255;
    data[i * 4 + 3] = 255;
  }
  return { width: size, height: size, data };
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    out += BASE64[a >> 2] + BASE64[((a & 3) << 4) | ((b ?? 0) >> 4)];
    out += b === undefined ? '=' : BASE64[((b & 15) << 2) | ((c ?? 0) >> 6)];
    out += c === undefined ? '=' : BASE64[c & 63];
  }
  return out;
}

/** A 24-bit BMP: the simplest picture format every platform's `<Image>` reads. */
function toBmpUri({ width, height, data }: Pixels): string {
  const rowBytes = Math.ceil((width * 3) / 4) * 4;
  const bytes = new Uint8Array(54 + rowBytes * height);
  const view = new DataView(bytes.buffer);
  bytes[0] = 0x42;
  bytes[1] = 0x4d;
  view.setUint32(2, bytes.length, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, rowBytes * height, true);
  for (let y = 0; y < height; y++) {
    // Rows are stored bottom to top, each pixel as blue, green, red.
    let at = 54 + (height - 1 - y) * rowBytes;
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      bytes[at++] = data[from + 2];
      bytes[at++] = data[from + 1];
      bytes[at++] = data[from];
    }
  }
  return `data:image/bmp;base64,${base64(bytes)}`;
}

const cache = new Map<string, string>();

/**
 * A data URI of the picture for `hash` (the user's full name, as on the website).
 * `box` is the side of the avatar in points. Worked out once and kept.
 */
export function hashvatarUri(hash: string, mode: HashvatarMode, tonesKey: string | null, box: number): string {
  const key = `${mode}|${tonesKey ?? 'auto'}|${box}|${hash}`;
  const known = cache.get(key);
  if (known) return known;
  const tones = TONES[tonesKey ?? 'auto'];
  const uri = toBmpUri(mode === 'dither' ? ditherPixels(hash, tones, box) : gradientPixels(hash, tones, 64));
  cache.set(key, uri);
  return uri;
}
