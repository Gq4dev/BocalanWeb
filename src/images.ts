import sizes from './data/image-sizes.json';

/** Width and height of an image in public/, so the page does not jump while it loads. */
export const size = (src: string) => {
  const found = (sizes as Record<string, number[]>)[src];
  if (!found) throw new Error(`Unknown image: ${src}`);
  return { width: found[0], height: found[1] };
};
