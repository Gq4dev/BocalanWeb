// Photo framed like the Bocalan badge: a rounded pentagon with yellow piping and a dark stitch line.
// The site and the photo panel both draw it from here.

/** Point of the photo, from 0 to 1, that sits in the middle of the badge, and how close the photo is. */
export interface Focus { x: number; y: number; zoom: number }
export interface Size { width: number; height: number }

export const VIEW_BOX = '0 0 1000 950';
export const CENTER: Focus = { x: 0.5, y: 0.5, zoom: 1 };
const MIDDLE = { x: 500, y: 496 };
const COVER = { width: 1000, height: 860 };
const EDGE = { left: 30, right: 970, bottom: 920 };
/** The badge is narrow at the top, so a photo may start this low. A blurred reflection fills the gap. */
const LOWEST_TOP = 230;

const points = [[500, 30], [970, 372], [806, 920], [194, 920], [30, 372]];
const radius = 90;
const towards = ([x, y]: number[], [a, b]: number[]) => {
  const length = Math.hypot(a - x, b - y);
  return `${(x + ((a - x) * radius) / length).toFixed(1)} ${(y + ((b - y) * radius) / length).toFixed(1)}`;
};
const shape = points
  .map((point, i) => `${i ? 'L' : 'M'}${towards(point, points[(i + 4) % 5])} Q${point.join(' ')} ${towards(point, points[(i + 1) % 5])}`)
  .join(' ') + ' Z';

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

/** Where the photo goes. It always covers the sides and the bottom of the badge. */
export function place(photo: Size, focus: Focus = CENTER) {
  const cover = Math.max(COVER.width / photo.width, COVER.height / photo.height);
  const smallest = Math.max((EDGE.right - EDGE.left) / photo.width, (EDGE.bottom - LOWEST_TOP) / photo.height);
  const scale = Math.max(cover * focus.zoom, smallest);
  const width = photo.width * scale;
  const height = photo.height * scale;
  return {
    left: clamp(MIDDLE.x - focus.x * width, EDGE.right - width, EDGE.left),
    top: clamp(MIDDLE.y - focus.y * height, EDGE.bottom - height, LOWEST_TOP),
    width,
    height,
  };
}

/** The focus after moving the photo by a distance in badge units, without going past its limits. */
export function move(photo: Size, focus: Focus, dx: number, dy: number): Focus {
  const { left, top, width, height } = place(photo, focus);
  const moved = place(photo, { ...focus, x: (MIDDLE.x - left - dx) / width, y: (MIDDLE.y - top - dy) / height });
  return { x: (MIDDLE.x - moved.left) / width, y: (MIDDLE.y - moved.top) / height, zoom: focus.zoom };
}

/** The contents of the badge's <svg>. */
export function badge(src: string, photo: Size, focus?: Focus) {
  const { left, top, width, height } = place(photo, focus);
  const id = `badge-${src.replace(/\W+/g, '-')}`;
  const href = src.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const image = `<image href="${href}" x="${left.toFixed(1)}" y="${top.toFixed(1)}" width="${width.toFixed(1)}" height="${height.toFixed(1)}" preserveAspectRatio="none"`;
  const gap = top > 30;
  // Drawn sharp and then blurred on top, because the blur alone leaves a see-through line along its edge.
  const reflection = `${image} transform="translate(0 ${(2 * top).toFixed(1)}) scale(1 -1)"`;
  return `<defs><clipPath id="${id}"><path d="${shape}"/></clipPath>${gap ? `<filter id="${id}-blur"><feGaussianBlur stdDeviation="14"/></filter>` : ''}</defs>
<g clip-path="url(#${id})">${gap ? `${reflection}/>${reflection} filter="url(#${id}-blur)"/>` : ''}${image}/></g>
<path d="${shape}" fill="none" stroke="#fdc423" stroke-width="44"/><path d="${shape}" fill="none" stroke="#1c1410" stroke-width="7"/>`;
}
