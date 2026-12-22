import sizes from '../data/image-sizes.json';

export interface ElementNode {
  id: string;
  type: string;
  inner?: boolean;
  settings: Record<string, any>;
  elements?: ElementNode[];
}

export interface PageData {
  id: number;
  title: string;
  program?: boolean;
  elements: ElementNode[];
}

/** Intrinsic size attributes, so images reserve their space before loading. */
export function imageSize(src?: string) {
  const size = (sizes as Record<string, number[]>)[src ?? ''];
  return size ? { width: size[0], height: size[1] } : {};
}

export function linkAttrs(link?: { url: string; external?: boolean }) {
  if (!link) return {};
  const external = link.external || /^https?:/.test(link.url);
  return { href: link.url, ...(external ? { target: '_blank', rel: 'noopener' } : {}) };
}

/** Builds `prefix-{device-}value` classes for a setting and its responsive variants. */
export function responsive(s: Record<string, any>, key: string, make: (device: string, value: string) => string) {
  return ['', 'tablet', 'mobile']
    .map((device) => {
      const value = s[device ? `${key}_${device}` : key];
      return value ? make(device ? `-${device}` : '', value) : '';
    })
    .filter(Boolean);
}

/** Classes the original stylesheet expects on each widget wrapper. */
export function widgetClasses(type: string, s: Record<string, any>): string[] {
  const align = (key: string) => responsive(s, key, (d, v) => `elementor${d}-align-${v}`);
  const common = responsive(s, '_element_width', (d, v) => `elementor-widget${d}__width-${v}`);
  switch (type) {
    case 'button':
      return [...common, ...align('align')];
    case 'icon-list':
      return [...common, ...align('icon_align'), 'elementor-icon-list--layout-traditional', 'elementor-list-item-link-full_width'];
    case 'social-icons':
      return [
        ...common,
        `elementor-shape-${s.shape ?? 'rounded'}`,
        'elementor-grid-0',
        ...responsive({ align: 'center', ...s }, 'align', (d, v) => `e-grid-align${d}-${v}`),
      ];
    case 'divider':
      return [...common, 'elementor-widget-divider--view-line'];
    case 'icon':
      return [...common, 'elementor-view-default'];
    case 'image-box':
      return [...common, `elementor-position-${s.position ?? 'top'}`, 'elementor-vertical-align-top'];
    case 'image-carousel':
      return [...common, `elementor-arrows-position-${s.arrows_position ?? 'inside'}`, 'elementor-pagination-position-outside'];
    case 'slides':
      return [
        ...common,
        `elementor--h-position-${s.slides_horizontal_position ?? 'center'}`,
        `elementor--v-position-${s.slides_vertical_position ?? 'middle'}`,
        'elementor-pagination-position-inside',
      ];
    case 'call-to-action':
      return [
        ...common,
        `elementor-cta--skin-${s.skin ?? 'classic'}`,
        ...(s.vertical_position ? [`elementor-cta--valign-${s.vertical_position}`] : []),
        'elementor-animated-content',
        `elementor-bg-transform elementor-bg-transform-${s.transformation ?? 'zoom-in'}`,
      ];
    case 'author-box':
      return [...common, `elementor-author-box--layout-image-${s.layout ?? 'left'}`, `elementor-author-box--align-${s.alignment ?? 'left'}`];
    case 'form':
      return [...common, ...responsive({ button_align: 'stretch', ...s }, 'button_align', (d, v) => `elementor${d}-button-align-${v}`)];
    case 'nav-menu':
      return [
        ...common,
        'elementor-nav-menu--dropdown-tablet elementor-nav-menu--stretch elementor-nav-menu--toggle elementor-nav-menu--burger',
        `elementor-nav-menu__align-${s.align_items ?? 'left'}`,
        `elementor-nav-menu__text-align-${s.text_align ?? 'aside'}`,
      ];
    default:
      return common;
  }
}
